import L from 'leaflet';

interface PMDirEntry {
  id: bigint;
  off: number;
  len: number;
  run: number;
}

interface QueueTask<T> {
  fn: () => Promise<T>;
  signal?: AbortSignal;
  priority: number;
  resolve: (v: T) => void;
  reject: (e: unknown) => void;
  done: boolean;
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
  private maxCache = 96;
  private queue: QueueTask<ArrayBuffer>[] = [];
  public active = 0;
  private maxConcurrent = 8;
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
    for (const u of this.tileUrlCache.values()) {
      if (u) URL.revokeObjectURL(u);
    }
    this.tileUrlCache.clear();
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
      await new Promise((res) => setTimeout(res, 140 * (attempt + 1)));
    }
    throw lastErr || new Error('Range fetch failed');
  }

  public async init(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;
    this.readyPromise = (async () => {
      const hdrBuf = await this.fetchRange(0, 126);
      const dv = new DataView(hdrBuf);
      const u64 = (off: number) => Number(dv.getBigUint64(off, true));
      this.rootOff = u64(8);
      this.rootLen = u64(16);
      this.leafOff = u64(40);
      this.leafLen = u64(48);
      this.tileOff = u64(56);
      this.intComp = dv.getUint8(97);
      this.tileType = dv.getUint8(99);
      const [rootBuf, leafBuf] = await Promise.all([
        this.fetchRange(this.rootOff, this.rootOff + this.rootLen - 1),
        this.leafLen > 0
          ? this.fetchRange(this.leafOff, this.leafOff + this.leafLen - 1)
          : Promise.resolve(new ArrayBuffer(0)),
      ]);
      this.rootEntries = parsePMDir(await gunzipIfNeeded(rootBuf, this.intComp));
      this.leafBlob = new Uint8Array(leafBuf);
    })();
    return this.readyPromise;
  }

  private enqueue(fn: () => Promise<ArrayBuffer>, signal?: AbortSignal, priority = 0): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
      const task: QueueTask<ArrayBuffer> = { fn, signal, priority, resolve, reject, done: false };
      if (signal) {
        signal.addEventListener(
          'abort',
          () => {
            if (!task.done) {
              task.done = true;
              const idx = this.queue.indexOf(task);
              if (idx !== -1) this.queue.splice(idx, 1);
              reject(new DOMException('Aborted', 'AbortError'));
            }
          },
          { once: true }
        );
      }
      this.queue.push(task);
      this.pump();
    });
  }

  private pump() {
    while (this.active < this.maxConcurrent && this.queue.length > 0) {
      let bestIdx = 0;
      for (let i = 1; i < this.queue.length; i++) {
        if (this.queue[i].priority > this.queue[bestIdx].priority) bestIdx = i;
      }
      const task = this.queue.splice(bestIdx, 1)[0];
      if (task.done || task.signal?.aborted) continue;
      this.active++;
      this.onActivity?.();
      Promise.resolve()
        .then(() => task.fn())
        .then(
          (val) => {
            task.done = true;
            this.active--;
            this.onActivity?.();
            task.resolve(val);
            this.pump();
          },
          (err) => {
            task.done = true;
            this.active--;
            this.onActivity?.();
            task.reject(err);
            this.pump();
          }
        );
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
    const raw = await this.enqueue(
      () => this.fetchRange(this.tileOff + e!.off, this.tileOff + e!.off + e!.len - 1, signal),
      signal,
      priority
    );
    const mime = this.tileType === 3 ? 'image/webp' : this.tileType === 2 ? 'image/jpeg' : 'image/png';
    const url = URL.createObjectURL(new Blob([raw], { type: mime }));
    this.putCache(key, url);
    return url;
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
      const lz = coords.z;
      if (lz < 0 || lz > 8) {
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
    minZoom: 2,
    maxZoom: 8,
    minNativeZoom: 2,
    maxNativeZoom: 8,
    noWrap: true,
    keepBuffer: 0,
    updateWhenIdle: false,
    updateWhenZooming: false,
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
