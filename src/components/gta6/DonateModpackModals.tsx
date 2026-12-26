import { useState } from 'react';
import {
  Check,
  Copy,
  Cpu,
  ExternalLink,
  Gamepad2,
  Heart,
  Layers,
  MapPin,
  Radio,
  ShieldCheck,
  Sparkles,
  Tv,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { FaTelegram, FaTiktok, FaTwitch, FaYoutube } from 'react-icons/fa6';
import { SiBoosty } from 'react-icons/si';
import type { Lang } from './types';

// Easy-to-update creator links
export const CREATOR_LINKS = {
  site: 'https://6i6.lol/',
  twitch: 'https://www.twitch.tv/solnechniyre6enok',
  telegram: 'https://t.me/solnechniyre6enok',
  youtube: 'https://www.youtube.com/@616minutes',
  tiktok: 'https://www.tiktok.com/@oh6i6',
  boostyModpack: 'https://boosty.to/6i6/posts/9d3fec58-47ee-40ea-a3a3-b4adda110a26',
  boostyDonate: 'https://boosty.to/6i6/donate',
};

export const CRYPTO_WALLETS = [
  { coin: 'BTC', network: 'Bitcoin', address: 'bc1qh5ut8uzajnllk0c3sgxpu0pd7v0gfm5hlsp7vf', color: '#f7931a' },
  { coin: 'LTC', network: 'Litecoin', address: 'LUw7eVZfJsUQC8eojaLdNf6cYAp7bxNVBU', color: '#bfbbbb' },
  { coin: 'ETH', network: 'Ethereum', address: '0xF02ba2AD6C5048f476c44BcDc7CAD4507908077e', color: '#627eea' },
  { coin: 'USDT', network: 'TRC20', address: 'TCTLs8HpeL9N8p1v2vLMnYu3EfvGPx7ExB', color: '#26a17b' },
  { coin: 'GRAM', network: 'TON', address: 'UQD9YIV41jh77mMTrs6rvG0s0hOubfMqH6DfA6MfySKBixHI', color: '#0098ea' },
  { coin: 'USDT', network: 'TON', address: 'UQD9YIV41jh77mMTrs6rvG0s0hOubfMqH6DfA6MfySKBixHI', color: '#26a17b' },
];

export function copyText(text: string) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).catch(() => {});
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.left = '-9999px';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
  } catch {}
  document.body.removeChild(ta);
}

interface SupportModalProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  isTwitchLive: boolean;
}

export function SupportModal({ open, onClose, lang, isTwitchLive }: SupportModalProps) {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const isRu = lang === 'ru';

  if (!open) return null;

  const handleCopy = (addr: string, idx: number) => {
    copyText(addr);
    setCopiedIdx(idx);
    window.setTimeout(() => setCopiedIdx(null), 1800);
  };

  return (
    <div className="g6-modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="g6-modal-card g6-support-modal">
        <div className="g6-modal-head">
          <div className="g6-modal-title-wrap">
            <Heart size={18} className="g6-accent-pink" />
            <span>{isRu ? 'ПОДДЕРЖАТЬ ПРОЕКТ // 616' : 'SUPPORT THE PROJECT // 616'}</span>
          </div>
          <button className="g6-icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="g6-modal-body">
          <p className="g6-support-lead">
            {isRu
              ? 'Эта карта с 6 076 метками (включая 1 304 помещения, события, пасхалки и 274 авто) полностью бесплатна и без лимитов для игроков на PS5, Xbox и ПК. Если она помогла — поддержи стримера и разработку!'
              : 'This 6,076-marker interactive map (including 1,304 enterable interiors, random events, easter eggs & 274 HD vehicles) is 100% free with zero paywalls for PS5, Xbox & PC players. If it saved you hours — support the creator!'}
          </p>

          {/* Creator Socials + Twitch Live */}
          <div className="g6-socials-row">
            <a href={CREATOR_LINKS.site} target="_blank" rel="noopener noreferrer" className="g6-social-chip site">
              <Sparkles size={15} />
              <span>6i6.lol · {isRu ? 'Все проекты' : 'All Projects'}</span>
              <ExternalLink size={12} />
            </a>
            <a href={CREATOR_LINKS.twitch} target="_blank" rel="noopener noreferrer" className={`g6-social-chip twitch ${isTwitchLive ? 'is-live' : ''}`}>
              <FaTwitch size={16} />
              <span>Twitch · solnechniyre6enok</span>
              {isTwitchLive && <em className="g6-live-tag">LIVE</em>}
              <ExternalLink size={12} />
            </a>
            <a href={CREATOR_LINKS.telegram} target="_blank" rel="noopener noreferrer" className="g6-social-chip tg">
              <FaTelegram size={16} />
              <span>Telegram</span>
              <ExternalLink size={12} />
            </a>
            <a href={CREATOR_LINKS.youtube} target="_blank" rel="noopener noreferrer" className="g6-social-chip yt">
              <FaYoutube size={16} />
              <span>YouTube</span>
              <ExternalLink size={12} />
            </a>
            <a href={CREATOR_LINKS.tiktok} target="_blank" rel="noopener noreferrer" className="g6-social-chip tt">
              <FaTiktok size={15} />
              <span>TikTok</span>
              <ExternalLink size={12} />
            </a>
          </div>

          {/* Boosty Primary CTA */}
          <div className="g6-boosty-grid">
            <a href={CREATOR_LINKS.boostyDonate} target="_blank" rel="noopener noreferrer" className="g6-boosty-btn primary">
              <SiBoosty size={20} />
              <div>
                <strong>{isRu ? 'Донат картой (Boosty)' : 'Donate by Card (Boosty)'}</strong>
                <span>{isRu ? 'Любая сумма в поддержку карты' : 'Support map hosting & updates'}</span>
              </div>
              <ExternalLink size={15} />
            </a>
            <a href={CREATOR_LINKS.boostyModpack} target="_blank" rel="noopener noreferrer" className="g6-boosty-btn secondary">
              <Zap size={19} />
              <div>
                <strong>{isRu ? 'PC Модпак 616 на Boosty' : '616 PC Modpack on Boosty'}</strong>
                <span>{isRu ? '1-клик установщик, Spotify, HUD, VISE 1.0' : '1-Click installer, Spotify fix, HUD, VISE 1.0'}</span>
              </div>
              <ExternalLink size={15} />
            </a>
          </div>

          {/* Crypto Grid */}
          <div className="g6-crypto-head">
            <Wallet size={14} />
            <span>{isRu ? 'КРИПТОВАЛЮТА (КЛИК — СКОПИРОВАТЬ)' : 'CRYPTOCURRENCY (CLICK TO COPY)'}</span>
          </div>
          <div className="g6-crypto-list">
            {CRYPTO_WALLETS.map((w, idx) => (
              <button key={`${w.coin}-${w.network}`} className="g6-crypto-row" onClick={() => handleCopy(w.address, idx)}>
                <span className="g6-crypto-badge" style={{ borderColor: w.color, color: w.color }}>
                  {w.coin}
                  <small>{w.network}</small>
                </span>
                <code className="g6-crypto-addr">{w.address}</code>
                <span className="g6-crypto-copy">
                  {copiedIdx === idx ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

interface ModpackViewProps {
  lang: Lang;
  isTwitchLive: boolean;
  onOpenSupport: () => void;
}

export function ModpackShowcase({ lang, isTwitchLive, onOpenSupport }: ModpackViewProps) {
  const isRu = lang === 'ru';

  const features = [
    {
      icon: <Cpu size={18} />,
      title: isRu ? 'VISE 1.0.0 + Анти-фриз сетап' : 'VISE 1.0.0 + Frame-Pacing Stack',
      desc: isRu
        ? 'Свежайший VISE 1.0.0 с вынесенным в фон GameInput, 2 ГБ текстурным бюджетом и без чёрных экранов FrameGen.'
        : 'Latest VISE 1.0.0 with background GameInput, 2 GiB texture budget, and DX12 FrameGen overlay fixes.',
    },
    {
      icon: <MapPin size={18} />,
      title: isRu ? 'Внутриигровая карта + полный RU-перевод' : 'In-Game Map Tracker + Full RU/EN',
      desc: isRu
        ? 'Leonida Map Tracker 1.43 с автосинхронизацией сейва и полным переводом всех 4 362 меток на русский язык.'
        : 'Leonida Map Tracker 1.43 with live save sync, minimap blips, and complete EN + RU marker localization.',
    },
    {
      icon: <Radio size={18} />,
      title: isRu ? 'Spotify Радио без багов + Автовыбор' : 'Bug-Free Spotify Radio + Auto-Tune',
      desc: isRu
        ? 'Починено двоение звука и сброс громкости на 50%, добавлен скрипт автовыбора твоей станции при посадке в машину + гайд по Spotify.'
        : 'Fixes double-audio echo & 50% volume resets, auto-tunes your custom station in every car, includes step-by-step Spotify guide.',
    },
    {
      icon: <Zap size={18} />,
      title: isRu ? 'Авторский минималистичный HUD 616' : 'Custom Minimal 616 HUD Suite',
      desc: isRu
        ? 'Фирменный спидометр справа от миникарты, индикатор уровня отношений Джейсона/Люсии + живой таймер погони и розыска полиции.'
        : 'Obsidian minimal speedometer, Jason & Lucia relationship meter, and live police chase / BOLO cooldown timer.',
    },
    {
      icon: <Sparkles size={18} />,
      title: isRu ? 'ExtendedShops 1.3.2 + Бег и прыжки дома' : 'ExtendedShops 1.3.2 + Sprint & Jump Indoors',
      desc: isRu
        ? 'Все вещи и гардероб открыты, снята душная блокировка бега и прыжков в убежищах/отелях (автопауза в миссиях), убран жёлтый фильтр.'
        : 'Full expanded wardrobe & shops, unlocked sprinting/jumping/mantling in all safehouses (mission-safe), NoFilter visual clarity.',
    },
    {
      icon: <Gamepad2 size={18} />,
      title: isRu ? 'VI Emotes 2.0.1 + Кастомные номера' : 'VI Emotes 2.0.1 + Custom License Plates',
      desc: isRu
        ? '157 эмоций с исправленным управлением на геймпаде (DualShock/Xbox) + плагин, куда можно вписать свой текст на номера машин.'
        : '157 emotes with fixed DualShock/Xbox D-pad binding + custom license plate plugin configurable during 1-click setup.',
    },
    {
      icon: <Layers size={18} />,
      title: isRu ? '1-Клик установщик + Опциональные шмотки' : '1-Click Windows Installer + Optional Extras',
      desc: isRu
        ? 'Сам находит LarpMoreBetter / VODKA, делает бэкап, ставит всё за 10 секунд. Кастомная одежда вынесена в отдельную выключенную папку.'
        : 'Auto-detects LarpMoreBetter / VODKA, creates a backup before installing, installs cleanly in seconds. Custom clothing is opt-in only.',
    },
    {
      icon: <ShieldCheck size={18} />,
      title: isRu ? 'Проверено на многочасовых стримах' : 'Battle-Tested on 8-Hour Live Streams',
      desc: isRu
        ? 'Никаких конфликтующих модов, зависаний меню и утечек FPS. Честные кредиты всех open-source авторов внутри архива.'
        : 'Zero mod conflicts, clean validated scripts, steady frametimes. Full open-source author credits & licenses bundled.',
    },
  ];

  return (
    <div className="g6-page-scroll">
      <div className="g6-modpack-wrap">
        <div className="g6-mp-hero">
          <div className="g6-mp-hero-text">
            <div className="g6-mp-eyebrow">
              <span>PC EDITION · GTA VI 1.0.2.1</span>
              <span className="g6-mp-dot" />
              <span>LARPMOREBETTER &amp; VODKA</span>
            </div>
            <h1>
              {isRu ? (
                <>
                  МОДПАК <span className="g6-grad-text">616 EDITION</span>
                </>
              ) : (
                <>
                  616 <span className="g6-grad-text">PC MODPACK</span>
                </>
              )}
            </h1>
            <p>
              {isRu
                ? 'Точно такой же стабильный сетап, на котором я стримлю GTA VI по 8 часов без вылетов: настроенный Spotify в тачках, русский трекер карты, спидометр, таймер копов, бег дома, 157 эмоций и установка в 1 клик.'
                : 'The exact crash-free setup I run on 8-hour GTA VI streams: fixed Spotify car radio, in-game map tracker, custom minimal speedometer & police cooldown HUD, indoor sprint & jump, 157 emotes, and a 1-click Windows installer.'}
            </p>
            <div className="g6-mp-actions">
              <a href={CREATOR_LINKS.boostyModpack} target="_blank" rel="noopener noreferrer" className="g6-btn-vice">
                <SiBoosty size={17} />
                <span>{isRu ? 'Забрать модпак на Boosty' : 'Get Modpack on Boosty'}</span>
                <ExternalLink size={14} />
              </a>
              <a href={CREATOR_LINKS.twitch} target="_blank" rel="noopener noreferrer" className="g6-btn-ghost">
                <Tv size={16} />
                <span>{isTwitchLive ? (isRu ? 'Смотреть стрим LIVE' : 'Watch Live Stream') : (isRu ? 'Геймплей на Twitch' : 'Gameplay on Twitch')}</span>
              </a>
              <button className="g6-btn-ghost" onClick={onOpenSupport}>
                <Heart size={15} />
                <span>{isRu ? 'Донат / Крипта' : 'Donate / Crypto'}</span>
              </button>
            </div>
            <div className="g6-mp-ps5-note">
              {isRu
                ? '🎮 Играешь на PS5 или Xbox? Интерактивная карта, все 6 076 меток (включая 1 304 помещения), база 274 машин и экспорт прогресса на этом сайте — 100% бесплатны навсегда.'
                : '🎮 Playing on PS5 or Xbox? The interactive map, all 6,076 markers (including 1,304 interiors), 274 HD vehicles & unlimited progress tracking on this site are 100% free forever.'}
            </div>
          </div>

          <div className="g6-mp-hero-visual">
            <img
              src="/gta6/modpack-cover.webp"
              alt="616 GTA VI PC Modpack"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = '/gta6/vehicles/andrew-nodes-thrax.webp';
              }}
            />
            <div className="g6-mp-visual-tag">
              <span>VISE 1.0.0 READY</span>
              <b>1-CLICK INSTALLER</b>
            </div>
          </div>
        </div>

        <div className="g6-mp-grid">
          {features.map((f, i) => (
            <div key={i} className="g6-mp-card">
              <div className="g6-mp-card-ico">{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.desc}</p>
            </div>
          ))}
        </div>

        <div className="g6-mp-footer-bar">
          <div>
            <strong>{isRu ? 'Готов прокачать свою GTA VI за 1 минуту?' : 'Ready to upgrade your GTA VI in 1 minute?'}</strong>
            <span>
              {isRu
                ? 'Внутри архива: 1-клик установщик, PDF/TXT гайд по Spotify на RU/EN, опциональный пак шмота и обновления.'
                : 'Inside the archive: 1-click installer, EN/RU Spotify radio setup guide, opt-in clothing extras & free updates.'}
            </span>
          </div>
          <a href={CREATOR_LINKS.boostyModpack} target="_blank" rel="noopener noreferrer" className="g6-btn-vice">
            <SiBoosty size={16} />
            <span>{isRu ? 'Перейти на Boosty' : 'Open Boosty'}</span>
            <ExternalLink size={14} />
          </a>
        </div>
      </div>
    </div>
  );
}
