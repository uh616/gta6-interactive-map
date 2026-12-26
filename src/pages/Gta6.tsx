import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowUpRight,
  Bike,
  Car,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Copy,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  Filter,
  Heart,
  HelpCircle,
  KeyRound,
  Layers,
  Map as MapIcon,
  Maximize2,
  Minus,
  Package,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Ship,
  Shield,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { FaTelegram, FaTwitch } from 'react-icons/fa6';
import { useLanguage } from '../context/LanguageContext';
import { useTwitchLive } from '../hooks/useTwitchLive';
import { createPMTileLayer, PMTilesSource } from '../components/gta6/pmtilesEngine';
import { LeonidaCanvasOverlay } from '../components/gta6/LeonidaCanvasLayer';
import {
  CREATOR_LINKS,
  Gta6DomainCountdown,
  ModpackShowcase,
  SupportModal,
  copyText,
} from '../components/gta6/DonateModpackModals';
import {
  QUEST_CHAINS,
  findQuestMatchForStoreId,
  resolveQuestSteps,
} from '../components/gta6/questChains';
import type { ResolvedQuestStep } from '../components/gta6/questChains';
import type {
  ActiveSelection,
  GarageCodeEntry,
  Lang,
  MapCategory,
  MapDataPayload,
  MapTheme,
  PortalTab,
  RawMarkerTuple,
  VehicleEntry,
  VehiclesCatalogPayload,
} from '../components/gta6/types';
import './Gta6.css';

const STORE_KEY = 'leonida_616_done_v2';
const PM_NIGHT_URL = 'https://map-tiles.b-cdn.net/assets/gtavi/night_v4.pmtiles';
const PM_DAY_URL = 'https://map-tiles.b-cdn.net/assets/gtavi/day_v4.pmtiles';

// Exact HD studio vehicle preview renders for all 10 secret garage keypad codes
const CODE_VEHICLE_IMG: Record<string, string> = {
  '092319': '/gta6/vehicles/spiderweb-coquette.webp',
  '1010': '/gta6/vehicles/1010-cheetah.webp',
  '92665': '/gta6/vehicles/vanessas-growler.webp',
  '8554013': '/gta6/vehicles/andrew-nodes-thrax.webp',
  '7304': '/gta6/vehicles/beast-chino.webp',
  '5270': '/gta6/vehicles/gold-rope-infernus.webp',
  '2727': '/gta6/vehicles/vamos.webp',
  '120113': '/gta6/vehicles/emancipator-stallion.webp',
  '360782': '/gta6/vehicles/applesauce-bobcat.webp',
  '6156': '/gta6/vehicles/nancys-crawler.webp',
};

// Exact 1:1 RAGE meter scale overlays (1 Leaflet unit = 96.0 RAGE meters; Leonida base = 24,576m = 256 units)
const COMPARE_SPECS = {
  gtav: {
    url: '/gta6/compare-gtav.webp',
    w: 79.941, // 7,674m padded bbox (land: 7.42 x 11.04 km, 50.2 km² land)
    h: 117.711,
    color: '#fbbf24',
    defaultCenter: [-112, 134] as [number, number],
    viceCenter: [-126, 152] as [number, number],
    sideCenter: [-114, 54] as [number, number],
  },
  gtaiv: {
    url: '/gta6/compare-gtaiv.webp',
    w: 54.72, // 5,253m padded bbox (land: 5.14 x 3.28 km, 8.5 km² land)
    h: 35.341,
    color: '#38bdf8',
    defaultCenter: [-134, 162] as [number, number],
    viceCenter: [-136, 162] as [number, number],
    sideCenter: [-184, 68] as [number, number],
  },
};

function makeCenterBounds(center: [number, number], w: number, h: number): L.LatLngBounds {
  return L.latLngBounds(
    [center[0] - h / 2, center[1] - w / 2],
    [center[0] + h / 2, center[1] + w / 2]
  );
}

type VehicleFilterKey = 'all' | 'exclusive' | 'moto' | 'yellow' | 'red' | 'water_air' | 'police' | 'standout';
type VehicleSortKey = 'featured' | 'speed' | 'accel' | 'hand' | 'name';

function loadDoneSet(): Set<string> {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr.filter((x) => typeof x === 'string'));
    }
  } catch {}
  return new Set();
}

function saveDoneSet(s: Set<string>) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(Array.from(s)));
  } catch {}
}

function renderFormattedDesc(raw: string) {
  if (!raw) return null;
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  return (
    <div className="g6-desc-lines">
      {lines.map((line, idx) => {
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={idx}>
            {parts.map((p, j) =>
              p.startsWith('**') && p.endsWith('**') ? (
                <strong key={j}>{p.slice(2, -2)}</strong>
              ) : (
                <span key={j}>{p}</span>
              )
            )}
          </p>
        );
      })}
    </div>
  );
}

export default function Gta6() {
  const { lang, setLang } = useLanguage();
  const isRu = lang === 'ru';
  const isTwitchLive = useTwitchLive('solnechniyre6enok');

  // Core loaded datasets
  const [mapData, setMapData] = useState<MapDataPayload | null>(null);
  const [vehData, setVehData] = useState<VehiclesCatalogPayload | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  // Navigation & UI state
  const [activeTab, setActiveTab] = useState<PortalTab>('map');
  const [mapTheme, setMapTheme] = useState<MapTheme>('noir');
  const [zoomDisp, setZoomDisp] = useState<number>(12);
  const [tilesLoading, setTilesLoading] = useState<boolean>(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(() => window.innerWidth >= 1080);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(false);
  const [supportOpen, setSupportOpen] = useState<boolean>(false);
  const [helpOpen, setHelpOpen] = useState<boolean>(false);
  const [lightbox, setLightbox] = useState<{ img: string; title: string; sub: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Map filters & progress
  const [doneSet, setDoneSet] = useState<Set<string>>(loadDoneSet);
  const [hideDone, setHideDone] = useState<boolean>(false);
  const [enabledCats, setEnabledCats] = useState<Set<number>>(() => new Set());
  const [showCuratedLayer, setShowCuratedLayer] = useState<boolean>(true);
  const [showCodesLayer, setShowCodesLayer] = useState<boolean>(true);
  const [expandedGroups, setExpandedGroups] = useState<Set<number>>(() => new Set([99001]));
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selection, setSelection] = useState<ActiveSelection | null>(null);
  const [activeQuestId, setActiveQuestId] = useState<string | null>(null);
  const [activeQuestStepIdx, setActiveQuestStepIdx] = useState<number>(0);
  const [questsExpanded, setQuestsExpanded] = useState<boolean>(false);

  // 1:1 Map Size Comparison state (GTA VI Leonida vs GTA V vs GTA IV)
  const [compareOpen, setCompareOpen] = useState<boolean>(false);
  const [showGtaV, setShowGtaV] = useState<boolean>(true);
  const [showGtaIV, setShowGtaIV] = useState<boolean>(true);
  const [compareOpacity, setCompareOpacity] = useState<number>(0.82);
  const [gtavCenter, setGtavCenter] = useState<[number, number]>(COMPARE_SPECS.gtav.defaultCenter);
  const [gtaivCenter, setGtaivCenter] = useState<[number, number]>(COMPARE_SPECS.gtaiv.defaultCenter);

  // Vehicles tab filters
  const [vehFilter, setVehFilter] = useState<VehicleFilterKey>('all');
  const [vehCollection, setVehCollection] = useState<string>('all');
  const [vehSort, setVehSort] = useState<VehicleSortKey>('featured');
  const [vehSearch, setVehSearch] = useState<string>('');

  // Map refs
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const canvasOverlayRef = useRef<LeonidaCanvasOverlay | null>(null);
  const nightLayerRef = useRef<L.GridLayer | null>(null);
  const dayLayerRef = useRef<L.GridLayer | null>(null);
  const baseNightRef = useRef<L.ImageOverlay | null>(null);
  const baseDayRef = useRef<L.ImageOverlay | null>(null);
  const pmNightRef = useRef<PMTilesSource | null>(null);
  const pmDayRef = useRef<PMTilesSource | null>(null);
  const regionLabelsRef = useRef<L.LayerGroup | null>(null);
  const questLayerRef = useRef<L.LayerGroup | null>(null);
  const compareLayerRef = useRef<L.LayerGroup | null>(null);
  const hoveredIdRef = useRef<string | null>(null);
  const hoverTipRef = useRef<HTMLDivElement | null>(null);
  const hoverTitleRef = useRef<HTMLElement | null>(null);
  const hoverSubRef = useRef<HTMLSpanElement | null>(null);
  const prevBusyRef = useRef<boolean>(false);
  const fileImportRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 2400);
  }, []);

  // SEO dynamic title & meta description
  useEffect(() => {
    const prevTitle = document.title;
    document.title = isRu
      ? 'LEONIDA // 616 — Бесплатная интерактивная карта GTA 6 (6 076 меток, 1 304 помещения, 274 авто)'
      : 'LEONIDA // 616 — Free GTA 6 Interactive Map (6,076 Markers, 1,304 Interiors, 274 HD Vehicles)';
    const metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc?.getAttribute('content') || '';
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        isRu
          ? 'Бесплатная интерактивная карта GTA VI без лимитов для PS5, Xbox и ПК: 6 076 меток (1 304 помещения, 204 события, 83 пасхалки, 12 цепочек квестов), сравнение с GTA V/IV, 274 авто/мото с HD-фото, коды гаражей и модпак 616.'
          : 'Free unlimited GTA VI interactive map for PS5, Xbox & PC: 6,076 markers (1,304 enterable interiors, 204 random events, 83 easter eggs, 12 quest chains), 1:1 GTA V/IV compare, 274 HD vehicles, garage codes & 616 PC Modpack.'
      );
    }
    return () => {
      document.title = prevTitle;
      if (metaDesc && prevDesc) metaDesc.setAttribute('content', prevDesc);
    };
  }, [isRu]);

  // Fetch compact JSON datasets once
  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch('/gta6/map-data.json').then((r) => {
        if (!r.ok) throw new Error(`map-data.json HTTP ${r.status}`);
        return r.json() as Promise<MapDataPayload>;
      }),
      fetch('/gta6/vehicles-catalog.json').then((r) => {
        if (!r.ok) throw new Error(`vehicles-catalog.json HTTP ${r.status}`);
        return r.json() as Promise<VehiclesCatalogPayload>;
      }),
    ])
      .then(([md, vd]) => {
        if (!alive) return;
        setMapData(md);
        setVehData(vd);
      })
      .catch((e) => {
        if (!alive) return;
        setLoadErr(String(e));
      });
    return () => {
      alive = false;
    };
  }, []);

  // Derived lookup maps
  const catById = useMemo(() => {
    const m = new Map<number, MapCategory>();
    if (!mapData) return m;
    for (const g of mapData.groups) {
      for (const c of g.categories) m.set(c.id, c);
    }
    return m;
  }, [mapData]);

  const catCounts = useMemo(() => {
    const counts = new Map<number, number>();
    if (!mapData) return counts;
    for (const mk of mapData.markers) {
      counts.set(mk[1], (counts.get(mk[1]) || 0) + 1);
    }
    return counts;
  }, [mapData]);

  const catDoneCounts = useMemo(() => {
    const counts = new Map<number, number>();
    if (!mapData) return counts;
    for (const mk of mapData.markers) {
      if (doneSet.has(`m_${mk[0]}`)) {
        counts.set(mk[1], (counts.get(mk[1]) || 0) + 1);
      }
    }
    return counts;
  }, [mapData, doneSet]);

  const allVehicles = useMemo(() => {
    if (!vehData) return [];
    return [...vehData.curated, ...vehData.standouts];
  }, [vehData]);

  const vehicleByMarkerId = useMemo(() => {
    const m = new Map<number, VehicleEntry>();
    if (!vehData) return m;
    for (const v of vehData.standouts) {
      if (v.mapMarkerId) m.set(v.mapMarkerId, v);
    }
    return m;
  }, [vehData]);

  const vehicleBySlug = useMemo(() => {
    const m = new Map<string, VehicleEntry>();
    for (const v of allVehicles) {
      if (v.slug && !m.has(v.slug)) m.set(v.slug, v);
    }
    return m;
  }, [allVehicles]);

  const buildSelectionFromMarker = useCallback(
    (m: RawMarkerTuple): ActiveSelection => {
      const cat = catById.get(m[1]);
      const linkedVeh = vehicleByMarkerId.get(m[0]) || (m[8] ? vehicleBySlug.get(m[8]) : undefined);
      return {
        kind: 'marker',
        storeId: `m_${m[0]}`,
        titleEn: m[4],
        titleRu: m[5] || m[4],
        subtitleEn: cat?.en || 'Point of Interest',
        subtitleRu: cat?.ru || cat?.en || 'Точка интереса',
        descEn: m[6],
        descRu: m[7] || m[6],
        lat: m[2],
        lng: m[3],
        color: cat ? `#${cat.color}` : '#ff2a6d',
        img: m[8] ? `/gta6/vehicles/${m[8]}.webp` : linkedVeh?.img,
        vehicle: linkedVeh,
      };
    },
    [catById, vehicleByMarkerId, vehicleBySlug]
  );

  const buildSelectionFromCurated = useCallback((v: VehicleEntry): ActiveSelection => {
    const color =
      v.section === 'moto'
        ? '#00f0ff'
        : v.section === 'yellow'
          ? '#ffb703'
          : v.section === 'red'
            ? '#ff2a6d'
            : '#ffffff';
    return {
      kind: 'curated',
      storeId: `v_${v.id}`,
      titleEn: v.name,
      titleRu: v.nameRu || v.name,
      subtitleEn: v.collectionEn,
      subtitleRu: v.collectionRu,
      descEn: v.descEn,
      descRu: v.descRu,
      whereEn: v.whereEn,
      whereRu: v.whereRu,
      lat: v.lat,
      lng: v.lng,
      color,
      img: v.img,
      code: v.code,
      pinLabel: v.pin,
      missable: v.missable,
      vehicle: v,
    };
  }, []);

  const buildSelectionFromCode = useCallback((c: GarageCodeEntry): ActiveSelection => {
    return {
      kind: 'code',
      storeId: `c_${c.code}`,
      titleEn: c.titleEn,
      titleRu: c.titleRu,
      subtitleEn: `Garage Keypad Code · ${c.code}`,
      subtitleRu: `Код гаража · ${c.code}`,
      descEn: c.whereEn,
      descRu: c.whereRu,
      lat: c.lat,
      lng: c.lng,
      color: '#a855f7',
      img: CODE_VEHICLE_IMG[c.code],
      code: c.code,
      pinLabel: c.pin,
    };
  }, []);

  // Toggle collected state
  const toggleDone = useCallback((storeId: string) => {
    setDoneSet((prev) => {
      const next = new Set(prev);
      if (next.has(storeId)) next.delete(storeId);
      else next.add(storeId);
      saveDoneSet(next);
      return next;
    });
  }, []);

  // Export / Import JSON progress
  const handleExportProgress = () => {
    const payload = {
      app: 'LEONIDA_616',
      version: 2,
      exportedAt: new Date().toISOString(),
      done: Array.from(doneSet),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leonida-616-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(isRu ? `Экспортировано ${doneSet.size} отметок` : `Exported ${doneSet.size} items`);
  };

  const handleImportProgress = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.done) ? parsed.done : null;
        if (!list) throw new Error('Invalid JSON');
        const next = new Set<string>(list.filter((x: unknown) => typeof x === 'string'));
        setDoneSet(next);
        saveDoneSet(next);
        showToast(isRu ? `Импортировано ${next.size} отметок` : `Imported ${next.size} items`);
      } catch {
        showToast(isRu ? 'Неверный формат файла JSON' : 'Invalid progress JSON file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // 1) Mount Leaflet map IMMEDIATELY on first paint with instant 2048px local base overlay + parallel PMTiles warm-up!
  useEffect(() => {
    if (!mapContainerRef.current || leafletMapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      crs: L.CRS.Simple,
      minZoom: 2,
      maxZoom: 8,
      zoomSnap: 1,
      zoomDelta: 1,
      wheelDebounceTime: 40,
      wheelPxPerZoomLevel: 90,
      zoomControl: false,
      attributionControl: false,
      preferCanvas: true,
      maxBounds: [
        [-272, -16],
        [16, 272],
      ],
      maxBoundsViscosity: 0.75,
    });
    leafletMapRef.current = map;

    const mapBounds: L.LatLngBoundsExpression = [
      [-256, 0],
      [0, 256],
    ];
    const baseNight = L.imageOverlay('/gta6/base-night.webp', mapBounds, {
      interactive: false,
      pane: 'tilePane',
      zIndex: 1,
    });
    const baseDay = L.imageOverlay('/gta6/base-day.webp', mapBounds, {
      interactive: false,
      pane: 'tilePane',
      zIndex: 1,
    });
    baseNightRef.current = baseNight;
    baseDayRef.current = baseDay;
    baseNight.addTo(map);

    const updateLoading = () => {
      const busy = (pmNightRef.current?.active || 0) + (pmDayRef.current?.active || 0) > 0;
      if (prevBusyRef.current !== busy) {
        prevBusyRef.current = busy;
        setTilesLoading(busy);
      }
    };

    const pmNight = new PMTilesSource(PM_NIGHT_URL, updateLoading);
    const pmDay = new PMTilesSource(PM_DAY_URL, updateLoading);
    pmNightRef.current = pmNight;
    pmDayRef.current = pmDay;
    // Start 1-RTT PMTiles directory warm-up immediately in parallel with JSON datasets!
    pmNight.init().catch(() => {});

    const nightLayer = createPMTileLayer(map, pmNight);
    const dayLayer = createPMTileLayer(map, pmDay);
    nightLayerRef.current = nightLayer;
    dayLayerRef.current = dayLayer;
    nightLayer.addTo(map);

    // Default start over Vice City
    map.setView([-132, 160], 4, { animate: false });
    setZoomDisp(12);

    const regGroup = L.layerGroup().addTo(map);
    regionLabelsRef.current = regGroup;
    const qGroup = L.layerGroup().addTo(map);
    questLayerRef.current = qGroup;
    const cmpGroup = L.layerGroup().addTo(map);
    compareLayerRef.current = cmpGroup;

    const onZoom = () => {
      const z = Math.round(map.getZoom());
      setZoomDisp(z + 8);
    };
    const hideTipNow = () => {
      if (hoverTipRef.current) hoverTipRef.current.style.display = 'none';
    };
    map.on('zoomend', onZoom);
    map.on('zoomstart movestart', hideTipNow);

    return () => {
      map.off('zoomend', onZoom);
      map.off('zoomstart movestart', hideTipNow);
      pmNight.clearCache();
      pmDay.clearCache();
      map.remove();
      leafletMapRef.current = null;
    };
  }, []);

  // 2) Attach Canvas pin overlay & zero-rerender DOM hover once datasets finish loading
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map || !mapData || !vehData) return;

    const overlay = new LeonidaCanvasOverlay(map, mapData.atlas?.url || '/gta6/atlas.webp', {
      markers: mapData.markers,
      curated: vehData.curated,
      codes: vehData.codes,
      catById,
      enabledCats,
      showCuratedLayer,
      showCodesLayer,
      doneSet,
      hideDone,
      searchQuery,
      selectedStoreId: null,
      hoveredStoreId: null,
    });
    canvasOverlayRef.current = overlay;

    const container = map.getContainer();
    const setDomTip = (show: boolean, x = 0, y = 0, text = '', sub = '') => {
      const tipEl = hoverTipRef.current;
      if (!tipEl) return;
      if (!show) {
        if (tipEl.style.display !== 'none') tipEl.style.display = 'none';
        return;
      }
      tipEl.style.display = 'flex';
      tipEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y - 22)}px, 0) translate(-50%, -100%)`;
      if (hoverTitleRef.current && hoverTitleRef.current.textContent !== text) {
        hoverTitleRef.current.textContent = text;
      }
      if (hoverSubRef.current) {
        if (hoverSubRef.current.textContent !== sub) hoverSubRef.current.textContent = sub;
        hoverSubRef.current.style.display = sub ? '' : 'none';
      }
    };

    const onMove = (ev: MouseEvent) => {
      const hit = overlay.hitTest(ev.clientX, ev.clientY);
      if (hit) {
        if (container.style.cursor !== 'pointer') container.style.cursor = 'pointer';
        if (hoveredIdRef.current !== hit.storeId) {
          hoveredIdRef.current = hit.storeId;
          overlay.scheduleDraw();
        }
        let text = '';
        let sub = '';
        if (hit.curated) {
          text = hit.curated.name;
          sub = hit.curated.pin ? `#${hit.curated.pin}` : '';
        } else if (hit.code) {
          text = `${hit.code.code} · ${hit.code.titleEn}`;
        } else if (hit.marker) {
          text = hit.marker[5] || hit.marker[4];
          const c = catById.get(hit.marker[1]);
          sub = c ? c.ru : '';
        }
        setDomTip(true, hit.screenX, hit.screenY, text, sub);
      } else {
        if (container.style.cursor !== '') container.style.cursor = '';
        if (hoveredIdRef.current !== null) {
          hoveredIdRef.current = null;
          overlay.scheduleDraw();
        }
        setDomTip(false);
      }
    };

    const onClick = (ev: L.LeafletMouseEvent) => {
      const orig = ev.originalEvent as MouseEvent;
      const hit = overlay.hitTest(orig.clientX, orig.clientY);
      if (hit) {
        setDomTip(false);
        hoveredIdRef.current = null;
        setActiveQuestId(null);
        if (hit.curated) {
          setSelection(buildSelectionFromCurated(hit.curated));
          setInspectorOpen(true);
        } else if (hit.code) {
          setSelection(buildSelectionFromCode(hit.code));
          setInspectorOpen(true);
        } else if (hit.marker) {
          setSelection(buildSelectionFromMarker(hit.marker));
          setInspectorOpen(true);
        }
      } else {
        setInspectorOpen(false);
        if (window.innerWidth < 960) setDrawerOpen(false);
      }
    };

    container.addEventListener('mousemove', onMove, { passive: true });
    map.on('click', onClick);

    const urlPin = new URLSearchParams(window.location.search).get('pin');
    if (urlPin) {
      if (urlPin.startsWith('v_')) {
        const id = urlPin.slice(2);
        const found = vehData.curated.find((v) => v.id === id);
        if (found) {
          setSelection(buildSelectionFromCurated(found));
          setInspectorOpen(true);
          map.setView([found.lat, found.lng], 7, { animate: false });
          setZoomDisp(15);
        }
      } else if (urlPin.startsWith('m_')) {
        const mid = Number(urlPin.slice(2));
        const found = mapData.markers.find((mk) => mk[0] === mid);
        if (found) {
          setEnabledCats((prev) => new Set(prev).add(found[1]));
          setSelection(buildSelectionFromMarker(found));
          setInspectorOpen(true);
          map.setView([found[2], found[3]], 7, { animate: false });
          setZoomDisp(15);
        }
      }
    }

    return () => {
      container.removeEventListener('mousemove', onMove);
      map.off('click', onClick);
      overlay.destroy();
      canvasOverlayRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapData, vehData]);

  // Sync region labels with language & zoom
  useEffect(() => {
    const map = leafletMapRef.current;
    const grp = regionLabelsRef.current;
    if (!map || !grp || !mapData) return;

    const rebuildLabels = () => {
      grp.clearLayers();
      const z = map.getZoom();
      for (const r of mapData.regions) {
        const visible = r.tier === 1 ? z >= 2 && z <= 5 : z >= 4 && z <= 7;
        if (!visible) continue;
        const label = isRu ? r.ru : r.en;
        L.marker([r.lat, r.lng], {
          interactive: false,
          icon: L.divIcon({
            className: `g6-dist-lbl t${r.tier}`,
            html: label,
            iconSize: [0, 0],
          }),
        }).addTo(grp);
      }
    };

    rebuildLabels();
    map.on('zoomend', rebuildLabels);
    return () => {
      map.off('zoomend', rebuildLabels);
    };
  }, [mapData, isRu]);

  // Active Multi-Step Quest Chain & Route Renderer on Map
  const activeQuest = useMemo(
    () => QUEST_CHAINS.find((q) => q.id === activeQuestId) || null,
    [activeQuestId]
  );
  const activeQuestSteps = useMemo<ResolvedQuestStep[]>(
    () => (activeQuest ? resolveQuestSteps(activeQuest, mapData, vehData) : []),
    [activeQuest, mapData, vehData]
  );
  const selectionQuestMatch = useMemo(
    () => (selection ? findQuestMatchForStoreId(selection.storeId) : null),
    [selection]
  );

  const openQuestChain = useCallback(
    (questId: string, focusStoreId?: string) => {
      const q = QUEST_CHAINS.find((x) => x.id === questId);
      if (!q) return;
      const steps = resolveQuestSteps(q, mapData, vehData);
      const startIdx = focusStoreId ? Math.max(0, steps.findIndex((s) => s.storeId === focusStoreId)) : 0;
      setActiveTab('map');
      setActiveQuestId(questId);
      setActiveQuestStepIdx(startIdx);
      setInspectorOpen(true);
      if (window.innerWidth < 960) setDrawerOpen(false);

      const map = leafletMapRef.current;
      if (map && steps.length > 0) {
        if (steps.length === 1) {
          map.setView([steps[0].lat, steps[0].lng], 6, { animate: true });
        } else {
          const bounds = L.latLngBounds(steps.map((s) => [s.lat, s.lng] as [number, number]));
          map.fitBounds(bounds, { padding: [76, 76], maxZoom: 6, animate: true });
        }
      }
    },
    [mapData, vehData]
  );

  useEffect(() => {
    const grp = questLayerRef.current;
    if (!grp) return;
    grp.clearLayers();
    if (!activeQuest || activeQuestSteps.length === 0) return;

    const coords = activeQuestSteps.map((s) => [s.lat, s.lng] as [number, number]);
    if (coords.length >= 2) {
      L.polyline(coords, {
        color: activeQuest.color,
        weight: 6,
        opacity: 0.24,
        interactive: false,
      }).addTo(grp);
      L.polyline(coords, {
        color: activeQuest.color,
        weight: 2.5,
        opacity: 0.92,
        dashArray: '8 7',
        interactive: false,
      }).addTo(grp);
    }

    activeQuestSteps.forEach((st, idx) => {
      const isDone = doneSet.has(st.storeId);
      const isCur = idx === activeQuestStepIdx;
      const cls = `g6-qstep-pin${isCur ? ' current' : ''}${isDone ? ' done' : ''}`;
      const mk = L.marker([st.lat, st.lng], {
        zIndexOffset: isCur ? 1200 : 800 + idx,
        icon: L.divIcon({
          className: 'g6-qstep-wrap',
          html: `<div class="${cls}" style="--qcol:${activeQuest.color}">${isDone ? '✓' : idx + 1}</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        }),
      });
      mk.on('click', () => {
        setActiveQuestStepIdx(idx);
        setInspectorOpen(true);
      });
      mk.addTo(grp);
    });
  }, [activeQuest, activeQuestSteps, activeQuestStepIdx, doneSet]);

  // 1:1 Draggable Map Size Comparison Layer (GTA V & GTA IV over Leonida in exact RAGE meters)
  useEffect(() => {
    const grp = compareLayerRef.current;
    if (!grp) return;
    grp.clearLayers();
    if (!compareOpen) return;

    const addCompareItem = (
      spec: typeof COMPARE_SPECS.gtav,
      center: [number, number],
      setCenter: (c: [number, number]) => void,
      label: string,
      sub: string,
      zIdx: number
    ) => {
      const imgOverlay = L.imageOverlay(spec.url, makeCenterBounds(center, spec.w, spec.h), {
        opacity: compareOpacity,
        interactive: false,
        zIndex: zIdx,
      }).addTo(grp);

      const handle = L.marker(center, {
        draggable: true,
        zIndexOffset: 1400 + zIdx,
        icon: L.divIcon({
          className: 'g6-cmp-handle-wrap',
          html: `<div class="g6-cmp-handle" style="--ccol:${spec.color}"><span>✥ ${label}</span><small>${sub}</small></div>`,
          iconSize: [140, 34],
          iconAnchor: [70, 17],
        }),
      }).addTo(grp);

      handle.on('drag', () => {
        const p = handle.getLatLng();
        imgOverlay.setBounds(makeCenterBounds([p.lat, p.lng], spec.w, spec.h));
      });
      handle.on('dragend', () => {
        const p = handle.getLatLng();
        setCenter([p.lat, p.lng]);
      });
    };

    if (showGtaV) {
      addCompareItem(
        COMPARE_SPECS.gtav,
        gtavCenter,
        setGtavCenter,
        'GTA V',
        isRu ? '50.2 км² · тяни' : '50.2 km² · drag',
        10
      );
    }
    if (showGtaIV) {
      addCompareItem(
        COMPARE_SPECS.gtaiv,
        gtaivCenter,
        setGtaivCenter,
        'GTA IV',
        isRu ? '8.5 км² · тяни' : '8.5 km² · drag',
        15
      );
    }
  }, [compareOpen, showGtaV, showGtaIV, compareOpacity, gtavCenter, gtaivCenter, isRu]);

  const toggleCompareMode = () => {
    setCompareOpen((prev) => {
      const next = !prev;
      if (next && leafletMapRef.current) {
        setActiveTab('map');
        leafletMapRef.current.setView([-122, 134], 3, { animate: true });
        if (window.innerWidth < 960) {
          setDrawerOpen(false);
          setInspectorOpen(false);
        }
      }
      return next;
    });
  };

  // Sync map theme (NOIR / NIGHT / DAY) — instant base overlay + PMTiles swap
  useEffect(() => {
    const map = leafletMapRef.current;
    const nightL = nightLayerRef.current;
    const dayL = dayLayerRef.current;
    const baseN = baseNightRef.current;
    const baseD = baseDayRef.current;
    if (!map || !nightL || !dayL) return;
    if (mapTheme === 'day') {
      if (baseN && map.hasLayer(baseN)) map.removeLayer(baseN);
      if (baseD && !map.hasLayer(baseD)) baseD.addTo(map);
      if (map.hasLayer(nightL)) map.removeLayer(nightL);
      if (!map.hasLayer(dayL)) dayL.addTo(map);
      pmDayRef.current?.init().catch(() => {});
    } else {
      if (baseD && map.hasLayer(baseD)) map.removeLayer(baseD);
      if (baseN && !map.hasLayer(baseN)) baseN.addTo(map);
      if (map.hasLayer(dayL)) map.removeLayer(dayL);
      if (!map.hasLayer(nightL)) nightL.addTo(map);
    }
  }, [mapTheme]);

  // Sync Canvas Overlay whenever filter / done / selection changes
  useEffect(() => {
    if (!canvasOverlayRef.current || !mapData || !vehData) return;
    canvasOverlayRef.current.updateState({
      markers: mapData.markers,
      curated: vehData.curated,
      codes: vehData.codes,
      catById,
      enabledCats,
      showCuratedLayer,
      showCodesLayer,
      doneSet,
      hideDone,
      searchQuery,
      selectedStoreId: selection?.storeId || null,
      hoveredStoreId: hoveredIdRef.current,
    });
  }, [
    mapData,
    vehData,
    catById,
    enabledCats,
    showCuratedLayer,
    showCodesLayer,
    doneSet,
    hideDone,
    searchQuery,
    selection,
  ]);

  // Resize map cleanly when switching back to Map tab
  useEffect(() => {
    if (activeTab !== 'map' && hoverTipRef.current) {
      hoverTipRef.current.style.display = 'none';
    }
    if (activeTab === 'map' && leafletMapRef.current) {
      window.setTimeout(() => {
        leafletMapRef.current?.invalidateSize();
        canvasOverlayRef.current?.scheduleDraw();
      }, 60);
    }
  }, [activeTab]);

  // Preset helpers
  const applyPreset = (preset: string) => {
    if (!mapData) return;
    if (preset === 'exclusives') {
      setShowCuratedLayer(true);
      setShowCodesLayer(true);
      setEnabledCats(new Set());
      return;
    }
    if (preset === 'none') {
      setShowCuratedLayer(false);
      setShowCodesLayer(false);
      setEnabledCats(new Set());
      return;
    }
    if (preset === 'all') {
      const s = new Set<number>();
      for (const g of mapData.groups) for (const c of g.categories) s.add(c.id);
      setEnabledCats(s);
      setShowCuratedLayer(true);
      setShowCodesLayer(true);
      return;
    }
    if (preset === 'events') {
      setEnabledCats(new Set([10279]));
      setShowCuratedLayer(false);
      setShowCodesLayer(false);
      return;
    }
    if (preset === 'eggs') {
      setEnabledCats(new Set([10362]));
      setShowCuratedLayer(false);
      setShowCodesLayer(false);
      return;
    }
    if (preset === 'interiors') {
      setEnabledCats(new Set([99101, 99102, 99103, 99104]));
      setShowCuratedLayer(false);
      setShowCodesLayer(false);
      return;
    }
    const groupMatchers: Record<string, string[]> = {
      cards: ['Trading Cards', 'Collectible Cards'],
      collectibles: ['Collectibles', 'WAiNK Locations', 'AHOL Street Art'],
      vehicles: ['Standout Vehicles'],
      stunts: ['Stunts'],
      robberies: ['Robberies', 'Illegal Operations'],
      style: ['Style'],
    };
    const targets = groupMatchers[preset] || [];
    const s = new Set<number>();
    for (const g of mapData.groups) {
      const gn = g.en.toLowerCase();
      if (targets.some((t) => gn.includes(t.toLowerCase()))) {
        for (const c of g.categories) s.add(c.id);
      }
      if (preset === 'cards') {
        for (const c of g.categories) {
          if (
            g.en.toLowerCase().includes('card') ||
            c.en.includes('Jack of Hearts') ||
            c.en.includes('Nine1Nine') ||
            c.en.includes('Vice City Flamingos') ||
            c.en.includes('Ed Universe') ||
            c.en.includes('Ratface')
          ) {
            s.add(c.id);
          }
        }
      }
    }
    setEnabledCats(s);
    setShowCuratedLayer(preset === 'vehicles');
    setShowCodesLayer(preset === 'vehicles');
  };

  const toggleGroup = (groupId: number) => {
    if (!mapData) return;
    const grp = mapData.groups.find((g) => g.id === groupId);
    if (!grp) return;
    const ids = grp.categories.map((c) => c.id);
    const allOn = ids.every((id) => enabledCats.has(id));
    setEnabledCats((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (allOn) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  };

  const toggleCat = (catId: number) => {
    setEnabledCats((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  // Fly to any vehicle or code on the Map
  const locateVehicleOnMap = (v: VehicleEntry) => {
    setActiveTab('map');
    if (v.curated) {
      setShowCuratedLayer(true);
      setSelection(buildSelectionFromCurated(v));
    } else if (v.mapMarkerId && mapData) {
      const mk = mapData.markers.find((m) => m[0] === v.mapMarkerId);
      if (mk) {
        setEnabledCats((prev) => new Set(prev).add(mk[1]));
        setSelection(buildSelectionFromMarker(mk));
      }
    }
    setInspectorOpen(true);
    window.setTimeout(() => {
      leafletMapRef.current?.invalidateSize();
      leafletMapRef.current?.setView([v.lat, v.lng], 7, { animate: true });
    }, 90);
  };

  const locateCodeOnMap = (c: GarageCodeEntry) => {
    setActiveTab('map');
    setShowCodesLayer(true);
    setSelection(buildSelectionFromCode(c));
    setInspectorOpen(true);
    window.setTimeout(() => {
      leafletMapRef.current?.invalidateSize();
      leafletMapRef.current?.setView([c.lat, c.lng], 7, { animate: true });
    }, 90);
  };

  // Filtered vehicles list for the Encyclopedia tab
  const standoutCollections = useMemo(() => {
    if (!vehData) return [];
    const set = new Map<string, string>();
    for (const v of vehData.standouts) {
      set.set(v.collectionEn, v.collectionRu);
    }
    return Array.from(set.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [vehData]);

  const filteredVehicles = useMemo(() => {
    const q = vehSearch.trim().toLowerCase();
    let list = allVehicles.filter((v) => {
      if (vehFilter === 'exclusive' && v.section !== 'exclusive') return false;
      if (vehFilter === 'moto' && v.kind !== 'moto' && v.section !== 'moto') return false;
      if (vehFilter === 'yellow' && v.tracker !== 'yellow') return false;
      if (vehFilter === 'red' && v.tracker !== 'red') return false;
      if (vehFilter === 'water_air' && v.kind !== 'boat' && v.kind !== 'air') return false;
      if (vehFilter === 'police' && v.kind !== 'police') return false;
      if (vehFilter === 'standout' && v.curated) return false;
      if (vehCollection !== 'all' && v.collectionEn !== vehCollection) return false;
      if (hideDone) {
        const sid = v.curated ? `v_${v.id}` : `m_${v.mapMarkerId}`;
        if (doneSet.has(sid)) return false;
      }
      if (q) {
        const hay = `${v.name} ${v.nameRu} ${v.proto} ${v.collectionEn} ${v.collectionRu} ${v.whereRu || ''} ${v.whereEn || ''} ${v.code || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (vehSort === 'speed') list = [...list].sort((a, b) => (b.speed || 0) - (a.speed || 0));
    else if (vehSort === 'accel') list = [...list].sort((a, b) => (b.accel || 0) - (a.accel || 0));
    else if (vehSort === 'hand') list = [...list].sort((a, b) => (b.hand || 0) - (a.hand || 0));
    else if (vehSort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [allVehicles, vehFilter, vehCollection, vehSearch, vehSort, hideDone, doneSet]);

  const totalMarkersCount = mapData?.markers.length || 6076;
  const collectedMarkersCount = useMemo(() => {
    let n = 0;
    doneSet.forEach((id) => {
      if (id.startsWith('m_') || id.startsWith('v_')) n++;
    });
    return n;
  }, [doneSet]);

  const cycleTheme = () => {
    setMapTheme((t) => (t === 'noir' ? 'night' : t === 'night' ? 'day' : 'noir'));
  };

  const toggleLang = () => {
    setLang((lang === 'ru' ? 'en' : 'ru') as Lang);
  };

  const handleShareSelection = () => {
    if (!selection) return;
    const url = `${window.location.origin}/gta6?pin=${encodeURIComponent(selection.storeId)}`;
    copyText(url);
    showToast(isRu ? 'Ссылка на точку скопирована!' : 'Pin link copied!');
  };

  const handleCopyCode = (code: string) => {
    copyText(code);
    showToast(isRu ? `Код ${code} скопирован` : `Code ${code} copied`);
  };

  const visibleCount = useMemo(() => {
    if (!mapData) return 0;
    let c = 0;
    if (showCuratedLayer && vehData) c += vehData.curated.length;
    if (enabledCats.size > 0) {
      for (const cid of enabledCats) c += catCounts.get(cid) || 0;
    }
    return c;
  }, [mapData, vehData, showCuratedLayer, enabledCats, catCounts]);

  if (loadErr) {
    return (
      <div className="g6-root g6-loading-screen">
        <div className="g6-load-box">
          <h2>LEONIDA // 616</h2>
          <p>{isRu ? 'Ошибка загрузки базы карты:' : 'Failed to load map database:'} {loadErr}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="g6-root">
      {/* Subtle Vice Sunset top accent hairline */}
      <div className="g6-vice-hairline" />

      {/* ==================== TOP FLOATING HUD ==================== */}
      <header className="g6-top-hud">
        <div className="g6-hud-left">
          <div className="g6-glass-pill g6-brand-pill">
            {activeTab === 'map' && (
              <button
                className={`g6-drawer-toggle ${drawerOpen ? 'active' : ''}`}
                onClick={() => setDrawerOpen((v) => !v)}
                title={isRu ? 'Фильтры и коллекционки' : 'Filters & Collectibles'}
              >
                <Filter size={15} />
              </button>
            )}
            <a
              href={CREATOR_LINKS.site}
              target="_blank"
              rel="noopener noreferrer"
              className="g6-brand-mark g6-brand-link"
              title={isRu ? 'Основной сайт 6i6.lol — другие проекты, музыка и софт' : 'Main site 6i6.lol — apps, music & socials'}
            >
              <span className="g6-brand-616">LEONIDA</span>
              <span className="g6-brand-slash">//</span>
              <span className="g6-brand-num">616</span>
            </a>
            <div className="g6-pill-sep" />
            <a
              href={CREATOR_LINKS.site}
              target="_blank"
              rel="noopener noreferrer"
              className="g6-site-pill"
              title={isRu ? 'Перейти на основной сайт 6i6.lol' : 'Visit 6i6.lol main website'}
            >
              <span>6i6.lol</span>
              <span className="g6-site-arrow">↗</span>
            </a>
            <a
              href={CREATOR_LINKS.twitch}
              target="_blank"
              rel="noopener noreferrer"
              className={`g6-twitch-pill ${isTwitchLive ? 'live' : ''}`}
              title="Twitch · solnechniyre6enok"
            >
              <FaTwitch size={13} />
              <span>{isTwitchLive ? 'LIVE' : 'TWITCH'}</span>
            </a>
          </div>

          {activeTab === 'map' && (
            <div className="g6-glass-pill g6-search-pill">
              <Search size={14} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isRu
                    ? `Поиск по ${totalMarkersCount.toLocaleString('ru-RU')} меткам и авто...`
                    : `Search ${totalMarkersCount.toLocaleString('en-US')} pins & vehicles...`
                }
              />
              {searchQuery && (
                <button className="g6-clear-x" onClick={() => setSearchQuery('')} aria-label="Clear">
                  <X size={13} />
                </button>
              )}
            </div>
          )}
        </div>

        <div className="g6-hud-right">
          <div className="g6-glass-pill g6-progress-pill" title={isRu ? 'Безлимитный трекер (PS5 / Xbox / ПК)' : 'Unlimited Free Tracker (PS5 / Xbox / PC)'}>
            <span className="g6-prog-dot" />
            <span className="g6-mono">
              <b>{collectedMarkersCount}</b> / {totalMarkersCount}
            </span>
          </div>

          <button className="g6-glass-pill g6-util-btn" onClick={toggleLang} title="Switch language RU / EN">
            {lang.toUpperCase()}
          </button>

          {activeTab === 'map' && (
            <button
              className={`g6-glass-pill g6-util-btn g6-cmp-btn ${compareOpen ? 'active' : ''}`}
              onClick={toggleCompareMode}
              title={isRu ? 'Сравнить масштаб Леониды с GTA V и GTA IV (1:1)' : 'Compare Leonida scale vs GTA V & GTA IV (1:1)'}
            >
              <Layers size={13} />
              <span>V / IV</span>
            </button>
          )}

          {activeTab === 'map' && (
            <button className="g6-glass-pill g6-util-btn" onClick={cycleTheme} title="Map style: NOIR / NIGHT / DAY">
              {mapTheme.toUpperCase()}
            </button>
          )}

          <button className="g6-glass-pill g6-support-btn" onClick={() => setSupportOpen(true)}>
            <Heart size={13} />
            <span>{isRu ? 'Донат' : 'Support'}</span>
          </button>
        </div>
      </header>

      {/* ==================== LIVE FULLSCREEN PMTILES MAP ==================== */}
      <div
        ref={mapContainerRef}
        className={`g6-map-canvas theme-${mapTheme} ${activeTab !== 'map' ? 'g6-map-hidden' : ''}`}
      />

      {/* Zero-rerender DOM Hover Tooltip */}
      <div
        ref={hoverTipRef}
        className="g6-hover-tip"
        style={{ display: 'none', left: 0, top: 0 }}
      >
        <strong ref={hoverTitleRef} />
        <span ref={hoverSubRef} />
      </div>

      {/* Mobile backdrop for tap-outside closing of Inspector / Filter Drawer */}
      {activeTab === 'map' && (inspectorOpen || drawerOpen) && (
        <div
          className="g6-mobile-sheet-backdrop"
          onClick={() => {
            setInspectorOpen(false);
            setDrawerOpen(false);
          }}
          aria-hidden="true"
        />
      )}

      {/* ==================== LEFT FILTER & TRACKER DRAWER (MAP VIEW) ==================== */}
      {activeTab === 'map' && mapData && (
        <aside className={`g6-left-drawer ${drawerOpen ? '' : 'collapsed'}`}>
          <div className="g6-drawer-head">
            <div>
              <span className="g6-eyebrow-sm">
                {isRu ? 'ТРЕКЕР ЛЕОНИДЫ · PS5 / XBOX / ПК' : 'LEONIDA TRACKER · PS5 / XBOX / PC'}
              </span>
              <div className="g6-drawer-sub">
                {isRu ? `Показано на карте: ${visibleCount}` : `Visible on map: ${visibleCount}`}
              </div>
            </div>
            <button className="g6-icon-btn" onClick={() => setDrawerOpen(false)} aria-label="Collapse">
              <X size={15} />
            </button>
          </div>

          {/* Quick Presets */}
          <div className="g6-preset-grid">
            <button
              className={`g6-preset-chip ${showCuratedLayer && enabledCats.size === 0 ? 'active' : ''}`}
              onClick={() => applyPreset('exclusives')}
            >
              ★ {isRu ? 'Топ-45 Авто/Мото' : 'Top 45 Rides'}
            </button>
            <button
              className={`g6-preset-chip ${!showCuratedLayer && enabledCats.size === 1 && enabledCats.has(10279) ? 'active' : ''}`}
              onClick={() => applyPreset('events')}
            >
              {isRu ? 'События (204)' : 'Events (204)'}
            </button>
            <button
              className={`g6-preset-chip ${!showCuratedLayer && enabledCats.size === 1 && enabledCats.has(10362) ? 'active' : ''}`}
              onClick={() => applyPreset('eggs')}
            >
              {isRu ? 'Пасхалки (83)' : 'Easter Eggs (83)'}
            </button>
            <button
              className={`g6-preset-chip ${!showCuratedLayer && enabledCats.size === 4 && enabledCats.has(99101) ? 'active' : ''}`}
              onClick={() => applyPreset('interiors')}
            >
              {isRu ? 'Помещения (1 304)' : 'Interiors (1,304)'}
            </button>
            <button className="g6-preset-chip" onClick={() => applyPreset('cards')}>
              {isRu ? 'Карточки' : 'Cards'}
            </button>
            <button className="g6-preset-chip" onClick={() => applyPreset('collectibles')}>
              {isRu ? 'Коллекционки' : 'Collectibles'}
            </button>
            <button className="g6-preset-chip" onClick={() => applyPreset('vehicles')}>
              {isRu ? 'Все Standout (237)' : 'Standouts (237)'}
            </button>
            <button className="g6-preset-chip" onClick={() => applyPreset('stunts')}>
              {isRu ? 'Трюки (397)' : 'Stunts (397)'}
            </button>
            <button className="g6-preset-chip" onClick={() => applyPreset('robberies')}>
              {isRu ? 'Ограбления' : 'Robberies'}
            </button>
            <button className="g6-preset-chip" onClick={() => applyPreset('all')}>
              {isRu ? `Всё (${totalMarkersCount.toLocaleString('ru-RU')})` : `All (${totalMarkersCount.toLocaleString('en-US')})`}
            </button>
            <button className="g6-preset-chip muted" onClick={() => applyPreset('none')}>
              {isRu ? 'Скрыть всё' : 'Clear'}
            </button>
          </div>

          {/* Curated Special Toggles + Hide Collected */}
          <div className="g6-special-toggles">
            <button
              className={`g6-toggle-row ${showCuratedLayer ? 'on' : ''}`}
              onClick={() => setShowCuratedLayer((v) => !v)}
            >
              <span className="g6-dot" style={{ background: '#ff2a6d' }} />
              <span>{isRu ? 'Топ-45 Эксклюзивы и Мото (616)' : 'Top 45 Exclusives & Bikes (616)'}</span>
              <span className="g6-cnt">45</span>
            </button>
            <button
              className={`g6-toggle-row ${showCodesLayer ? 'on' : ''}`}
              onClick={() => setShowCodesLayer((v) => !v)}
            >
              <span className="g6-dot" style={{ background: '#a855f7' }} />
              <span>{isRu ? 'Коды секретных гаражей' : 'Secret Garage Codes'}</span>
              <span className="g6-cnt">10</span>
            </button>
            <button
              className={`g6-toggle-row g6-quest-launcher ${questsExpanded || activeQuestId ? 'on' : ''}`}
              onClick={() => setQuestsExpanded((v) => !v)}
            >
              <Sparkles size={13} color="#ff2a6d" />
              <span>{isRu ? 'Секретные квесты (цепочки)' : 'Secret Quest Chains'}</span>
              <span className="g6-cnt">{QUEST_CHAINS.length}</span>
            </button>

            {questsExpanded && (
              <div className="g6-quest-drawer-list">
                {QUEST_CHAINS.map((q) => {
                  const steps = resolveQuestSteps(q, mapData, vehData);
                  const qDone = steps.filter((s) => doneSet.has(s.storeId)).length;
                  const isAct = activeQuestId === q.id;
                  return (
                    <button
                      key={q.id}
                      className={`g6-quest-drawer-item ${isAct ? 'active' : ''}`}
                      onClick={() => openQuestChain(q.id)}
                    >
                      <span className="g6-dot sm" style={{ background: q.color }} />
                      <span className="g6-quest-drawer-title">{isRu ? q.titleRu : q.titleEn}</span>
                      <span className="g6-cat-cnt">
                        {qDone}/{steps.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <button
              className={`g6-toggle-row ${hideDone ? 'on' : ''}`}
              onClick={() => setHideDone((v) => !v)}
            >
              {hideDone ? <EyeOff size={13} /> : <Eye size={13} />}
              <span>{isRu ? 'Скрыть отмеченные' : 'Hide collected'}</span>
              <span className="g6-cnt">{collectedMarkersCount}</span>
            </button>
          </div>

          {/* 16 Groups / 150 Categories Accordion */}
          <div className="g6-groups-scroll">
            {mapData.groups.map((g) => {
              const gTotal = g.categories.reduce((acc, c) => acc + (catCounts.get(c.id) || 0), 0);
              if (gTotal === 0) return null;
              const gDone = g.categories.reduce((acc, c) => acc + (catDoneCounts.get(c.id) || 0), 0);
              const activeCount = g.categories.filter((c) => enabledCats.has(c.id)).length;
              const isExpanded = expandedGroups.has(g.id);

              return (
                <div key={g.id} className="g6-group-block">
                  <div className="g6-group-hdr">
                    <button
                      className="g6-group-expand"
                      onClick={() =>
                        setExpandedGroups((prev) => {
                          const next = new Set(prev);
                          if (next.has(g.id)) next.delete(g.id);
                          else next.add(g.id);
                          return next;
                        })
                      }
                    >
                      {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      <span className="g6-dot" style={{ background: `#${g.color}` }} />
                      <span className="g6-group-name">{isRu ? g.ru : g.en}</span>
                    </button>
                    <button
                      className={`g6-group-pill ${activeCount > 0 ? 'on' : ''}`}
                      onClick={() => toggleGroup(g.id)}
                      title={isRu ? 'Вкл/выкл всю группу' : 'Toggle whole group'}
                    >
                      {gDone > 0 ? `${gDone}/` : ''}
                      {gTotal}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="g6-cat-list">
                      {g.categories.map((c) => {
                        const cnt = catCounts.get(c.id) || 0;
                        if (cnt === 0) return null;
                        const cDone = catDoneCounts.get(c.id) || 0;
                        const on = enabledCats.has(c.id);
                        return (
                          <button
                            key={c.id}
                            className={`g6-cat-row ${on ? 'on' : ''}`}
                            onClick={() => toggleCat(c.id)}
                          >
                            {(() => {
                              const [rx, ry, rw, rh] = c.rect || [0, 0, 96, 96];
                              const aw = mapData.atlas?.w || 1380;
                              const ah = mapData.atlas?.h || 1552;
                              const iconPx = 18;
                              const sx = iconPx / (rw || 96);
                              const sy = iconPx / (rh || 96);
                              return (
                                <span
                                  className="g6-cat-sprite"
                                  style={{
                                    backgroundSize: `${Math.round(aw * sx)}px ${Math.round(ah * sy)}px`,
                                    backgroundPosition: `-${Math.round(rx * sx)}px -${Math.round(ry * sy)}px`,
                                  }}
                                />
                              );
                            })()}
                            <span className="g6-cat-name">{isRu ? c.ru : c.en}</span>
                            <span className="g6-cat-cnt">
                              {cDone > 0 ? `${cDone}/` : ''}
                              {cnt}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Progress Save/Load Footer */}
          <div className="g6-drawer-foot">
            <button className="g6-foot-btn" onClick={handleExportProgress} title={isRu ? 'Сохранить прогресс в файл' : 'Export progress JSON'}>
              <Download size={13} />
              <span>{isRu ? 'Экспорт' : 'Export'}</span>
            </button>
            <button className="g6-foot-btn" onClick={() => fileImportRef.current?.click()} title={isRu ? 'Загрузить прогресс из файла' : 'Import progress JSON'}>
              <Upload size={13} />
              <span>{isRu ? 'Импорт' : 'Import'}</span>
            </button>
            <input
              ref={fileImportRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleImportProgress}
            />
            <button
              className="g6-foot-btn danger"
              onClick={() => {
                if (
                  window.confirm(
                    isRu
                      ? `Сбросить все ${doneSet.size} отмеченных меток?`
                      : `Reset all ${doneSet.size} checked items?`
                  )
                ) {
                  const empty = new Set<string>();
                  setDoneSet(empty);
                  saveDoneSet(empty);
                  showToast(isRu ? 'Прогресс сброшен' : 'Progress cleared');
                }
              }}
              title={isRu ? 'Сбросить прогресс' : 'Reset progress'}
            >
              <RotateCcw size={13} />
            </button>
          </div>
        </aside>
      )}

      {/* ==================== RIGHT INSPECTOR / QUEST WALKTHROUGH CARD (MAP VIEW) ==================== */}
      {activeTab === 'map' && (
        <aside className={`g6-inspector ${inspectorOpen && (activeQuest || selection) ? '' : 'collapsed'}`}>
          {activeQuest ? (
            <>
              <div className="g6-insp-head">
                <div className="g6-insp-cat">
                  <span className="g6-dot" style={{ background: activeQuest.color }} />
                  <span>{isRu ? activeQuest.badgeRu : activeQuest.badgeEn}</span>
                </div>
                <div className="g6-insp-head-acts">
                  <button
                    className="g6-icon-btn"
                    onClick={() => {
                      const map = leafletMapRef.current;
                      if (map && activeQuestSteps.length > 1) {
                        const bounds = L.latLngBounds(activeQuestSteps.map((s) => [s.lat, s.lng] as [number, number]));
                        map.fitBounds(bounds, { padding: [76, 76], maxZoom: 6, animate: true });
                      }
                    }}
                    title={isRu ? 'Показать весь маршрут' : 'Fit entire route'}
                  >
                    <Compass size={14} />
                  </button>
                  <button
                    className="g6-icon-btn"
                    onClick={() => {
                      setActiveQuestId(null);
                      setInspectorOpen(false);
                    }}
                    aria-label="Close quest"
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>

              <div className="g6-insp-scroll">
                <h2 className="g6-insp-title">{isRu ? activeQuest.titleRu : activeQuest.titleEn}</h2>

                {(() => {
                  const doneCnt = activeQuestSteps.filter((s) => doneSet.has(s.storeId)).length;
                  const pct = activeQuestSteps.length > 0 ? Math.round((doneCnt / activeQuestSteps.length) * 100) : 0;
                  return (
                    <div className="g6-qprog-box">
                      <div className="g6-qprog-row">
                        <span>{isRu ? 'ПРОГРЕСС ЦИКЛА' : 'QUEST PROGRESS'}</span>
                        <b>
                          {doneCnt} / {activeQuestSteps.length} ({pct}%)
                        </b>
                      </div>
                      <div className="g6-qprog-track">
                        <div className="g6-qprog-fill" style={{ width: `${pct}%`, background: activeQuest.color }} />
                      </div>
                    </div>
                  );
                })()}

                <div className="g6-qmeta-box reward">
                  <span className="g6-qmeta-lbl">🏆 {isRu ? 'НАГРАДА' : 'REWARD'}</span>
                  <p>{isRu ? activeQuest.rewardRu : activeQuest.rewardEn}</p>
                </div>

                {(activeQuest.rulesRu || activeQuest.rulesEn) && (
                  <div className="g6-qmeta-box warn">
                    <span className="g6-qmeta-lbl">⚠️ {isRu ? 'ВАЖНЫЕ УСЛОВИЯ' : 'IMPORTANT RULES'}</span>
                    <p>{isRu ? activeQuest.rulesRu : activeQuest.rulesEn}</p>
                  </div>
                )}

                <div className="g6-qsteps-list">
                  {activeQuestSteps.map((st, idx) => {
                    const isDone = doneSet.has(st.storeId);
                    const isCur = idx === activeQuestStepIdx;
                    return (
                      <div key={st.storeId} className={`g6-qstep-card ${isCur ? 'active' : ''} ${isDone ? 'done' : ''}`}>
                        <div className="g6-qstep-top">
                          <button
                            className={`g6-qstep-num ${isDone ? 'done' : ''}`}
                            style={{ borderColor: activeQuest.color, background: isDone ? '#10b981' : isCur ? activeQuest.color : undefined }}
                            onClick={() => toggleDone(st.storeId)}
                            title={isRu ? 'Отметить шаг выполненным' : 'Toggle step completed'}
                          >
                            {isDone ? <Check size={12} /> : idx + 1}
                          </button>
                          <button
                            className="g6-qstep-main"
                            onClick={() => {
                              setActiveQuestStepIdx(idx);
                              leafletMapRef.current?.setView([st.lat, st.lng], 6, { animate: true });
                            }}
                          >
                            <strong>{isRu ? st.titleRu : st.titleEn}</strong>
                            <span>{isRu ? st.hintRu : st.hintEn}</span>
                          </button>
                          <button
                            className="g6-qstep-fly"
                            onClick={() => {
                              setActiveQuestStepIdx(idx);
                              leafletMapRef.current?.setView([st.lat, st.lng], 7, { animate: true });
                            }}
                            title={isRu ? 'Показать на карте' : 'Fly to step'}
                          >
                            <Crosshair size={13} />
                          </button>
                        </div>

                        {isCur && (
                          <div className="g6-qstep-detail">
                            {renderFormattedDesc(isRu ? st.descRu : st.descEn)}
                            {st.code && (
                              <button className="g6-code-pill-btn sm" onClick={() => handleCopyCode(st.code!)}>
                                <KeyRound size={12} />
                                <span>{isRu ? 'КОД:' : 'CODE:'}</span>
                                <b>{st.code}</b>
                                <Copy size={12} />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <button
                  className="g6-qclose-btn"
                  onClick={() => {
                    setActiveQuestId(null);
                    setInspectorOpen(false);
                  }}
                >
                  {isRu ? 'Скрыть маршрут с карты' : 'Clear route from map'}
                </button>
              </div>
            </>
          ) : selection && (
            <>
              <div className="g6-insp-head">
                <div className="g6-insp-cat">
                  <span className="g6-dot" style={{ background: selection.color }} />
                  <span>{isRu ? selection.subtitleRu : selection.subtitleEn}</span>
                </div>
                <div className="g6-insp-head-acts">
                  <button className="g6-icon-btn" onClick={handleShareSelection} title={isRu ? 'Поделиться точкой' : 'Share pin link'}>
                    <Share2 size={14} />
                  </button>
                  <button className="g6-icon-btn" onClick={() => setInspectorOpen(false)} aria-label="Close">
                    <X size={15} />
                  </button>
                </div>
              </div>

              <div className="g6-insp-scroll">
                {selection.img && selection.img.trim().length > 0 && (
                  <div
                    className="g6-insp-photo"
                    onClick={() =>
                      setLightbox({
                        img: selection.img!,
                        title: isRu ? selection.titleRu : selection.titleEn,
                        sub: isRu ? selection.subtitleRu : selection.subtitleEn,
                      })
                    }
                  >
                    <img src={selection.img} alt={selection.titleEn} />
                    <span className="g6-photo-zoom-hint">
                      <Maximize2 size={12} /> HD
                    </span>
                  </div>
                )}

                <div className="g6-insp-badges">
                  {selection.pinLabel && <span className="g6-badge-pin">#{selection.pinLabel}</span>}
                  {selection.vehicle && (
                    <span className={`g6-badge-tr tr-${selection.vehicle.tracker}`}>
                      {isRu ? selection.vehicle.trackerRu : selection.vehicle.trackerEn}
                    </span>
                  )}
                  {selection.missable && (
                    <span className="g6-badge-miss">{isRu ? 'МОЖНО ПРОПУСТИТЬ' : 'MISSABLE'}</span>
                  )}
                </div>

                <h2 className="g6-insp-title">{isRu ? selection.titleRu : selection.titleEn}</h2>
                {selection.vehicle?.proto && (
                  <div className="g6-insp-proto">
                    {isRu ? selection.vehicle.protoRu : selection.vehicle.proto}
                  </div>
                )}

                {/* Vehicle Stats Bars */}
                {selection.vehicle && (selection.vehicle.speed > 0 || selection.vehicle.accel > 0) && (
                  <div className="g6-stats-box">
                    {[
                      { k: isRu ? 'СКОРОСТЬ' : 'SPEED', v: selection.vehicle.speed, c: '#ff2a6d' },
                      { k: isRu ? 'РАЗГОН' : 'ACCEL', v: selection.vehicle.accel, c: '#ffb703' },
                      { k: isRu ? 'РУЛЁЖКА' : 'HANDLING', v: selection.vehicle.hand, c: '#00f0ff' },
                      ...(selection.vehicle.offroad > 0
                        ? [{ k: isRu ? 'ОФФРОУД' : 'OFF-ROAD', v: selection.vehicle.offroad, c: '#a855f7' }]
                        : []),
                    ].map((s) => (
                      <div key={s.k} className="g6-stat-row">
                        <span>{s.k}</span>
                        <div className="g6-stat-track">
                          <div className="g6-stat-fill" style={{ width: `${Math.min(100, s.v * 10)}%`, background: s.c }} />
                        </div>
                        <b>{s.v.toFixed(1)}</b>
                      </div>
                    ))}
                    {(selection.vehicle.reg || selection.vehicle.sell) && (
                      <div className="g6-econ-row">
                        {selection.vehicle.reg && (
                          <div>
                            <small>{isRu ? 'РЕГИСТРАЦИЯ' : 'REGISTRATION'}</small>
                            <strong>{selection.vehicle.reg}</strong>
                          </div>
                        )}
                        {selection.vehicle.sell && selection.vehicle.sell !== '—' && (
                          <div>
                            <small>{isRu ? 'ПРОДАЖА' : 'SELL'}</small>
                            <strong>{selection.vehicle.sell}</strong>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Location & Guide */}
                {(selection.whereRu || selection.whereEn || selection.descRu || selection.descEn) && (
                  <div className="g6-guide-box">
                    {(selection.whereRu || selection.whereEn) && (
                      <div className="g6-where-line">
                        <Compass size={13} />
                        <strong>{isRu ? selection.whereRu : selection.whereEn}</strong>
                      </div>
                    )}
                    {renderFormattedDesc(isRu ? selection.descRu : selection.descEn)}
                  </div>
                )}

                {/* Multi-step Quest Chain Callout */}
                {selectionQuestMatch && (
                  <div className="g6-quest-callout" style={{ borderColor: `${selectionQuestMatch.quest.color}66` }}>
                    <div className="g6-quest-callout-eyebrow" style={{ color: selectionQuestMatch.quest.color }}>
                      <Sparkles size={12} />
                      <span>
                        {isRu
                          ? `ЧАСТЬ КВЕСТА · ШАГ ${selectionQuestMatch.stepNumber} ИЗ ${selectionQuestMatch.quest.steps.length}`
                          : `QUEST CHAIN · STEP ${selectionQuestMatch.stepNumber} OF ${selectionQuestMatch.quest.steps.length}`}
                      </span>
                    </div>
                    <strong>{isRu ? selectionQuestMatch.quest.titleRu : selectionQuestMatch.quest.titleEn}</strong>
                    <p>🏆 {isRu ? selectionQuestMatch.quest.rewardRu : selectionQuestMatch.quest.rewardEn}</p>
                    <button
                      className="g6-quest-open-btn"
                      style={{ background: selectionQuestMatch.quest.color }}
                      onClick={() => openQuestChain(selectionQuestMatch.quest.id, selection.storeId)}
                    >
                      <MapIcon size={14} />
                      <span>{isRu ? 'Открыть полный цикл квеста' : 'Open Full Quest Walkthrough'}</span>
                    </button>
                  </div>
                )}

                {/* Garage Keypad Code */}
                {selection.code && (
                  <button className="g6-code-pill-btn" onClick={() => handleCopyCode(selection.code!)}>
                    <KeyRound size={14} />
                    <span>{isRu ? 'КОД ГАРАЖА:' : 'KEYPAD CODE:'}</span>
                    <b>{selection.code}</b>
                    <Copy size={13} />
                  </button>
                )}

                {/* Primary Actions */}
                <div className="g6-insp-actions">
                  <button
                    className={`g6-btn-check ${doneSet.has(selection.storeId) ? 'done' : ''}`}
                    onClick={() => toggleDone(selection.storeId)}
                  >
                    <Check size={15} />
                    <span>
                      {doneSet.has(selection.storeId)
                        ? isRu
                          ? 'Отмечено как собранное'
                          : 'Collected'
                        : isRu
                          ? 'Отметить собранным'
                          : 'Mark Collected'}
                    </span>
                  </button>
                  <button
                    className="g6-btn-zoom"
                    onClick={() => leafletMapRef.current?.setView([selection.lat, selection.lng], 8, { animate: true })}
                    title={isRu ? 'Приблизить максимум (Z16)' : 'Zoom to max (Z16)'}
                  >
                    <Crosshair size={15} />
                  </button>
                </div>
              </div>
            </>
          )}
        </aside>
      )}

      {/* ==================== MAP ZOOM CONTROLS (BOTTOM LEFT) ==================== */}
      {activeTab === 'map' && (
        <div className="g6-zoom-stack">
          <button className="g6-zbtn" onClick={() => leafletMapRef.current?.zoomIn()} aria-label="Zoom in">
            <Plus size={15} />
          </button>
          <div className={`g6-zval ${tilesLoading ? 'loading' : ''}`}>Z{zoomDisp}</div>
          <button className="g6-zbtn" onClick={() => leafletMapRef.current?.zoomOut()} aria-label="Zoom out">
            <Minus size={15} />
          </button>
          <button
            className="g6-zbtn"
            onClick={() => leafletMapRef.current?.setView([-132, 160], 4, { animate: true })}
            title={isRu ? 'Центр Вайс-Сити' : 'Center Vice City'}
          >
            VC
          </button>
          <button className="g6-zbtn" onClick={() => setHelpOpen(true)} title={isRu ? 'Памятка по трекерам' : 'Tracker Guide'}>
            <HelpCircle size={15} />
          </button>
        </div>
      )}

      {/* ==================== VEHICLES ENCYCLOPEDIA TAB ==================== */}
      {activeTab === 'vehicles' && vehData && (
        <div className="g6-page-scroll">
          <div className="g6-veh-wrap">
            <div className="g6-veh-hero">
              <div>
                <span className="g6-eyebrow-sm">
                  {isRu ? 'ПОЛНАЯ БАЗА ТРАНСПОРТА ЛЕОНИДЫ · HD ФОТО' : 'COMPLETE LEONIDA VEHICLE DATABASE · HD STUDIO RENDERS'}
                </span>
                <h1>
                  {isRu ? 'ЭКСКЛЮЗИВЫ, МОТО И STANDOUT' : 'EXCLUSIVES, BIKES & STANDOUTS'}{' '}
                  <span className="g6-grad-text">({allVehicles.length})</span>
                </h1>
              </div>

              <div className="g6-veh-controls">
                <div className="g6-veh-search">
                  <Search size={14} />
                  <input
                    type="text"
                    value={vehSearch}
                    onChange={(e) => setVehSearch(e.target.value)}
                    placeholder={isRu ? 'Поиск авто, байка, прототипа...' : 'Search car, bike, model...'}
                  />
                </div>
                <select
                  className="g6-select"
                  value={vehSort}
                  onChange={(e) => setVehSort(e.target.value as VehicleSortKey)}
                >
                  <option value="featured">{isRu ? 'Сортировка: По умолчанию' : 'Sort: Featured'}</option>
                  <option value="speed">{isRu ? 'По макс. скорости' : 'Top Speed'}</option>
                  <option value="accel">{isRu ? 'По разгону' : 'Acceleration'}</option>
                  <option value="hand">{isRu ? 'По управляемости' : 'Handling'}</option>
                  <option value="name">{isRu ? 'По названию (A–Z)' : 'Name (A–Z)'}</option>
                </select>
                <select
                  className="g6-select"
                  value={vehCollection}
                  onChange={(e) => setVehCollection(e.target.value)}
                >
                  <option value="all">{isRu ? 'Все коллекции' : 'All Collections'}</option>
                  {standoutCollections.map(([en, ru]) => (
                    <option key={en} value={en}>
                      {isRu ? ru : en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="g6-veh-tabs">
              {[
                { k: 'all', label: isRu ? `Все (${allVehicles.length})` : `All (${allVehicles.length})`, icon: <Layers size={13} /> },
                { k: 'exclusive', label: isRu ? 'Топ-Эксклюзивы (20)' : 'Top Exclusives (20)', icon: <Sparkles size={13} /> },
                { k: 'moto', label: isRu ? 'Мотоциклы (31)' : 'Motorcycles (31)', icon: <Bike size={13} /> },
                { k: 'yellow', label: isRu ? 'Жёлтый трекер' : 'Yellow Tracker', icon: <Car size={13} /> },
                { k: 'red', label: isRu ? 'Красный трекер' : 'Red Tracker', icon: <Car size={13} /> },
                { k: 'water_air', label: isRu ? 'Лодки и авиация' : 'Boats & Aircraft', icon: <Ship size={13} /> },
                { k: 'police', label: isRu ? 'Полиция' : 'Law & Order', icon: <Shield size={13} /> },
                { k: 'standout', label: isRu ? 'Standout / Редкие' : 'Standout / Rare', icon: <Compass size={13} /> },
              ].map((tb) => (
                <button
                  key={tb.k}
                  className={`g6-vtab ${vehFilter === tb.k ? 'active' : ''}`}
                  onClick={() => {
                    setVehFilter(tb.k as VehicleFilterKey);
                    setVehCollection('all');
                  }}
                >
                  {tb.icon}
                  <span>{tb.label}</span>
                </button>
              ))}
            </div>

            <div className="g6-veh-grid">
              {filteredVehicles.map((v) => {
                const sid = v.curated ? `v_${v.id}` : `m_${v.mapMarkerId}`;
                const isDone = doneSet.has(sid);
                return (
                  <article key={v.id} className={`g6-vcard ${isDone ? 'done' : ''}`}>
                    <div
                      className="g6-vcard-img"
                      onClick={() =>
                        v.img &&
                        setLightbox({
                          img: v.img,
                          title: isRu ? v.nameRu : v.name,
                          sub: isRu ? v.collectionRu : v.collectionEn,
                        })
                      }
                    >
                      {v.img ? (
                        <img src={v.img} alt={v.name} loading="lazy" />
                      ) : (
                        <div className="g6-vcard-placeholder">
                          <Car size={32} />
                          <span>{isRu ? v.collectionRu : v.collectionEn}</span>
                        </div>
                      )}
                      <div className="g6-vcard-overlay-top">
                        {v.pin && <span className="g6-badge-pin">#{v.pin}</span>}
                        <span className={`g6-badge-tr tr-${v.tracker}`}>
                          {isRu ? v.trackerRu : v.trackerEn}
                        </span>
                      </div>
                      {v.missable && (
                        <span className="g6-vcard-miss">{isRu ? 'МОЖНО ПРОПУСТИТЬ' : 'MISSABLE'}</span>
                      )}
                    </div>

                    <div className="g6-vcard-body">
                      <div className="g6-vcard-coll">
                        {v.curated
                          ? isRu
                            ? v.collectionRu
                            : v.collectionEn
                          : isRu
                            ? `КОЛЛЕКЦИЯ · ${v.collectionRu}`
                            : `SET · ${v.collectionEn}`}
                      </div>
                      <h3>{isRu ? v.nameRu : v.name}</h3>
                      {v.proto &&
                        v.proto.toLowerCase() !== v.collectionEn.toLowerCase() &&
                        v.protoRu.toLowerCase() !== v.collectionRu.toLowerCase() && (
                          <div className="g6-vcard-proto">{isRu ? v.protoRu : v.proto}</div>
                        )}

                      {(v.speed > 0 || v.accel > 0) && (
                        <div className="g6-mini-stats">
                          <div>
                            <small>SPD</small>
                            <b>{v.speed.toFixed(1)}</b>
                          </div>
                          <div>
                            <small>ACC</small>
                            <b>{v.accel.toFixed(1)}</b>
                          </div>
                          <div>
                            <small>HND</small>
                            <b>{v.hand.toFixed(1)}</b>
                          </div>
                          {v.reg && (
                            <div className="reg">
                              <small>{isRu ? 'РЕГ' : 'REG'}</small>
                              <b>{v.reg}</b>
                            </div>
                          )}
                        </div>
                      )}

                      <p className="g6-vcard-desc">
                        {(isRu ? v.whereRu || v.descRu : v.whereEn || v.descEn).replace(/\*\*/g, '').slice(0, 145)}
                        {(isRu ? v.whereRu || v.descRu : v.whereEn || v.descEn).length > 145 ? '…' : ''}
                      </p>

                      <div className="g6-vcard-foot">
                        <button className="g6-vc-btn primary" onClick={() => locateVehicleOnMap(v)}>
                          <MapIcon size={13} />
                          <span>{isRu ? 'На карте' : 'On Map'}</span>
                        </button>
                        {v.code && (
                          <button className="g6-vc-btn code" onClick={() => handleCopyCode(v.code!)}>
                            <KeyRound size={12} />
                            <span>{v.code}</span>
                          </button>
                        )}
                        <button
                          className={`g6-vc-btn check ${isDone ? 'done' : ''}`}
                          onClick={() => toggleDone(sid)}
                          title={isRu ? 'Отметить в гараже' : 'Mark in garage'}
                        >
                          <Check size={14} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== GARAGE CODES VAULT TAB ==================== */}
      {activeTab === 'codes' && vehData && (
        <div className="g6-page-scroll">
          <div className="g6-codes-wrap">
            {(() => {
              const totalCodes = vehData.codes.length;
              const unlockedCount = vehData.codes.filter((c) => doneSet.has(`c_${c.code}`)).length;
              const pct = totalCodes > 0 ? Math.round((unlockedCount / totalCodes) * 100) : 0;
              return (
                <header className="g6-vault-head">
                  <div className="g6-vault-head-copy">
                    <span className="g6-vault-eyebrow">
                      {isRu ? 'СЕКРЕТНЫЕ КЕЙПАДЫ // ЛЕОНИДА' : 'SECRET KEYPADS // LEONIDA'}
                    </span>
                    <div className="g6-vault-title-row">
                      <h1>{isRu ? 'Коды гаражей' : 'Garage Codes'}</h1>
                      <span className="g6-vault-count">{totalCodes}</span>
                    </div>
                    <p className="g6-vault-sub">
                      {isRu
                        ? 'Клик по коду копирует его в буфер. Нажми на превью машины для HD-просмотра или перейди прямо к точке гаража на карте.'
                        : 'Click any keypad code to copy it instantly. Click a vehicle preview for HD zoom or jump straight to the locked garage on the map.'}
                    </p>
                  </div>
                  <div className="g6-vault-prog">
                    <div className="g6-vault-prog-top">
                      <span>{isRu ? 'ОТКРЫТО' : 'UNLOCKED'}</span>
                      <b>
                        {unlockedCount} / {totalCodes}
                      </b>
                    </div>
                    <div className="g6-vault-prog-track">
                      <div className="g6-vault-prog-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </header>
              );
            })()}

            <div className="g6-codes-grid">
              {vehData.codes.map((c, idx) => {
                const storeId = `c_${c.code}`;
                const isDone = doneSet.has(storeId);
                const isCopied = copiedCode === c.code;
                const thumb = CODE_VEHICLE_IMG[c.code];
                const isMissable = c.code === '92665';
                const trackerLabel =
                  c.tracker === 'none'
                    ? isRu
                      ? 'Без трекера'
                      : 'No Tracker'
                    : c.tracker === 'yellow'
                      ? isRu
                        ? 'Жёлтый трекер'
                        : 'Yellow Tracker'
                      : isRu
                        ? 'Красный трекер'
                        : 'Red Tracker';

                return (
                  <article key={c.code} className={`g6-code-card ${isDone ? 'is-done' : ''}`}>
                    <button
                      type="button"
                      className="g6-code-thumb"
                      onClick={() =>
                        thumb &&
                        setLightbox({
                          img: thumb,
                          title: isRu ? c.titleRu : c.titleEn,
                          sub: `${isRu ? 'Код гаража' : 'Garage Code'}: ${c.code}`,
                        })
                      }
                      title={isRu ? 'Открыть фото в HD' : 'Open HD preview'}
                    >
                      {thumb ? (
                        <img src={thumb} alt={c.titleEn} loading="lazy" />
                      ) : (
                        <div className="g6-code-thumb-fallback">
                          <KeyRound size={22} />
                        </div>
                      )}
                      {c.pin && <span className="g6-code-pin">#{c.pin}</span>}
                      <span className="g6-code-zoom-ico" aria-hidden="true">
                        <Maximize2 size={11} />
                      </span>
                    </button>

                    <div className="g6-code-body">
                      <div className="g6-code-meta">
                        <span className="g6-code-idx">{String(idx + 1).padStart(2, '0')}</span>
                        <span className={`g6-code-tr tr-${c.tracker}`}>
                          <i className="g6-code-tr-dot" aria-hidden="true" />
                          <span>{trackerLabel}</span>
                        </span>
                        {isMissable && (
                          <span className="g6-code-miss">{isRu ? 'ГЛАВА 3' : 'CH. 3 ONLY'}</span>
                        )}
                      </div>

                      <h3>{isRu ? c.titleRu : c.titleEn}</h3>
                      <p>{isRu ? c.whereRu : c.whereEn}</p>

                      <div className="g6-code-dock">
                        <button
                          type="button"
                          className={`g6-code-keypad ${isCopied ? 'is-copied' : ''}`}
                          onClick={() => {
                            handleCopyCode(c.code);
                            setCopiedCode(c.code);
                            window.setTimeout(() => {
                              setCopiedCode((cur) => (cur === c.code ? null : cur));
                            }, 1800);
                          }}
                          title={isRu ? 'Скопировать код гаража' : 'Copy garage keypad code'}
                        >
                          <span className="g6-code-keypad-val">{c.code}</span>
                          <span className="g6-code-keypad-ico">
                            {isCopied ? (
                              <>
                                <Check size={13} />
                                <span>{isRu ? 'Ок' : 'Copied'}</span>
                              </>
                            ) : (
                              <Copy size={13} />
                            )}
                          </span>
                        </button>

                        <div className="g6-code-acts">
                          <button
                            type="button"
                            className="g6-code-map-btn"
                            onClick={() => locateCodeOnMap(c)}
                          >
                            <MapIcon size={13} />
                            <span>{isRu ? 'На карте' : 'On Map'}</span>
                            <ArrowUpRight size={13} />
                          </button>
                          <button
                            type="button"
                            className={`g6-code-check-btn ${isDone ? 'is-done' : ''}`}
                            onClick={() => toggleDone(storeId)}
                            title={
                              isDone
                                ? isRu
                                  ? 'Снять отметку'
                                  : 'Unmark collected'
                                : isRu
                                  ? 'Отметить гараж открытым'
                                  : 'Mark garage unlocked'
                            }
                            aria-label="Toggle unlocked"
                          >
                            <Check size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 616 PC MODPACK TAB ==================== */}
      {activeTab === 'modpack' && (
        <ModpackShowcase
          lang={lang as Lang}
          isTwitchLive={isTwitchLive}
          onOpenSupport={() => setSupportOpen(true)}
        />
      )}

      {/* ==================== 1:1 MAP SIZE COMPARISON PANEL (GTA VI vs V vs IV) ==================== */}
      {activeTab === 'map' && compareOpen && (
        <div className="g6-compare-panel">
          <div className="g6-cmp-head">
            <div>
              <span className="g6-eyebrow-sm">
                {isRu ? 'МАСШТАБ 1:1 В МЕТРАХ RAGE' : 'TRUE 1:1 RAGE METER SCALE'}
              </span>
              <strong>{isRu ? 'Леонида vs GTA V и GTA IV' : 'Leonida vs GTA V & GTA IV'}</strong>
            </div>
            <button className="g6-icon-btn" onClick={() => setCompareOpen(false)} aria-label="Close compare">
              <X size={14} />
            </button>
          </div>

          <div className="g6-cmp-toggles">
            <button
              className={`g6-cmp-toggle gtav ${showGtaV ? 'on' : ''}`}
              onClick={() => setShowGtaV((v) => !v)}
            >
              <span className="g6-dot" style={{ background: '#fbbf24' }} />
              <div>
                <b>GTA V · Los Santos</b>
                <small>{isRu ? '50.2 км² суши · 7.4×11.0 км' : '50.2 km² land · 7.4×11.0 km'}</small>
              </div>
              <span className="g6-cmp-mult">1.44×</span>
            </button>
            <button
              className={`g6-cmp-toggle gtaiv ${showGtaIV ? 'on' : ''}`}
              onClick={() => setShowGtaIV((v) => !v)}
            >
              <span className="g6-dot" style={{ background: '#38bdf8' }} />
              <div>
                <b>GTA IV · Liberty City</b>
                <small>{isRu ? '8.5 км² суши · 5.1×3.3 км' : '8.5 km² land · 5.1×3.3 km'}</small>
              </div>
              <span className="g6-cmp-mult">8.5×</span>
            </button>
          </div>

          <div className="g6-cmp-ref">
            <span>
              <b>GTA VI (Leonida):</b> {isRu ? '72.2 км² суши · 12.0×17.4 км' : '72.2 km² land · 12.0×17.4 km'}
            </span>
          </div>

          <label className="g6-cmp-slider">
            <span>{isRu ? 'Прозрачность' : 'Opacity'}: {Math.round(compareOpacity * 100)}%</span>
            <input
              type="range"
              min={0.25}
              max={1}
              step={0.05}
              value={compareOpacity}
              onChange={(e) => setCompareOpacity(parseFloat(e.target.value))}
            />
          </label>

          <div className="g6-cmp-presets">
            <button
              onClick={() => {
                setGtavCenter(COMPARE_SPECS.gtav.viceCenter);
                setGtaivCenter(COMPARE_SPECS.gtaiv.viceCenter);
                leafletMapRef.current?.setView([-128, 152], 3, { animate: true });
              }}
            >
              {isRu ? 'На Вайс-Сити' : 'Over Vice City'}
            </button>
            <button
              onClick={() => {
                setGtavCenter(COMPARE_SPECS.gtav.sideCenter);
                setGtaivCenter(COMPARE_SPECS.gtaiv.sideCenter);
                leafletMapRef.current?.setView([-124, 108], 3, { animate: true });
              }}
            >
              {isRu ? 'Рядом' : 'Side by Side'}
            </button>
          </div>
          <p className="g6-cmp-hint">
            {isRu ? '✥ Тяни плашки GTA V и GTA IV прямо по карте!' : '✥ Drag the GTA V / GTA IV handles anywhere on the map!'}
          </p>
        </div>
      )}

      {/* ==================== FLOATING BOTTOM LIQUID-GLASS DOCK ==================== */}
      <nav className="g6-bottom-dock-wrap" aria-label="Primary navigation">
        <div className="g6-bottom-dock">
          <button
            className={`g6-dock-item ${activeTab === 'map' ? 'active' : ''}`}
            onClick={() => setActiveTab('map')}
          >
            <MapIcon size={16} />
            <span>{isRu ? 'КАРТА' : 'MAP'}</span>
          </button>
          <button
            className={`g6-dock-item ${activeTab === 'vehicles' ? 'active' : ''}`}
            onClick={() => setActiveTab('vehicles')}
          >
            <Car size={16} />
            <span>{isRu ? 'ТРАНСПОРТ' : 'VEHICLES'}</span>
            <em className="g6-dock-badge">{allVehicles.length || 274}</em>
          </button>
          <button
            className={`g6-dock-item ${activeTab === 'codes' ? 'active' : ''}`}
            onClick={() => setActiveTab('codes')}
          >
            <KeyRound size={16} />
            <span>{isRu ? 'КОДЫ' : 'CODES'}</span>
          </button>
          <button
            className={`g6-dock-item modpack ${activeTab === 'modpack' ? 'active' : ''}`}
            onClick={() => setActiveTab('modpack')}
          >
            <Package size={16} />
            <span>{isRu ? 'МОДПАК' : 'MODPACK'}</span>
            <em className="g6-dock-badge hot">PC</em>
          </button>

          <div className="g6-dock-sep" />

          <a
            href={CREATOR_LINKS.telegram}
            target="_blank"
            rel="noopener noreferrer"
            className="g6-dock-social"
            title="Telegram"
          >
            <FaTelegram size={15} />
          </a>
          <a
            href={CREATOR_LINKS.twitch}
            target="_blank"
            rel="noopener noreferrer"
            className={`g6-dock-social ${isTwitchLive ? 'live' : ''}`}
            title="Twitch"
          >
            <FaTwitch size={15} />
          </a>
        </div>
        <Gta6DomainCountdown
          variant="floating"
          lang={lang as Lang}
          onOpenSupport={() => setSupportOpen(true)}
        />
      </nav>

      {/* ==================== MODALS ==================== */}
      <SupportModal
        open={supportOpen}
        onClose={() => setSupportOpen(false)}
        lang={lang as Lang}
        isTwitchLive={isTwitchLive}
      />

      {lightbox && (
        <div className="g6-modal-backdrop" onClick={(e) => e.target === e.currentTarget && setLightbox(null)}>
          <div className="g6-lightbox-card">
            <img src={lightbox.img} alt={lightbox.title} />
            <div className="g6-lightbox-foot">
              <div>
                <strong>{lightbox.title}</strong>
                <span>{lightbox.sub}</span>
              </div>
              <button className="g6-icon-btn" onClick={() => setLightbox(null)}>
                <X size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {helpOpen && (
        <div className="g6-modal-backdrop" onClick={(e) => e.target === e.currentTarget && setHelpOpen(false)}>
          <div className="g6-modal-card g6-help-modal">
            <div className="g6-modal-head">
              <div className="g6-modal-title-wrap">
                <HelpCircle size={17} className="g6-accent-pink" />
                <span>{isRu ? 'ПАМЯТКА ПО ТРЕКЕРАМ И WAiNK' : 'TRACKER & WAiNK CHEATSHEET'}</span>
              </div>
              <button className="g6-icon-btn" onClick={() => setHelpOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="g6-help-grid">
              <div className="g6-help-box">
                <h4>{isRu ? 'Сканер WAiNK (↑ + R1 / RB)' : 'WAiNK Scanner (↑ + R1 / RB)'}</h4>
                <p>
                  {isRu
                    ? 'Достань телефон, зажми R1/RB и наведи на машину или байк — сразу покажет замок, трекер и стоимость регистрации.'
                    : 'Pull out your phone, hold R1/RB and aim at any car or bike to reveal lock state, tracker tier, and registration cost.'}
                </p>
              </div>
              <div className="g6-help-box" style={{ borderLeftColor: '#ffffff' }}>
                <h4>{isRu ? 'Без трекера (None)' : 'No Tracker (None)'}</h4>
                <p>
                  {isRu
                    ? 'Не палят копам — сразу гони в ближайший Pay ’n’ Spray и регистрируй. Почти все топовые байки и эксклюзивы без трекера.'
                    : 'Zero police alerts — drive straight to any Pay ’n’ Spray to register. Most top bikes & quest exclusives have no tracker.'}
                </p>
              </div>
              <div className="g6-help-box" style={{ borderLeftColor: '#ffb703' }}>
                <h4>{isRu ? 'Жёлтый трекер (Standard)' : 'Yellow Tracker (Standard)'}</h4>
                <p>
                  {isRu
                    ? 'Снимается с Главы 3 в любом Pay ’n’ Spray (нужен свободный слот в гараже). Не паркуйся рядом с полицией.'
                    : 'Removable from Chapter 3 at any Pay ’n’ Spray (requires a free garage slot). Avoid idling near cops.'}
                </p>
              </div>
              <div className="g6-help-box" style={{ borderLeftColor: '#ff2a6d' }}>
                <h4>{isRu ? 'Красный трекер (Advanced)' : 'Red Tracker (Advanced)'}</h4>
                <p>
                  {isRu
                    ? 'Если сбросить скорость или выйти на ~5 сек — кидает маяк полиции. Снятие открывается после ветки Рэнди и «¡Dale Mamba!».'
                    : 'Slowing down or stepping out for ~5s alerts police immediately. Removal unlocks after Randy’s arc & “¡Dale Mamba!”.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && <div className="g6-toast">{toast}</div>}
    </div>
  );
}
