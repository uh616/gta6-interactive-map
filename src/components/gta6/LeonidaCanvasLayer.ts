import L from 'leaflet';
import type { GarageCodeEntry, MapCategory, RawMarkerTuple, VehicleEntry } from './types';

export interface CanvasRenderState {
  markers: RawMarkerTuple[];
  curated: VehicleEntry[];
  codes: GarageCodeEntry[];
  catById: Map<number, MapCategory>;
  enabledCats: Set<number>;
  showCuratedLayer: boolean;
  showCodesLayer: boolean;
  doneSet: Set<string>;
  hideDone: boolean;
  searchQuery: string;
  selectedStoreId: string | null;
  hoveredStoreId: string | null;
}

export interface HitResult {
  kind: 'marker' | 'curated' | 'code';
  storeId: string;
  marker?: RawMarkerTuple;
  curated?: VehicleEntry;
  code?: GarageCodeEntry;
  screenX: number;
  screenY: number;
}

interface DrawnItem {
  kind: 'marker' | 'curated' | 'code';
  storeId: string;
  /** X/Y relative to canvas origin (this.boundsMin) */
  x: number;
  y: number;
  r: number;
  marker?: RawMarkerTuple;
  curated?: VehicleEntry;
  code?: GarageCodeEntry;
}

interface InternalLeafletMap extends L.Map {
  _animatingZoom?: boolean;
  _getNewPixelOrigin: (center: L.LatLngExpression, zoom?: number) => L.Point;
}

const PADDING = 0.25;

export class LeonidaCanvasOverlay {
  private map: InternalLeafletMap;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private atlasImg: HTMLImageElement | null = null;
  private atlasReady = false;
  private state: CanvasRenderState;
  private drawn: DrawnItem[] = [];
  private rafId = 0;

  // Native Leaflet L.Renderer-style transform tracking for zero-jitter smooth zoom & pan
  private drawnCenter: L.LatLng;
  private drawnZoom: number;
  private boundsMin: L.Point = L.point(0, 0);
  private canvasCssW = 0;
  private canvasCssH = 0;

  constructor(map: L.Map, atlasUrl: string, initialState: CanvasRenderState) {
    this.map = map as InternalLeafletMap;
    this.state = initialState;
    this.drawnCenter = map.getCenter();
    this.drawnZoom = map.getZoom();

    const canvas = document.createElement('canvas');
    // 'leaflet-zoom-animated' lets Leaflet's CSS cubic-bezier zoom transition animate the canvas 1:1 with tiles!
    canvas.className = 'gta6-canvas-pins leaflet-zoom-animated';
    canvas.style.position = 'absolute';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '420';
    this.canvas = canvas;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unsupported');
    this.ctx = ctx;

    const pane = map.getPane('overlayPane') || map.getContainer();
    pane.appendChild(canvas);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      this.atlasReady = true;
      this.scheduleDraw();
    };
    img.src = atlasUrl;
    this.atlasImg = img;

    map.on('zoomanim', this.onZoomAnim);
    map.on('zoom', this.onZoom);
    map.on('move', this.onPan);
    map.on('moveend zoomend viewreset resize', this.onSettle);
    this.draw();
  }

  private updateTransform(center: L.LatLng, zoom: number) {
    const scale = this.map.getZoomScale(zoom, this.drawnZoom);
    const viewHalf = this.map.getSize().multiplyBy(0.5 + PADDING);
    const currentCenterPoint = this.map.project(this.drawnCenter, zoom);
    const topLeftOffset = viewHalf
      .multiplyBy(-scale)
      .add(currentCenterPoint)
      .subtract(this.map._getNewPixelOrigin(center, zoom));

    L.DomUtil.setTransform(this.canvas, topLeftOffset, scale);
  }

  private onZoomAnim = (ev: L.ZoomAnimEvent) => {
    this.updateTransform(ev.center, ev.zoom);
  };

  private onZoom = () => {
    this.updateTransform(this.map.getCenter(), this.map.getZoom());
  };

  /** During drag, GPU translates overlayPane smoothly at 120fps; only redraw if dragged past our 25% buffer! */
  private onPan = () => {
    if (this.map._animatingZoom) return;
    const size = this.map.getSize();
    const curTopLeft = this.map.containerPointToLayerPoint([0, 0]);
    const marginX = size.x * PADDING;
    const marginY = size.y * PADDING;
    const dx = curTopLeft.x - (this.boundsMin.x + marginX);
    const dy = curTopLeft.y - (this.boundsMin.y + marginY);
    if (Math.abs(dx) > marginX * 0.82 || Math.abs(dy) > marginY * 0.82) {
      this.draw();
    }
  };

  /** Synchronous sharp Retina redraw immediately on zoomend/moveend — zero 1-frame snap! */
  private onSettle = () => {
    if (this.map._animatingZoom) return;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.draw();
  };

  public updateState(next: CanvasRenderState) {
    this.state = next;
    this.scheduleDraw();
  }

  public scheduleDraw() {
    if (this.rafId || this.map._animatingZoom) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = 0;
      if (!this.map._animatingZoom) this.draw();
    });
  }

  public hitTest(clientX: number, clientY: number): HitResult | null {
    if (this.map._animatingZoom) return null;
    const rect = this.map.getContainer().getBoundingClientRect();
    const cx = clientX - rect.left;
    const cy = clientY - rect.top;
    const lp = this.map.containerPointToLayerPoint([cx, cy]);
    const x = lp.x - this.boundsMin.x;
    const y = lp.y - this.boundsMin.y;

    for (let i = this.drawn.length - 1; i >= 0; i--) {
      const it = this.drawn[i];
      const dx = x - it.x;
      const dy = y - it.y;
      const hitR = it.r + 5;
      if (dx * dx + dy * dy <= hitR * hitR) {
        const screenPt = this.map.layerPointToContainerPoint([it.x + this.boundsMin.x, it.y + this.boundsMin.y]);
        return {
          kind: it.kind,
          storeId: it.storeId,
          marker: it.marker,
          curated: it.curated,
          code: it.code,
          screenX: screenPt.x,
          screenY: screenPt.y,
        };
      }
    }
    return null;
  }

  public draw() {
    if (this.map._animatingZoom) return;

    const size = this.map.getSize();
    if (size.x <= 0 || size.y <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const min = this.map.containerPointToLayerPoint(size.multiplyBy(-PADDING)).round();
    const w = Math.round(size.x * (1 + PADDING * 2));
    const h = Math.round(size.y * (1 + PADDING * 2));

    this.boundsMin = min;
    this.drawnCenter = this.map.getCenter();
    this.drawnZoom = this.map.getZoom();

    // Resets any zoomanim scale back to exact 1:1 translate3d(min.x, min.y, 0)
    L.DomUtil.setPosition(this.canvas, min);

    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH || this.canvasCssW !== w || this.canvasCssH !== h) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;
      this.canvasCssW = w;
      this.canvasCssH = h;
    }

    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    this.drawn = [];
    const {
      markers,
      curated,
      codes,
      catById,
      enabledCats,
      showCuratedLayer,
      showCodesLayer,
      doneSet,
      hideDone,
      searchQuery,
      selectedStoreId,
      hoveredStoreId,
    } = this.state;

    const zoom = this.drawnZoom;
    const q = searchQuery.trim().toLowerCase();
    const pad = 34;

    // 1. Draw Collectible / POI / Event / Easter Egg markers (4,772 total, viewport-culled!)
    const baseR = zoom >= 6 ? 14 : zoom >= 4 ? 11.5 : 9;
    const drawIcons = this.atlasReady && this.atlasImg && zoom >= 3;

    if (enabledCats.size > 0 || q.length >= 2) {
      for (let i = 0; i < markers.length; i++) {
        const m = markers[i];
        const cid = m[1];
        if (!q && !enabledCats.has(cid)) continue;
        if (q) {
          const hay = `${m[4]} ${m[5]} ${m[6]} ${m[7]}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        const sid = `m_${m[0]}`;
        const isDone = doneSet.has(sid);
        if (hideDone && isDone && sid !== selectedStoreId) continue;

        const lp = this.map.latLngToLayerPoint([m[2], m[3]]);
        const px = lp.x - min.x;
        const py = lp.y - min.y;
        if (px < -pad || py < -pad || px > w + pad || py > h + pad) continue;

        const cat = catById.get(cid);
        const col = cat ? `#${cat.color}` : '#ff2a6d';
        const isSel = sid === selectedStoreId;
        const isHov = sid === hoveredStoreId;
        const r = isSel ? baseR + 4.5 : isHov ? baseR + 2.5 : baseR;

        ctx.save();
        if (isDone && !isSel) ctx.globalAlpha = 0.32;

        if (isSel) {
          ctx.beginPath();
          ctx.arc(px, py, r + 6, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 42, 109, 0.28)';
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? '#ffffff' : 'rgba(6, 7, 12, 0.90)';
        ctx.fill();
        ctx.lineWidth = isSel ? 2.2 : 1.5;
        ctx.strokeStyle = isSel ? '#ff2a6d' : col;
        ctx.stroke();

        if (drawIcons && cat && this.atlasImg) {
          const [sx, sy, sw, sh] = cat.rect;
          const drawSz = r * 1.32;
          if (isSel && sy < 1452) ctx.filter = 'invert(1)';
          ctx.drawImage(this.atlasImg, sx, sy, sw, sh, px - drawSz / 2, py - drawSz / 2, drawSz, drawSz);
          if (isSel && sy < 1452) ctx.filter = 'none';
        } else {
          ctx.beginPath();
          ctx.arc(px, py, Math.max(3, r * 0.36), 0, Math.PI * 2);
          ctx.fillStyle = isSel ? '#050508' : col;
          ctx.fill();
        }

        if (isDone) {
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(px + r * 0.65, py - r * 0.65, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#10b981';
          ctx.fill();
          ctx.strokeStyle = '#050508';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        ctx.restore();
        this.drawn.push({ kind: 'marker', storeId: sid, x: px, y: py, r, marker: m });
      }
    }

    // 2. Draw Curated Top-45 Exclusive Vehicles & Fastest Bikes
    if (showCuratedLayer) {
      for (let i = 0; i < curated.length; i++) {
        const v = curated[i];
        if (q) {
          const hay = `${v.name} ${v.proto} ${v.collectionEn} ${v.collectionRu} ${v.whereRu || ''} ${v.whereEn || ''} ${v.code || ''}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        const sid = `v_${v.id}`;
        const isDone = doneSet.has(sid);
        if (hideDone && isDone && sid !== selectedStoreId) continue;

        const lp = this.map.latLngToLayerPoint([v.lat, v.lng]);
        const px = lp.x - min.x;
        const py = lp.y - min.y;
        if (px < -pad || py < -pad || px > w + pad || py > h + pad) continue;

        const isSel = sid === selectedStoreId;
        const isHov = sid === hoveredStoreId;
        const accent =
          v.section === 'moto'
            ? '#00f0ff'
            : v.section === 'yellow'
              ? '#ffb703'
              : v.section === 'red'
                ? '#ff2a6d'
                : '#ffffff';

        const label = v.pin || '★';
        const pillH = isSel ? 26 : isHov ? 24 : 22;
        ctx.font = `700 ${isSel ? 11.5 : 10.5}px "JetBrains Mono", monospace`;
        const tw = ctx.measureText(label).width;
        const pillW = Math.max(30, tw + 16);

        ctx.save();
        if (isDone && !isSel) ctx.globalAlpha = 0.36;

        if (isSel) {
          ctx.shadowColor = accent;
          ctx.shadowBlur = 18;
        } else if (isHov) {
          ctx.shadowColor = accent;
          ctx.shadowBlur = 10;
        }

        const rx = px - pillW / 2;
        const ry = py - pillH / 2;
        const rad = pillH / 2;

        ctx.beginPath();
        ctx.roundRect(rx, ry, pillW, pillH, rad);
        ctx.fillStyle = isSel ? '#ffffff' : 'rgba(5, 5, 10, 0.94)';
        ctx.fill();
        ctx.lineWidth = isSel ? 2.2 : 1.5;
        ctx.strokeStyle = isSel ? '#ff2a6d' : accent;
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(rx + 8, py, 2.7, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? '#ff2a6d' : accent;
        ctx.fill();

        ctx.fillStyle = isSel ? '#050508' : '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, px + 3.5, py + 0.5);

        if (isDone) {
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(rx + pillW - 2, ry + 2, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#10b981';
          ctx.fill();
        }

        ctx.restore();
        this.drawn.push({ kind: 'curated', storeId: sid, x: px, y: py, r: pillW * 0.55, curated: v });
      }
    }

    // 3. Draw Garage Keypad Codes layer
    if (showCodesLayer) {
      for (let i = 0; i < codes.length; i++) {
        const c = codes[i];
        if (!c.lat && !c.lng) continue;
        if (showCuratedLayer && !c.pin.startsWith('Г') && !c.pin.startsWith('G')) continue;
        if (q) {
          const hay = `${c.code} ${c.titleRu} ${c.titleEn} ${c.whereRu} ${c.whereEn}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        const sid = `c_${c.code}`;
        const isDone = doneSet.has(sid);
        if (hideDone && isDone && sid !== selectedStoreId) continue;

        const lp = this.map.latLngToLayerPoint([c.lat, c.lng]);
        const px = lp.x - min.x;
        const py = lp.y - min.y;
        if (px < -pad || py < -pad || px > w + pad || py > h + pad) continue;

        const isSel = sid === selectedStoreId;
        const accent = '#a855f7';
        const pillH = isSel ? 25 : 21;
        ctx.font = '700 10.5px "JetBrains Mono", monospace';
        const pillW = Math.max(32, ctx.measureText(c.pin).width + 16);
        const rx = px - pillW / 2;
        const ry = py - pillH / 2;

        ctx.save();
        if (isDone && !isSel) ctx.globalAlpha = 0.36;
        ctx.beginPath();
        ctx.roundRect(rx, ry, pillW, pillH, pillH / 2);
        ctx.fillStyle = isSel ? '#a855f7' : 'rgba(10, 6, 18, 0.94)';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = isSel ? '#ffffff' : accent;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(c.pin, px, py + 0.5);
        ctx.restore();
        this.drawn.push({ kind: 'code', storeId: sid, x: px, y: py, r: pillW * 0.55, code: c });
      }
    }
  }

  public destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.map.off('zoomanim', this.onZoomAnim);
    this.map.off('zoom', this.onZoom);
    this.map.off('move', this.onPan);
    this.map.off('moveend zoomend viewreset resize', this.onSettle);
    this.canvas.remove();
  }
}
