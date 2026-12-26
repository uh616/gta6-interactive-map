import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Cpu,
  Gamepad2,
  Globe,
  Heart,
  Layers,
  MapPin,
  Package,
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
  { coin: 'LTC', network: 'Litecoin', address: 'LUw7eVZfJsUQC8eojaLdNf6cYAp7bxNVBU', color: '#b4b8c4' },
  { coin: 'ETH', network: 'Ethereum', address: '0xF02ba2AD6C5048f476c44BcDc7CAD4507908077e', color: '#627eea' },
  { coin: 'USDT', network: 'TRC20', address: 'TCTLs8HpeL9N8p1v2vLMnYu3EfvGPx7ExB', color: '#26a17b' },
  { coin: 'TON', network: 'USDT · GRAM', address: 'UQD9YIV41jh77mMTrs6rvG0s0hOubfMqH6DfA6MfySKBixHI', color: '#0098ea' },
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

// Domain 6i6.lol expiration date: 11.07.2027 (end of day MSK — synced with 6i6.lol DomainCountdown)
const DOMAIN_EXPIRY_MS = new Date('2027-07-11T23:59:59+03:00').getTime();

function calcDomainTimeLeft() {
  const diff = DOMAIN_EXPIRY_MS - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const totalSeconds = Math.floor(diff / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    expired: false,
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

interface Gta6DomainCountdownProps {
  variant: 'floating' | 'inline';
  lang: Lang;
  onOpenSupport?: () => void;
}

export function Gta6DomainCountdown({ variant, lang, onOpenSupport }: Gta6DomainCountdownProps) {
  const [timeLeft, setTimeLeft] = useState(() => calcDomainTimeLeft());
  const isRu = lang === 'ru';

  useEffect(() => {
    const id = window.setInterval(() => setTimeLeft(calcDomainTimeLeft()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const compactTimer = timeLeft.expired
    ? isRu
      ? 'истёк'
      : 'expired'
    : `${timeLeft.days}${isRu ? 'д' : 'd'} ${pad2(timeLeft.hours)}:${pad2(timeLeft.minutes)}:${pad2(timeLeft.seconds)}`;

  if (variant === 'floating') {
    return (
      <button
        type="button"
        className="g6-domain-float"
        onClick={onOpenSupport}
        title={
          isRu
            ? '11.07.2027 заканчивается домен 6i6.lol — нажми, чтобы поддержать проект'
            : '6i6.lol domain expires on 11.07.2027 — click to support'
        }
      >
        <span className="g6-domain-label-full">
          {isRu ? '6i6.lol закроется 11.07.2027' : '6i6.lol closes 11.07.2027'}
        </span>
        <span className="g6-domain-label-short">
          {isRu ? '6i6.lol до 11.07.2027' : '6i6.lol until 11.07.2027'}
        </span>
        <span className="g6-domain-sep" aria-hidden="true">·</span>
        <span className="g6-domain-time">{compactTimer}</span>
      </button>
    );
  }

  return (
    <div className="g6-domain-inline">
      <div className="g6-domain-inline-timer" role="timer" aria-live="off">
        <span>11.07.2027</span>
        <span className="g6-domain-sep" aria-hidden="true">·</span>
        <span className="g6-domain-inline-digits">{compactTimer}</span>
      </div>
      <p className="g6-domain-inline-note">
        {isRu
          ? 'заканчивается домен и сайт с картой закроется — продлить не на что, донатов нет'
          : "domain expires and the map site will close — can't afford to renew it without donations"}
      </p>
    </div>
  );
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
      <div className="g6-modal-card g6-support-modal" role="dialog" aria-modal="true">
        <div className="g6-modal-head">
          <div className="g6-modal-title-wrap">
            <span className="g6-modal-heart-dot" aria-hidden="true">
              <Heart size={14} />
            </span>
            <span>{isRu ? 'ПОДДЕРЖАТЬ ПРОЕКТ' : 'SUPPORT THE PROJECT'}</span>
            <span className="g6-modal-title-sep">//</span>
            <span className="g6-modal-title-tag">616</span>
          </div>
          <button type="button" className="g6-icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="g6-modal-body g6-sup-body">
          <p className="g6-support-lead">
            {isRu
              ? 'Карта на 6 076 меток (1 304 помещения, события, пасхалки и 274 авто) полностью бесплатна и без лимитов для PS5, Xbox и ПК. Если сэкономила время — поддержи разработку.'
              : 'This 6,076-marker map (1,304 interiors, events, easter eggs & 274 HD vehicles) is 100% free with zero paywalls for PS5, Xbox & PC. If it saved you hours — support the creator.'}
          </p>

          <Gta6DomainCountdown variant="inline" lang={lang} />

          {/* Primary Support Actions — Clear Hierarchy */}
          <div className="g6-sup-actions">
            <a
              href={CREATOR_LINKS.boostyDonate}
              target="_blank"
              rel="noopener noreferrer"
              className="g6-sup-plate primary"
            >
              <span className="g6-sup-plate-ico boosty">
                <SiBoosty size={19} />
              </span>
              <div className="g6-sup-plate-text">
                <strong>{isRu ? 'Поддержать картой на Boosty' : 'Donate by Card on Boosty'}</strong>
                <span>{isRu ? 'Любая сумма в поддержку хостинга и обновлений' : 'Any amount to support hosting & updates'}</span>
              </div>
              <span className="g6-sup-plate-cta">
                <span>{isRu ? 'Донат' : 'Donate'}</span>
                <ArrowUpRight size={14} />
              </span>
            </a>

            <a
              href={CREATOR_LINKS.boostyModpack}
              target="_blank"
              rel="noopener noreferrer"
              className="g6-sup-plate secondary"
            >
              <span className="g6-sup-plate-ico modpack">
                <Package size={18} />
              </span>
              <div className="g6-sup-plate-text">
                <div className="g6-sup-plate-row">
                  <strong>{isRu ? 'PC Модпак 616' : '616 PC Modpack'}</strong>
                  <em className="g6-sup-ver-tag">v1.1</em>
                </div>
                <span>{isRu ? '1-клик установщик, Spotify радио, HUD, VISE 1.0' : '1-Click installer, Spotify radio, HUD, VISE 1.0'}</span>
              </div>
              <span className="g6-sup-plate-cta ghost">
                <span>Boosty</span>
                <ArrowUpRight size={14} />
              </span>
            </a>
          </div>

          {/* Unified Sleek Crypto Table (no nested boxes, no rainbow borders) */}
          <div className="g6-crypto-section">
            <div className="g6-crypto-head">
              <div className="g6-crypto-head-left">
                <Wallet size={13} />
                <span>{isRu ? 'КРИПТОВАЛЮТА' : 'CRYPTOCURRENCY'}</span>
              </div>
              <span className="g6-crypto-head-hint">{isRu ? 'клик — скопировать' : 'click to copy'}</span>
            </div>
            <div className="g6-crypto-panel">
              {CRYPTO_WALLETS.map((w, idx) => {
                const isCopied = copiedIdx === idx;
                return (
                  <button
                    type="button"
                    key={`${w.coin}-${w.network}`}
                    className={`g6-crypto-row ${isCopied ? 'is-copied' : ''}`}
                    onClick={() => handleCopy(w.address, idx)}
                  >
                    <span className="g6-crypto-id">
                      <i className="g6-crypto-dot" style={{ backgroundColor: w.color }} />
                      <span className="g6-crypto-coin">{w.coin}</span>
                      <span className="g6-crypto-net">{w.network}</span>
                    </span>
                    <code className="g6-crypto-addr">{w.address}</code>
                    <span className="g6-crypto-copy">
                      {isCopied ? (
                        <>
                          <Check size={13} />
                          <span>{isRu ? 'Скопировано' : 'Copied'}</span>
                        </>
                      ) : (
                        <Copy size={14} />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Balanced Single-Row Creator Links Footer */}
          <div className="g6-sup-footer">
            <div className="g6-socials-bar">
              <a href={CREATOR_LINKS.site} target="_blank" rel="noopener noreferrer" className="g6-social-pill site">
                <Globe size={14} />
                <span>6i6.lol</span>
              </a>
              <a
                href={CREATOR_LINKS.twitch}
                target="_blank"
                rel="noopener noreferrer"
                className={`g6-social-pill twitch ${isTwitchLive ? 'is-live' : ''}`}
              >
                <FaTwitch size={14} />
                <span>Twitch</span>
                {isTwitchLive && <em className="g6-live-tag">LIVE</em>}
              </a>
              <a href={CREATOR_LINKS.telegram} target="_blank" rel="noopener noreferrer" className="g6-social-pill">
                <FaTelegram size={14} />
                <span>Telegram</span>
              </a>
              <a href={CREATOR_LINKS.youtube} target="_blank" rel="noopener noreferrer" className="g6-social-pill">
                <FaYoutube size={14} />
                <span>YouTube</span>
              </a>
              <a href={CREATOR_LINKS.tiktok} target="_blank" rel="noopener noreferrer" className="g6-social-pill">
                <FaTiktok size={13} />
                <span>TikTok</span>
              </a>
            </div>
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
      num: '01',
      icon: <Cpu size={16} />,
      tag: 'CORE',
      title: isRu ? 'VISE 1.0.0 + Анти-фриз сетап' : 'VISE 1.0.0 + Frame-Pacing Stack',
      desc: isRu
        ? 'Свежайший VISE 1.0.0 с вынесенным в фон GameInput, 2 ГБ текстурным бюджетом и без чёрных экранов FrameGen.'
        : 'Latest VISE 1.0.0 with background GameInput, 2 GiB texture budget, and DX12 FrameGen overlay fixes.',
    },
    {
      num: '02',
      icon: <MapPin size={16} />,
      tag: 'RU / EN',
      title: isRu ? 'Трекер карты + полный RU-перевод' : 'In-Game Map Tracker + Full RU/EN',
      desc: isRu
        ? 'Leonida Map Tracker 1.43 с автосинхронизацией сейва и переводом всех 4 772 меток (события, пасхалки, авто) на русский.'
        : 'Leonida Map Tracker 1.43 with live save sync, minimap blips, and complete EN + RU localization for 4,772 markers.',
    },
    {
      num: '03',
      icon: <Radio size={16} />,
      tag: 'FIXED',
      title: isRu ? 'Spotify Радио без крашей и эха' : 'Crash-Free Spotify Radio + Auto-Tune',
      desc: isRu
        ? 'Починены вылеты на геймпаде, двоение звука и сброс громкости на 50%. Автовыбор твоей станции при посадке + гайд.'
        : 'Fixes gamepad crashes, double-audio echo & 50% volume resets. Auto-tunes your station in every car + setup guide.',
    },
    {
      num: '04',
      icon: <Zap size={16} />,
      tag: 'HUD',
      title: isRu ? 'Минималистичный HUD 616' : 'Custom Minimal 616 HUD Suite',
      desc: isRu
        ? 'Фирменный спидометр справа от миникарты, индикатор уровня отношений Джейсона/Люсии и живой таймер погони копов.'
        : 'Obsidian minimal speedometer, Jason & Lucia relationship meter, and live police chase / BOLO cooldown timer.',
    },
    {
      num: '05',
      icon: <Sparkles size={16} />,
      tag: 'v1.3.1',
      title: isRu ? 'ExtendedShops 1.3.1 + Бег дома' : 'ExtendedShops 1.3.1 + Indoor Sprint',
      desc: isRu
        ? 'Стабильная 1.3.1 без бага пропадающих тату и авто-маски. Разблокирован бег и прыжки в убежищах, убран жёлтый фильтр.'
        : 'Stable 1.3.1 without tattoo/mask bugs. Unlocked sprinting & jumping in safehouses (mission-safe) + NoFilter clarity.',
    },
    {
      num: '06',
      icon: <Gamepad2 size={16} />,
      tag: 'PAD FIX',
      title: isRu ? 'VI Emotes 2.0.1 + Кастомные номера' : 'VI Emotes 2.0.1 + Custom Plates',
      desc: isRu
        ? '157 эмоций с пропатченным вводом на DualShock/Xbox (крестовина работает без сбоев) + свои надписи на номерах тачек.'
        : '157 emotes with patched DualShock/Xbox D-pad fallthrough + custom license plate plugin set during 1-click install.',
    },
    {
      num: '07',
      icon: <Layers size={16} />,
      tag: '.CMD',
      title: isRu ? '1-Клик установщик + автобэкап' : '1-Click Windows Installer + Backup',
      desc: isRu
        ? 'Сам находит LarpMoreBetter / VODKA, делает резервную копию и ставит всё за 10 сек. Кастомная одежда вынесена отдельно.'
        : 'Auto-detects LarpMoreBetter / VODKA, creates a backup first, and installs cleanly in seconds. Custom outfits are opt-in.',
    },
    {
      num: '08',
      icon: <ShieldCheck size={16} />,
      tag: 'TESTED',
      title: isRu ? 'Проверено на 8-часовых стримах' : 'Battle-Tested on 8-Hour Streams',
      desc: isRu
        ? 'Ноль конфликтующих плагинов, зависаний меню и утечек памяти. Внутри честные кредиты всех open-source авторов.'
        : 'Zero conflicting plugins, menu freezes, or VRAM leaks. Full open-source author credits & licenses included inside.',
    },
  ];

  const stats = [
    { val: 'v1.1', label: isRu ? 'Актуальная сборка' : 'Latest release' },
    { val: '610 МБ', label: isRu ? 'Архив · 1-клик .cmd' : 'Archive · 1-click .cmd' },
    { val: '0', label: isRu ? 'Конфликтов за 8ч стримов' : 'Conflicts on 8h streams' },
  ];

  return (
    <div className="g6-page-scroll">
      <div className="g6-modpack-wrap">
        {/* Architectural Obsidian Hero */}
        <section className="g6-mp-hero">
          <div className="g6-mp-hero-text">
            <div className="g6-mp-eyebrow">
              <span className="g6-mp-eyebrow-dot" aria-hidden="true" />
              <span>PC EDITION</span>
              <span className="g6-mp-eyebrow-sep">/</span>
              <span>GTA VI 1.0.2.1</span>
              <span className="g6-mp-eyebrow-sep">/</span>
              <span>LMB &amp; VODKA</span>
            </div>

            <div className="g6-mp-title-row">
              <h1>{isRu ? 'Модпак 616' : '616 PC Modpack'}</h1>
              <span className="g6-mp-ver-pill">v1.1</span>
            </div>

            <p className="g6-mp-lead">
              {isRu
                ? 'Стабильный сетап, на котором я стримлю GTA VI по 8 часов без вылетов: настроенный Spotify в тачках, русский трекер карты, минималистичный HUD, таймер копов, бег дома, 157 эмоций и установка в 1 клик.'
                : 'The exact crash-free setup I run on 8-hour GTA VI streams: fixed Spotify car radio, in-game RU/EN map tracker, minimal HUD & police cooldown timer, indoor sprint, 157 emotes, and a 1-click Windows installer.'}
            </p>

            <div className="g6-mp-actions">
              <a
                href={CREATOR_LINKS.boostyModpack}
                target="_blank"
                rel="noopener noreferrer"
                className="g6-btn-solid"
              >
                <SiBoosty size={16} />
                <span>{isRu ? 'Забрать на Boosty' : 'Get on Boosty'}</span>
                <ArrowUpRight size={15} />
              </a>
              <a
                href={CREATOR_LINKS.twitch}
                target="_blank"
                rel="noopener noreferrer"
                className={`g6-btn-ghost ${isTwitchLive ? 'is-live' : ''}`}
              >
                <Tv size={15} />
                <span>
                  {isTwitchLive
                    ? isRu
                      ? 'Стрим LIVE'
                      : 'Watch LIVE'
                    : isRu
                      ? 'Геймплей на Twitch'
                      : 'Twitch Gameplay'}
                </span>
              </a>
              <button type="button" className="g6-btn-ghost" onClick={onOpenSupport}>
                <Heart size={14} />
                <span>{isRu ? 'Донат / Крипта' : 'Donate / Crypto'}</span>
              </button>
            </div>

            <div className="g6-mp-stats">
              {stats.map((st) => (
                <div key={st.val} className="g6-mp-stat">
                  <strong>{st.val}</strong>
                  <span>{st.label}</span>
                </div>
              ))}
            </div>

            <div className="g6-mp-console-note">
              <Gamepad2 size={15} />
              <span>
                {isRu
                  ? 'Играешь на PS5 или Xbox? Интерактивная карта, все 6 076 меток, 274 авто в HD и экспорт прогресса здесь бесплатны навсегда.'
                  : 'On PS5 or Xbox? The interactive map, all 6,076 markers, 274 HD vehicles & progress export on this site are 100% free forever.'}
              </span>
            </div>
          </div>

          <div className="g6-mp-hero-visual">
            <img
              src="/gta6/modpack-cover.webp?v=1.1"
              alt="616 GTA VI PC Modpack v1.1 Architecture"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = '/gta6/vehicles/andrew-nodes-thrax.webp';
              }}
            />
          </div>
        </section>

        {/* Section Divider */}
        <div className="g6-mp-sec-head">
          <span>{isRu ? 'СОСТАВ СБОРКИ // 8 МОДУЛЕЙ' : 'INCLUDED STACK // 8 MODULES'}</span>
          <span className="g6-mp-sec-meta">VISE 1.0.0 · 1-CLICK .CMD · AUTO-BACKUP</span>
        </div>

        {/* 4x2 Architectural Module Matrix */}
        <div className="g6-mp-grid">
          {features.map((f) => (
            <article key={f.num} className="g6-mp-card">
              <div className="g6-mp-card-top">
                <div className="g6-mp-card-ico">{f.icon}</div>
                <div className="g6-mp-card-meta">
                  <span className="g6-mp-card-tag">{f.tag}</span>
                  <span className="g6-mp-card-num">{f.num}</span>
                </div>
              </div>
              <h3>{f.title}</h3>
              <p>{f.desc}</p>
            </article>
          ))}
        </div>

        {/* Clean Obsidian Bottom CTA Plate */}
        <div className="g6-mp-footer-bar">
          <div className="g6-mp-footer-copy">
            <strong>{isRu ? 'Установка занимает 10 секунд' : 'Installs cleanly in 10 seconds'}</strong>
            <span>
              {isRu
                ? 'Внутри архива v1.1: 1-клик установщик, текстовый гайд по Spotify, опциональная папка со шмотками и все фиксы.'
                : 'Inside v1.1 archive: 1-click Windows installer, EN/RU Spotify setup guide, opt-in clothing extras & all stability fixes.'}
            </span>
          </div>
          <div className="g6-mp-footer-acts">
            <a
              href={CREATOR_LINKS.boostyModpack}
              target="_blank"
              rel="noopener noreferrer"
              className="g6-btn-solid"
            >
              <SiBoosty size={15} />
              <span>{isRu ? 'Перейти на Boosty' : 'Open Boosty'}</span>
              <ArrowUpRight size={15} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
