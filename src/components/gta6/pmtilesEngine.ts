import L from 'leaflet';

interface PMDirEntry {
  id: bigint;
  off: number;
  len: number;
  run: number;
}

interface PendingTile {
  key: string;
  start: number;
  end: number;
  priority: number;
  signal?: AbortSignal;
  resolve: (buf: ArrayBuffer) => void;
  reject: (err: unknown) => void;
  done: boolean;
}

interface CoalescedBatch {
  start: number;
  end: number;
  priority: number;
  items: PendingTile[];
}

function readVarint(buf: Uint8Array, state: { p: number }): number {
  let val = 0n;
  let shift = 0n;
  while (true) {
    const b = BigInt(buf[state.p++]);
    val |= (b & 0x7fn) << shift;
    if ((b & 0x80n) === 0n) return Number(val);
    shift += 7n;
  }
}

async function gunzipIfNeeded(arrBuf: ArrayBuffer, comp: number): Promise<Uint8Array> {
  if (comp !== 2) return new Uint8Array(arrBuf);
  const ds = new DecompressionStream('gzip');
  const stream = new Blob([arrBuf]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function parsePMDir(u8: Uint8Array): PMDirEntry[] {
  const st = { p: 0 };
  const n = readVarint(u8, st);
  const entries: PMDirEntry[] = new Array(n);
  let lastId = 0n;
  for (let i = 0; i < n; i++) {
    lastId += BigInt(readVarint(u8, st));
    entries[i] = { id: lastId, off: 0, len: 0, run: 0 };
  }
  for (let i = 0; i < n; i++) entries[i].run = readVarint(u8, st);
  for (let i = 0; i < n; i++) entries[i].len = readVarint(u8, st);
  for (let i = 0; i < n; i++) {
    const o = readVarint(u8, st);
    entries[i].off = o === 0 && i > 0 ? entries[i - 1].off + entries[i - 1].len : o - 1;
  }
  return entries;
}

function xy2dBig(n: bigint, x: bigint, y: bigint): bigint {
  let d = 0n;
  let s = n >> 1n;
  let cx = x;
  let cy = y;
  while (s > 0n) {
    const rx = (cx & s) > 0n ? 1n : 0n;
    const ry = (cy & s) > 0n ? 1n : 0n;
    d += s * s * ((3n * rx) ^ ry);
    if (ry === 0n) {
      if (rx === 1n) {
        cx = n - 1n - cx;
        cy = n - 1n - cy;
      }
      const t = cx;
      cx = cy;
      cy = t;
    }
    s >>= 1n;
  }
  return d;
}

function zxyToTileId(z: number, x: number, y: number): bigint {
  const bz = BigInt(z);
  const base = ((1n << (2n * bz)) - 1n) / 3n;
  return base + xy2dBig(1n << bz, BigInt(x), BigInt(y));
}

function findEntry(entries: PMDirEntry[], tid: bigint): PMDirEntry | null {
  let lo = 0;
  let hi = entries.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const e = entries[mid];
    if (tid < e.id) {
      hi = mid - 1;
    } else if (e.run > 0 && tid >= e.id + BigInt(e.run)) {
      lo = mid + 1;
    } else if (e.run === 0) {
      if (mid + 1 < entries.length && tid >= entries[mid + 1].id) lo = mid + 1;
      else return e;
    } else {
      return e;
    }
  }
  return null;
}

export class PMTilesSource {
  private url: string;
  private readyPromise: Promise<void> | null = null;
  private rootOff = 0;
  private rootLen = 0;
  private leafOff = 0;
  private leafLen = 0;
  private tileOff = 0;
  private intComp = 0;
  private tileType = 3;
  private rootEntries: PMDirEntry[] = [];
  private leafBlob = new Uint8Array(0);
  private leafCache = new Map<string, Promise<PMDirEntry[]>>();
  private tileUrlCache = new Map<string, string | null>();
  private inFlight = new Map<string, Promise<string | null>>();
  private maxCache = 450;

  // Hilbert Range Coalescing batcher: merges 30 viewport tiles into ~4-5 parallel Range requests!
  private pending: PendingTile[] = [];
  private batchQueue: CoalescedBatch[] = [];
  private flushTimer: number | null = null;
  public active = 0;
  private maxConcurrentBatches = 12;
  private onActivity?: () => void;

  constructor(url: string, onActivity?: () => void) {
    this.url = url;
    this.onActivity = onActivity;
  }

  private putCache(key: string, url: string | null) {
    if (this.tileUrlCache.has(key)) this.tileUrlCache.delete(key);
    this.tileUrlCache.set(key, url);
    while (this.tileUrlCache.size > this.maxCache) {
      const oldestKey = this.tileUrlCache.keys().next().value;
      if (oldestKey === undefined) break;
      const oldestUrl = this.tileUrlCache.get(oldestKey);
      this.tileUrlCache.delete(oldestKey);
      if (oldestUrl) URL.revokeObjectURL(oldestUrl);
    }
  }

  public clearCache() {
    if (this.flushTimer !== null) {
      window.clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    for (const u of this.tileUrlCache.values()) {
      if (u) URL.revokeObjectURL(u);
    }
    this.tileUrlCache.clear();
    this.inFlight.clear();
  }

  private async fetchRange(a: number, b: number, signal?: AbortSignal): Promise<ArrayBuffer> {
    let lastErr: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      try {
        const r = await fetch(this.url, { headers: { Range: `bytes=${a}-${b}` }, signal });
        if (r.ok || r.status === 206) return await r.arrayBuffer();
        lastErr = new Error('HTTP ' + r.status);
      } catch (e: unknown) {
        if ((e as { name?: string })?.name === 'AbortError') throw e;
        lastErr = e;
      }
      await new Promise((res) => setTimeout(res, 120 * (attempt + 1)));
    }
    throw lastErr || new Error('Range fetch failed');
  }

  /** Single-RTT init: fetches header + root dir + entire leaf table in ONE 64 KB range request! */
  public async init(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;
    this.readyPromise = (async () => {
      const initialBuf = await this.fetchRange(0, 65535);
      const dv = new DataView(initialBuf);
      const u64 = (off: number) => Number(dv.getBigUint64(off, true));
      this.rootOff = u64(8);
      this.rootLen = u64(16);
      this.leafOff = u64(40);
      this.leafLen = u64(48);
      this.tileOff = u64(56);
      this.intComp = dv.getUint8(97);
      this.tileType = dv.getUint8(99);

      const neededEnd = Math.max(this.rootOff + this.rootLen, this.leafOff + this.leafLen);
      let fullHead: Uint8Array;
      if (neededEnd <= initialBuf.byteLength) {
        fullHead = new Uint8Array(initialBuf);
      } else {
        const rest = await this.fetchRange(initialBuf.byteLength, neededEnd - 1);
        fullHead = new Uint8Array(neededEnd);
        fullHead.set(new Uint8Array(initialBuf), 0);
        fullHead.set(new Uint8Array(rest), initialBuf.byteLength);
      }

      const rootSlice = fullHead.slice(this.rootOff, this.rootOff + this.rootLen);
      this.rootEntries = parsePMDir(await gunzipIfNeeded(rootSlice.buffer, this.intComp));
      this.leafBlob = this.leafLen > 0 ? fullHead.slice(this.leafOff, this.leafOff + this.leafLen) : new Uint8Array(0);
    })();
    return this.readyPromise;
  }

  private enqueueCoalesced(key: string, start: number, len: number, signal?: AbortSignal, priority = 0): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
      const item: PendingTile = {
        key,
        start,
        end: start + len,
        priority,
        signal,
        resolve,
        reject,
        done: false,
      };
      if (signal) {
        signal.addEventListener(
          'abort',
          () => {
            if (!item.done) {
              item.done = true;
              const idx = this.pending.indexOf(item);
              if (idx !== -1) this.pending.splice(idx, 1);
              reject(new DOMException('Aborted', 'AbortError'));
            }
          },
          { once: true }
        );
      }
      this.pending.push(item);
      if (this.flushTimer === null) {
        // 12ms micro-batch window collects all tiles queued by Leaflet in one render frame
        this.flushTimer = window.setTimeout(() => this.flushPending(), 12);
      }
    });
  }

  private flushPending() {
    this.flushTimer = null;
    const alive = this.pending.filter((it) => !it.done && !it.signal?.aborted);
    this.pending = [];
    if (alive.length === 0) return;

    // Sort by byte offset in PMTiles archive -> adjacent map tiles are adjacent in Hilbert space!
    alive.sort((a, b) => a.start - b.start);

    const MAX_GAP = 65536; // 64 KB max gap between coalesced tiles
    const MAX_SPAN = 655360; // 640 KB max combined chunk
    const batches: CoalescedBatch[] = [];

    for (const it of alive) {
      const last = batches[batches.length - 1];
      if (last && it.start - last.end <= MAX_GAP && Math.max(last.end, it.end) - last.start <= MAX_SPAN) {
        last.end = Math.max(last.end, it.end);
        last.priority = Math.max(last.priority, it.priority);
        last.items.push(it);
      } else {
        batches.push({
          start: it.start,
          end: it.end,
          priority: it.priority,
          items: [it],
        });
      }
    }

    for (const b of batches) this.batchQueue.push(b);
    this.pump();
  }

  private pump() {
    while (this.active < this.maxConcurrentBatches && this.batchQueue.length > 0) {
      let bestIdx = 0;
      for (let i = 1; i < this.batchQueue.length; i++) {
        if (this.batchQueue[i].priority > this.batchQueue[bestIdx].priority) bestIdx = i;
      }
      const batch = this.batchQueue.splice(bestIdx, 1)[0];
      const liveItems = batch.items.filter((it) => !it.done && !it.signal?.aborted);
      if (liveItems.length === 0) continue;

      // Tighten byte bounds to only still-alive items
      let bStart = liveItems[0].start;
      let bEnd = liveItems[0].end;
      for (let i = 1; i < liveItems.length; i++) {
        if (liveItems[i].start < bStart) bStart = liveItems[i].start;
        if (liveItems[i].end > bEnd) bEnd = liveItems[i].end;
      }

      // Abort the network request only if ALL items in this batch were aborted
      const batchAc = new AbortController();
      let remaining = liveItems.length;
      const onItemAbort = () => {
        remaining--;
        if (remaining <= 0) batchAc.abort();
      };
      for (const it of liveItems) {
        it.signal?.addEventListener('abort', onItemAbort, { once: true });
      }

      this.active++;
      this.onActivity?.();

      this.fetchRange(bStart, bEnd - 1, batchAc.signal)
        .then((buf) => {
          for (const it of liveItems) {
            it.signal?.removeEventListener('abort', onItemAbort);
            if (it.done || it.signal?.aborted) continue;
            it.done = true;
            const relStart = it.start - bStart;
            const relEnd = it.end - bStart;
            it.resolve(buf.slice(relStart, relEnd));
          }
        })
        .catch((err) => {
          for (const it of liveItems) {
            it.signal?.removeEventListener('abort', onItemAbort);
            if (it.done) continue;
            it.done = true;
            it.reject(err);
          }
        })
        .finally(() => {
          this.active--;
          this.onActivity?.();
          this.pump();
        });
    }
  }

  public async getTileUrl(z: number, x: number, y: number, signal?: AbortSignal, priority = 0): Promise<string | null> {
    const key = `${z}/${x}/${y}`;
    if (this.tileUrlCache.has(key)) {
      const hit = this.tileUrlCache.get(key) ?? null;
      this.tileUrlCache.delete(key);
      this.tileUrlCache.set(key, hit);
      return hit;
    }

    const existing = this.inFlight.get(key);
    if (existing) return existing;

    const promise = (async () => {
      await this.init();
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const tid = zxyToTileId(z, x, y);
      let e = findEntry(this.rootEntries, tid);
      if (!e) {
        this.putCache(key, null);
        return null;
      }
      if (e.run === 0) {
        const lkey = `${e.off}:${e.len}`;
        let leafP = this.leafCache.get(lkey);
        if (!leafP) {
          const slice = this.leafBlob.slice(e.off, e.off + e.len);
          leafP = gunzipIfNeeded(slice.buffer, this.intComp).then(parsePMDir);
          this.leafCache.set(lkey, leafP);
        }
        e = findEntry(await leafP, tid);
        if (!e || e.run === 0) {
          this.putCache(key, null);
          return null;
        }
      }
      const raw = await this.enqueueCoalesced(key, this.tileOff + e.off, e.len, signal, priority);
      const mime = this.tileType === 3 ? 'image/webp' : this.tileType === 2 ? 'image/jpeg' : 'image/png';
      const url = URL.createObjectURL(new Blob([raw], { type: mime }));
      this.putCache(key, url);
      return url;
    })().finally(() => {
      this.inFlight.delete(key);
    });

    this.inFlight.set(key, promise);
    return promise;
  }
}

export function createPMTileLayer(map: L.Map, source: PMTilesSource): L.GridLayer {
  const aborts = new Map<string, AbortController>();

  const LayerClass = L.GridLayer.extend({
    createTile(coords: L.Coords, done: L.DoneCallback) {
      const img = document.createElement('img');
      img.alt = '';
      img.width = 256;
      img.height = 256;
      img.decoding = 'async';
      const lz = coords.z;
      // Z10-Z11 (lz <= 3) are already rendered at native 1:1 2048px quality by our instant local base-*.webp overlay!
      if (lz < 4 || lz > 8) {
        setTimeout(() => done(undefined, img), 0);
        return img;
      }
      const S = 1 << lz;
      if (coords.x < 0 || coords.y < 0 || coords.x >= S || coords.y >= S) {
        setTimeout(() => done(undefined, img), 0);
        return img;
      }
      const pmZ = lz + 8;
      const pmX = 127 * S + coords.x;
      const pmY = 127 * S + coords.y;
      const key = `${lz}:${coords.x}:${coords.y}`;
      const prev = aborts.get(key);
      if (prev) prev.abort();
      const ac = new AbortController();
      aborts.set(key, ac);

      const curZ = Math.round(map.getZoom());
      const c = map.getCenter();
      const cx = (c.lng / 256) * S;
      const cy = (-c.lat / 256) * S;
      const dist = Math.hypot(coords.x + 0.5 - cx, coords.y + 0.5 - cy);
      const prio = (lz === curZ ? 10000 : 0) - dist * 10;

      source
        .getTileUrl(pmZ, pmX, pmY, ac.signal, prio)
        .then((url) => {
          aborts.delete(key);
          if (!url) {
            done(undefined, img);
            return;
          }
          img.onload = () => done(undefined, img);
          img.onerror = () => done(new Error('decode'), img);
          img.src = url;
        })
        .catch((err) => {
          aborts.delete(key);
          done(err as Error, img);
        });
      return img;
    },
  });

  const layer: L.GridLayer = new (LayerClass as unknown as new (o: L.GridLayerOptions) => L.GridLayer)({
    tileSize: 256,
    minZoom: 4,
    maxZoom: 8,
    minNativeZoom: 4,
    maxNativeZoom: 8,
    noWrap: true,
    keepBuffer: 3,
    updateWhenIdle: false,
    updateWhenZooming: false,
    zIndex: 2,
  });

  layer.on('tileunload', (e: L.TileEvent) => {
    const key = `${e.coords.z}:${e.coords.x}:${e.coords.y}`;
    const ac = aborts.get(key);
    if (ac) {
      ac.abort();
      aborts.delete(key);
    }
    const el = e.tile as HTMLImageElement | undefined;
    if (el) {
      el.onload = null;
      el.onerror = null;
      el.removeAttribute('src');
    }
  });

  return layer;
}
