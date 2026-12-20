# Statement of Intent — SugboCrags

**Date:** 2026-12-17  
**Status:** Confirmed (Updated for All-Philippines Guidebook + Social Logbook MVP, Docs-First)  

## Intent Summary

- **Outcome:** **SugboCrags** — an offline-first **Android & iOS mobile app** (React Native + Expo) serving as an all-in-one climbing guidebook for **all Philippine climbing crags and indoor gyms** (Luzon, Visayas, and Mindanao) paired with a **Strava-style social logbook**, where climbers log **outdoor sends/sessions** and **indoor gym sessions** separately, follow other climbers, browse a social **Feed** (with optional photos & comments), and view their own **Profile** page of past logs and stats. Launches with **Cebu** as the complete flagship dataset (**Cantabaco, Poog, Mansorela, and Danao Crag — 250 routes / 279 pitches**) alongside a source-backed **nationwide Philippines crags, gyms, and guidebooks directory** (`philippines.json`, `ph-map.json`) that expands incrementally.
- **Users:** Local Filipino climbers and visiting climbers across the Philippines planning trips or checking beta directly at the crag where cellular signal is spotty or absent.
- **Why Now:** Philippine climbing beta is fragmented across static PDFs (like the 27.8 MB CRCC 2026 mini-guidebook for Cebu), community Google Sheets (like Danao), local club pages, out-of-print print guides, and online databases that require signal and lack local Philippine transit, access advisories, and emergency quick-access. Climbers need one unified, native, offline-first pocket field companion for the entire country.
- **Data Strategy (Nationwide, Source-Backed, Incremental):**
  - **Cebu Flagship (Full v1 Route + Topo Coverage):**
    - `CRCC_Cebu_Miniguidebook_2026.pdf` (Sep 2026) is the **primary source of truth** for **Cantabaco, Poog, and Mansorela** (148 route lines / 176 pitches, quickdraw counts, French grades, sector ordering, logistics, emergency/medical contacts, top-anchor safety, crag ethics, and CRCC attribution/donations).
    - Official **Danao Routes Google Sheet** (`1bORZEXYr2gu10n5PO2fWr0J0ofkeTBya-VGCzgLmE4I`) + `danaoclimbing.org` is the **primary source** for **Danao Crag** (102 routes / 103 pitches across 11 sectors with star ratings, lengths, 70m/80m rope warnings, descriptions, equippers, and first ascents).
  - **All Other Philippine Crags (`src/data/philippines.json` → `src/data/crags/<crag-id>.json`):**
    - Every known Philippine climbing area (23+ crags across Rizal/Montalban, Benguet/Atok, Palawan/El Nido, Bohol, Negros, Iloilo, Davao/Mindanao, etc.), 26+ gyms, and 5+ guidebooks is tracked with public sources and confidence tags (`high` / `medium` / `low`).
    - As verified public datasets, community spreadsheets, or author-approved guidebooks are sourced for a region, each crag graduates cleanly from overview metadata (`philippines.json`) into a full offline `Crag` JSON under `src/data/crags/` with sectors, routes, logistics, and SVG topos — zero schema rewrite required.
  - **Local Indoor Gyms (`src/data/gyms.json` + nationwide gyms in `philippines.json`):** Source-backed gym directories with status badges (`open` / `coming-soon` / `unverified`). No stale hours or prices — link out to official pages.
  - Retains an **optional official theCrag API build-time sync script** for non-destructive future metadata enrichment — all compiled into static typed JSON bundled directly into the app binary for 100% offline use from first launch.
- **Development Workflow (Docs-First):**
  - All scope, architecture, design, data-schema, and screen changes follow a strict **Docs-First** workflow (enforced in `CLAUDE.md` and `GEMINI.md`): update the relevant spec/design/task docs before implementing code, and keep docs synchronized with every shipped change.
- **Core v1 Capabilities (8 Mobile Screens per `docs/design-plan.md`):**
  - Hierarchical **Crags → Crag → Sector → Route Sheet → Log Sheet** flow with segmented Map/List home, Region Switcher (`philippines.json`), instant cross-crag search & multi-filters, and clickable **grade distribution charts**.
  - Custom **interactive SVG sector topos** on a technical dot grid with native pinch-to-zoom, pan, and route-line tapping + **offline SVG Cebu island and crag approach maps** with native Google Maps (`geo:`) links.
  - **Local-only personal ticklist & ascent log** (`Onsight`, `Flash`, `Redpoint`, `Pinkpoint`, `Toprope`, `Project`) stored in on-device **SQLite (`expo-sqlite`)** with dates, stars, perceived grade, beta notes, Undo toast, sector progress, grade pyramid analytics, and native Android Share/Picker JSON export & import backup.
  - **Nationwide logbook (in progress):** one on-device record of sessions, visits, climbs and attempts at any Philippine crag, including routes not yet in the guidebook. Route ticks are derived from it, and history survives guidebook updates (SPEC §5.8; matching to guidebook routes planned). Route coverage is incomplete and will keep growing.
  - **Social Feed & Follows:** Strava-style chronological feed of followed climbers' outdoor sends/sessions and indoor gym sessions, with kudos, comments, optional photos, and per-log visibility (`Public` / `Followers` / `Private`).
  - **Separate Indoor Gym vs. Outdoor Logging:** Indoor gym sessions record gym, date, duration, focus (`Training` / `Hard climbing` / `Projecting`), notes, and optional photos; outdoor sessions & sends record crag, date, time/duration, routes & grades sent, style/tries, notes, and optional photos.
  - **Personal Profile Page:** Climber profile with stats, past outdoor + indoor logs, derived Route Ticks & Grade Pyramid, followers/following, and offline JSON backup.
  - **Target Navigation:** 4 bottom tabs ordered `Feed · Explore · Routes · Profile` (Feed first; bottom tab bar rework scheduled as a dedicated step).
  - **Crag-day Field utilities:** Global grade system switcher (`FR` / `YDS` / `UIAA` / `AUS`) + AAJ converter, offline **Emergency & Safety quick-sheet** (one-tap native `tel:` dialer links, top-anchor setup SVG diagrams, crag ethics, bad-bolt report), **Trip Logistics & Notable Places**, **Local Gyms** directory, and **CRCC community credit & copyable donations**.
- **Aesthetic Direction:** Match the **Ape Bouldering Gym Instagram** (`instagram.com/ape_bouldering`) black-poster feel blended with **basement.studio** (instrument labels, mono metadata, hairlines, dot grid) and **Anduril** (spec strips): near-black `#0A0A0A` canvas, heavy white uppercase headlines with **one safety-orange (`#F26A1B`) key word/action per view**, tiny uppercase captions, thin white `1.5px` line icons, 5 dark desaturated jungle-foliage & limestone-texture WebP poster backgrounds — plus an optional off-white *"overcast chalk"* (`#E8E6DF`) light mode for midday sun. Match the feel, never Ape's name, logo, or photos.
- **Tech Stack & Distribution:** **React Native + Expo (TypeScript)** with Expo Router, typed 3-layer theme tokens (`src/theme/tokens.ts`), `react-native-svg` + `react-native-gesture-handler` + `react-native-reanimated`, `expo-sqlite`, bundled `@expo-google-fonts/inter` + `ibm-plex-mono`, targeting **Android / Google Play Store** (signed `.aab` via EAS Build, Play Console metadata & zero-data-collection privacy policy ready, iOS-compatible codebase).
- **Success Criteria:**
  - Runs 100% offline in Airplane Mode from cold launch with zero network calls or missing assets (all 250 Cebu routes, 12 interactive SVG topos, Cebu map, local gyms, Philippines overview, 5 dark poster photos, grade converter, safety sheet, and SQLite ticklist).
  - Every route, pitch, quickdraw count, grade, contact, rope warning, gym, and nationwide entry passes automated validation.
  - Builds cleanly as both a testable Android APK and a Play-Store-ready signed Android App Bundle (`.aab`) with minimal permissions and clean Google Play Data Safety compliance.
- **Binding Constraints:**
  - **Offline-first guidebook & personal logging:** Guidebook data, SVG topos, and personal outdoor/indoor logging must work 100% offline in Airplane Mode at the crag; social feed, follows, comments, and cloud sync require connectivity.
  - **Frontend-first MVP:** Reuse existing [design-system.md](../design-system.md) colors and tokens (`canopy-dark` / `overcast-chalk`) without a visual redesign, and draft the advance backend schema in [social-schema.md](../social-schema.md) ahead of live backend wiring.
  - **Store & UGC compliance gate:** Before shipping live user accounts, sync, or photo uploads, update [privacy-policy.md](../privacy-policy.md), Google Play Data Safety, App Store Privacy Labels, in-app account deletion, and UGC report/block moderation flows.
  - Zero invasive permissions (no GPS/location, contacts, or `CALL_PHONE` permissions required; photo picker evaluated only when live photo uploads land).
  - Respectful of CRCC / Lilay Marquez copyright (custom vector topos + explicit attribution & donation links), Danao Climbing access advisories, and theCrag Terms of Service.
- **Out of Scope (Current Frontend-First MVP):**
  - Wiring up live backend auth, database sync, or cloud photo storage (schema documented in advance in [social-schema.md](../social-schema.md); frontend MVP runs on local SQLite + mock social fixtures).
  - Full visual redesign or switching the bottom tab bar until ready (`Feed · Explore · Routes · Profile` is the target layout).
  - Direct messages (DMs), clubs/groups, leaderboards, or community wiki route editing.
  - Monetization, ads, or paywalled content.
  - Heavy downloadable offline satellite/raster map tile packs.
