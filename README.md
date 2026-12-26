<div align="center">

<a href="https://6i6.lol/gta6">
  <img src="docs/cover-en.png" alt="LEONIDA // 616 — Free GTA VI Interactive Map & 274 HD Vehicles Database" width="100%" />
</a>

<br />
<br />

# LEONIDA // 616 — Free GTA VI Interactive Map

**6,076 verified Leonida markers (incl. 1,304 enterable interiors, 204 random events, 83 easter eggs, 12 quest chains & 1:1 GTA V / IV scale compare) · 274 HD vehicles · Zero paywalls · RU & EN**

[![Live Portal](https://img.shields.io/badge/LIVE_MAP-6i6.lol%2Fgta6-ff3b78?style=for-the-badge&logo=googlemaps&logoColor=white)](https://6i6.lol/gta6)
[![Markers](https://img.shields.io/badge/MARKERS-6%2C076_FREE-181b26?style=for-the-badge)](https://6i6.lol/gta6)
[![Vehicles](https://img.shields.io/badge/HD_VEHICLES-274_CARS_%26_BIKES-181b26?style=for-the-badge)](https://6i6.lol/gta6)
[![Platforms](https://img.shields.io/badge/PLATFORMS-PS5_%7C_XBOX_%7C_PC-38bdf8?style=for-the-badge)](https://6i6.lol/gta6)
[![License](https://img.shields.io/badge/LICENSE-MIT-22c55e?style=for-the-badge)](LICENSE)

[**Open Live Map → 6i6.lol/gta6**](https://6i6.lol/gta6) &nbsp;·&nbsp; [**PC 1-Click Modpack (Boosty)**](https://boosty.to/6i6/posts/9d3fec58-47ee-40ea-a3a3-b4adda110a26) &nbsp;·&nbsp; [**Watch Live on Twitch**](https://www.twitch.tv/solnechniyre6enok) &nbsp;·&nbsp; [**Русская версия ниже ↓**](#-русская-версия)

</div>

---

## Why This Map Exists

Most GTA VI interactive maps lock progress tracking behind a **100-marker paywall**, force account logins, spam banner ads, or lag heavily when rendering thousands of DOM pins on mobile next to a PS5/Xbox.

**LEONIDA // 616** is a fast, completely free, open-source companion portal built for **PS5, Xbox, and PC** players — zero limits, zero ads, zero logins, full **English & Russian** localization.

<p align="center">
  <img src="docs/map-preview-en.png" alt="Leonida Interactive Map Preview (EN)" width="100%" />
</p>

## Key Features

- **6,076 Verified Leonida Markers (19 Groups, 160 Categories)** — Includes **1,304 Enterable Interiors / Buildings** (extracted from GTA VI game data, split into Shops/Bars, Homes/Hotels, Offices/Industrial & Backrooms so you can track every building visited!), **204 Random Events**, **83 Easter Eggs**, **86 Safes**, **12 Interactive Multi-Step Secret Quest Walkthroughs** with numbered map routes, **1:1 Draggable GTA V & GTA IV Map Size Comparison**, all collectible trading card sets, AHOL street art, WAiNK scans, 397 stunts, 368 robberies, and more.
- **Unlimited Free Progress Tracking** — Check off as many markers as you want (no 100-pin limit), hide completed pins, and back up or transfer progress between PC and phone via **JSON Export / Import**.
- **274 HD Vehicles & Motorcycles Encyclopedia** — Dedicated catalog featuring the **Top 45 rarest exotics, quest rewards, no-tracker hypercars, motorcycles, yellow/red tracker cars** (with stats, registration prices, exact unlock guides) plus **229 Standout/Rare cars, boats, aircraft & police vehicles** with crisp `832×468` WebP studio photos.
- **10 Secret Garage Codes** — One-click copyable keypad codes linked directly to their exact garage locations on the map.
- **3 Map Visual Styles (`NOIR`, `NIGHT`, `DAY`)** — Crisp `Z10–Z16` tiles streamed directly from PMTiles v3 with zero pixelation.
- **Shareable Deep Links (`?pin=...`)** — Share any exact collectible, vehicle spawn, or garage code with a single URL.
- **60 FPS HTML5 Canvas Engine** — All 4,362 pins render on a single Retina `<canvas>` overlay with an LRU tile cache (`URL.revokeObjectURL`) and priority queue so mobile browsers stay smooth and memory-light.
- **Full Bilingual Support (`EN` / `RU`)** — Every group, category, district label, vehicle guide, and UI string switches instantly.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript 6, Vite 8 |
| Map Engine | Leaflet + custom pure-JS **PMTiles v3** 64-bit Hilbert reader (`src/components/gta6/pmtilesEngine.ts`) |
| Marker Rendering | Custom 60 FPS Retina **HTML5 Canvas** layer + WebP icon sprite atlas (`src/components/gta6/LeonidaCanvasLayer.ts`) |
| Data & Assets | Static JSON datasets (`map-data.json`, `vehicles-catalog.json`) + 312 compressed HD WebP studio vehicle photos |

---

## Run Locally

```bash
git clone https://github.com/uh616/gta6-interactive-map.git
cd gta6-interactive-map
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

---

## Playing GTA VI on PC?

Check out the companion **616 GTA VI 1-Click PC Modpack** on Boosty (custom speedometer, Spotify car radio integration with volume/playback fixes, indoor sprint/jump, VISE 1.0, relationship HUD, and bilingual 1-click installer with automatic backup):

👉 **[Get 616 PC Modpack on Boosty](https://boosty.to/6i6/posts/9d3fec58-47ee-40ea-a3a3-b4adda110a26)**

---

## Support the Project

The map and 274-vehicle database are **100% free forever**. If it helped you 100% Leonida, consider starring this repo ⭐ or supporting development:

- **Twitch (GTA VI live streams):** [twitch.tv/solnechniyre6enok](https://www.twitch.tv/solnechniyre6enok)
- **Telegram:** [t.me/solnechniyre6enok](https://t.me/solnechniyre6enok)
- **YouTube:** [youtube.com/@616minutes](https://www.youtube.com/@616minutes)
- **Boosty Donate:** [boosty.to/6i6/donate](https://boosty.to/6i6/donate)

---

## 🇷🇺 Русская версия

<p align="center">
  <a href="https://6i6.lol/gta6">
    <img src="docs/cover-ru.png" alt="LEONIDA // 616 — Бесплатная карта GTA VI на русском" width="100%" />
  </a>
</p>

**Бесплатная интерактивная карта штата Леонида и база транспорта GTA VI (PS5 / Xbox / ПК)** — без рекламы, без регистрации и без лимита MapGenie в 100 отметок.

👉 **Открыть карту онлайн:** [https://6i6.lol/gta6](https://6i6.lol/gta6)

### Что внутри
- **6 076 проверенных меток** (19 групп, 160 категорий): **1 304 заходибельных помещения и интерьера** (магазины/бары, дома/отели, офисы/склады/VCIA и скрытые комнаты — можно отмечать каждое посещённое здание!), **204 случайных события**, **83 пасхалки**, **86 сейфов с кодами**, **12 интерактивных пошаговых цепочек секретных квестов** с маршрутами на карте, **сравнение размеров с GTA V и GTA IV в масштабе 1:1**, все карточки, граффити AHOL, WAiNK, трюки (397) и **10 кодов от секретных гаражей**.
- **274 авто и мотоцикла в HD**: Топ-45 редчайших эксклюзивов, гиперкаров без трекера и байков с гайдами по получению + ещё 229 примечательных и редких авто, лодок и авиации.
- **Трекер прогресса без лимитов**: сохранение в браузере, экспорт/импорт сейва в **JSON**, кнопка «Скрыть отмеченные» и прямые ссылки на любую метку (`?pin=...`).
- **3 режима карты (`NOIR`, `NIGHT`, `DAY`)** на базе PMTiles v3 и рендера Canvas в 60 FPS — не тормозит даже с телефона рядом с консолью.
- **Готовый ПК-модпак в 1 клик (Boosty):** [забрать сборку 616](https://boosty.to/6i6/posts/9d3fec58-47ee-40ea-a3a3-b4adda110a26)
- **Стримы по GTA VI:** [twitch.tv/solnechniyre6enok](https://www.twitch.tv/solnechniyre6enok)
