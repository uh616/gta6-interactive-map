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
  x: number;
  y: number;
  r: number;
  marker?: RawMarkerTuple;
  curated?: VehicleEntry;
  code?: GarageCodeEntry;
}

export class LeonidaCanvasOverlay {
  private map: L.Map;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private atlasImg: HTMLImageElement | null = null;
  private atlasReady = false;
  private state: CanvasRenderState;
  private drawn: DrawnItem[] = [];
  private rafId = 0;

  constructor(map: L.Map, atlasUrl: string, initialState: CanvasRenderState) {
    this.map = map;
    this.state = initialState;

    const canvas = document.createElement('canvas');
    canvas.className = 'gta6-canvas-pins';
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

    map.on('move zoom viewreset resize zoomend moveend', this.onMapMove);
    this.scheduleDraw();
  }

  private onMapMove = () => {
    this.scheduleDraw();
  };

  public updateState(next: CanvasRenderState) {
    this.state = next;
    this.scheduleDraw();
  }

  public scheduleDraw() {
    if (this.rafId) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = 0;
      this.draw();
    });
  }

  public hitTest(clientX: number, clientY: number): HitResult | null {
    const rect = this.map.getContainer().getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    // Iterate top-to-bottom (last drawn = highest visual priority)
    for (let i = this.drawn.length - 1; i >= 0; i--) {
      const it = this.drawn[i];
      const dx = x - it.x;
      const dy = y - it.y;
      const hitR = it.r + 5;
      if (dx * dx + dy * dy <= hitR * hitR) {
        return {
          kind: it.kind,
          storeId: it.storeId,
          marker: it.marker,
          curated: it.curated,
          code: it.code,
          screenX: it.x,
          screenY: it.y,
        };
      }
    }
    return null;
  }

  private draw() {
    const size = this.map.getSize();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = size.x;
    const h = size.y;

    const topLeft = this.map.containerPointToLayerPoint([0, 0]);
    L.DomUtil.setPosition(this.canvas, topLeft);

    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;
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

    const zoom = this.map.getZoom();
    const q = searchQuery.trim().toLowerCase();
    const pad = 34;

    // 1. Draw MapGenie Collectible / POI markers (4,362 total, viewport-culled!)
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

        const pt = this.map.latLngToContainerPoint([m[2], m[3]]);
        if (pt.x < -pad || pt.y < -pad || pt.x > w + pad || pt.y > h + pad) continue;

        const cat = catById.get(cid);
        const col = cat ? `#${cat.color}` : '#ff2a6d';
        const isSel = sid === selectedStoreId;
        const isHov = sid === hoveredStoreId;
        const r = isSel ? baseR + 4.5 : isHov ? baseR + 2.5 : baseR;

        ctx.save();
        if (isDone && !isSel) ctx.globalAlpha = 0.32;

        // Selection halo
        if (isSel) {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r + 6, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 42, 109, 0.28)';
          ctx.fill();
        }

        // Obsidian pill circle
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? '#ffffff' : 'rgba(6, 7, 12, 0.90)';
        ctx.fill();
        ctx.lineWidth = isSel ? 2.2 : 1.5;
        ctx.strokeStyle = isSel ? '#ff2a6d' : col;
        ctx.stroke();

        // Crisp atlas sprite or colored dot
        if (drawIcons && cat && this.atlasImg) {
          const [sx, sy, sw, sh] = cat.rect;
          const drawSz = r * 1.32;
          if (isSel && sy < 1452) ctx.filter = 'invert(1)';
          ctx.drawImage(this.atlasImg, sx, sy, sw, sh, pt.x - drawSz / 2, pt.y - drawSz / 2, drawSz, drawSz);
          if (isSel && sy < 1452) ctx.filter = 'none';
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, Math.max(3, r * 0.36), 0, Math.PI * 2);
          ctx.fillStyle = isSel ? '#050508' : col;
          ctx.fill();
        }

        // Done check badge
        if (isDone) {
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(pt.x + r * 0.65, pt.y - r * 0.65, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#10b981';
          ctx.fill();
          ctx.strokeStyle = '#050508';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        ctx.restore();
        this.drawn.push({ kind: 'marker', storeId: sid, x: pt.x, y: pt.y, r, marker: m });
      }
    }

    // 2. Draw Curated Top-45 Exclusive Vehicles & Fastest Bikes (distinct luxury neon badges on top!)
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

        const pt = this.map.latLngToContainerPoint([v.lat, v.lng]);
        if (pt.x < -pad || pt.y < -pad || pt.x > w + pad || pt.y > h + pad) continue;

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

        const rx = pt.x - pillW / 2;
        const ry = pt.y - pillH / 2;
        const rad = pillH / 2;

        ctx.beginPath();
        ctx.roundRect(rx, ry, pillW, pillH, rad);
        ctx.fillStyle = isSel ? '#ffffff' : 'rgba(5, 5, 10, 0.94)';
        ctx.fill();
        ctx.lineWidth = isSel ? 2.2 : 1.5;
        ctx.strokeStyle = isSel ? '#ff2a6d' : accent;
        ctx.stroke();

        // Colored dot
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(rx + 8, pt.y, 2.7, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? '#ff2a6d' : accent;
        ctx.fill();

        // Label text
        ctx.fillStyle = isSel ? '#050508' : '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, pt.x + 3.5, pt.y + 0.5);

        if (isDone) {
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(rx + pillW - 2, ry + 2, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#10b981';
          ctx.fill();
        }

        ctx.restore();
        this.drawn.push({ kind: 'curated', storeId: sid, x: pt.x, y: pt.y, r: pillW * 0.55, curated: v });
      }
    }

    // 3. Draw Garage Keypad Codes layer
    if (showCodesLayer) {
      for (let i = 0; i < codes.length; i++) {
        const c = codes[i];
        if (!c.lat && !c.lng) continue;
        // Skip ones that share exact curated pin when curated layer is visible
        if (showCuratedLayer && !c.pin.startsWith('Г') && !c.pin.startsWith('G')) continue;
        if (q) {
          const hay = `${c.code} ${c.titleRu} ${c.titleEn} ${c.whereRu} ${c.whereEn}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        const sid = `c_${c.code}`;
        const isDone = doneSet.has(sid);
        if (hideDone && isDone && sid !== selectedStoreId) continue;

        const pt = this.map.latLngToContainerPoint([c.lat, c.lng]);
        if (pt.x < -pad || pt.y < -pad || pt.x > w + pad || pt.y > h + pad) continue;

        const isSel = sid === selectedStoreId;
        const accent = '#a855f7';
        const pillH = isSel ? 25 : 21;
        ctx.font = '700 10.5px "JetBrains Mono", monospace';
        const pillW = Math.max(32, ctx.measureText(c.pin).width + 16);
        const rx = pt.x - pillW / 2;
        const ry = pt.y - pillH / 2;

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
        ctx.fillText(c.pin, pt.x, pt.y + 0.5);
        ctx.restore();
        this.drawn.push({ kind: 'code', storeId: sid, x: pt.x, y: pt.y, r: pillW * 0.55, code: c });
      }
    }
  }

  public destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.map.off('move zoom viewreset resize zoomend moveend', this.onMapMove);
    this.canvas.remove();
  }
}
