# Statement of Intent — SugboCrags

**Date:** 2026-12-09  
**Status:** Confirmed  

## Intent Summary

- **Outcome:** **SugboCrags** — a free, non-commercial, offline-first Progressive Web App (PWA) climbing guidebook and personal logbook covering **all climbing crags in Cebu** (Cantabaco, Poog, Mansorela, Danao, and all other documented Cebu crags).
- **Users:** Local Cebu climbers and visiting climbers planning trips or checking beta at the crag where cellular signal is spotty or absent.
- **Why Now:** Cebu's climbing info is split between the 2026 CRCC mini-guidebook PDF (27.8 MB, static, Cantabaco/Poog/Mansorela only), Danao's standalone site (`danaoclimbing.org`), and theCrag (which requires signal and lacks local Cebu logistics/emergency quick-access). Climbers need one unified, lightweight, offline-first field companion.
- **Data Strategy:**
  - `CRCC_Cebu_Miniguidebook_2026.pdf` (Sep 2026) is the **primary source of truth** for **Cantabaco, Poog, and Mansorela** (148 route lines / 176 pitches, quickdraw counts, French grades, sector ordering, logistics, emergency/medical contacts, top-anchor safety, crag ethics, and CRCC attribution/donations).
  - Official **Danao Routes Google Sheet** (`1bORZEXYr2gu10n5PO2fWr0J0ofkeTBya-VGCzgLmE4I`) + `danaoclimbing.org` is the **primary source** for **Danao Crag** (102 routes across 11 sectors with star ratings, lengths, 70m/80m rope warnings, descriptions, equippers, and first ascents).
  - Retains an **optional official theCrag API build-time sync script** for non-destructive future metadata enrichment — all compiled into static typed JSON bundled with the app for 100% offline use.
- **Core v1 Capabilities:**
  - Hierarchical **Crag → Sector → Route** explorer with instant cross-crag search, multi-filters (grade, style, quickdraw count, multi-pitch, beginner-friendly, season/aspect, tick status), and clickable **grade distribution charts**.
  - Custom **interactive SVG sector topos** (tap/hover route lines, pitches, extensions, and anchors) + **offline SVG Cebu island and crag approach maps** with one-tap Google Maps / GPS pin links.
  - **Local-only personal ticklist & ascent log** (`Onsight`, `Flash`, `Redpoint`, `Toprope`, `Project`) with dates, personal stars, private beta notes, sector progress bars, grade pyramid analytics, and JSON export/import backup.
  - **Crag-day utilities:** Global grade system switcher (`FR` / `YDS` / `UIAA` / `AUS`) + interactive AAJ conversion table, offline **Emergency & Safety quick-sheet** (one-tap `tel:` dial links, top-anchor setup diagrams, crag ethics, bad-bolt report link), **Trip Logistics** (transport, parking, notable places, Danao access coordination), and **CRCC community credit & donation info**.
- **Aesthetic Direction:** Minimalist technical outdoor editorial inspired by **Arc'teryx, Salomon, ROA, and norda** — matte basalt black and deep wet tropical forest-green tones, heavily underexposed overcast 35mm fine-grain photography mood, quiet architectural hairline grids, tabular monospace spec typography, matte shadows with zero neon or harsh highlights — paired with an optional quiet *"overcast chalk"* light-mode toggle for midday tropical sunlight readability.
- **Tech Stack:** **Vite + React + TypeScript + Tailwind CSS + `vite-plugin-pwa` (Workbox)**, on-device storage (`IndexedDB` / `localStorage`) for personal ticks, bundled typed JSON in `src/data/`, 5 overcast 35mm editorial WebP images cached offline, deployed on **Vercel**.
- **Success Criteria:**
  - Installs cleanly as a PWA and functions 100% offline in airplane mode after first load (all crags, routes, SVG topos, SVG maps, filters, grade converter, safety sheet, and ticklist).
  - Every route, pitch, quickdraw count, grade, contact, and logistics entry from `CRCC_Cebu_Miniguidebook_2026.pdf` is accurately represented and cross-checked.
  - Visually cohesive with the matte black / deep wet tropical foliage technical editorial aesthetic on both mobile (crag-day primary) and desktop (trip-planning).
- **Binding Constraints:**
  - Zero server/database hosting cost or ongoing moderation overhead.
  - Lightweight offline cache budget (redrawn vector SVG topos instead of heavy ripped PDF pages).
  - Respectful of CRCC / Lilay Marquez copyright (custom vector topos + explicit attribution & donation links) and theCrag Terms of Service (official API / curated public data, never bypassing anti-bot protections).
- **Out of Scope (v1):**
  - User accounts, login, or cloud-synced ticklists.
  - Public tick feeds, route comments, user ratings consensus, or community wiki editing.
  - Automated scraping workarounds that bypass anti-bot/Cloudflare protections.
  - Monetization, ads, or paywalled content.
  - Heavy downloadable offline satellite/raster map tile packs.
