# Statement of Intent — SugboCrags

**Date:** 2026-12-09  
**Status:** Confirmed (Updated for Android Mobile Pivot)  

## Intent Summary

- **Outcome:** **SugboCrags** — a free, non-commercial, offline-first **Android mobile app** (React Native + Expo, iOS-ready architecture) serving as a digital climbing guidebook and personal logbook covering Cebu's 4 major limestone crags (Cantabaco, Poog, Mansorela, and Danao Crag — 250 routes / 279 pitches), Cebu's local indoor gyms (`gyms.json`), and a nationwide Philippines overview directory (`philippines.json`).
- **Users:** Local Cebu climbers and visiting climbers planning trips or checking beta directly at the crag where cellular signal is spotty or absent.
- **Why Now:** Cebu's climbing info is split between the 2026 CRCC mini-guidebook PDF (27.8 MB, static, Cantabaco/Poog/Mansorela only), Danao's Google Sheet & `danaoclimbing.org`, and theCrag (which requires signal and lacks local Cebu logistics/emergency quick-access). Climbers need one unified, native, offline-first pocket field companion.
- **Data Strategy:**
  - `CRCC_Cebu_Miniguidebook_2026.pdf` (Sep 2026) is the **primary source of truth** for **Cantabaco, Poog, and Mansorela** (148 route lines / 176 pitches, quickdraw counts, French grades, sector ordering, logistics, emergency/medical contacts, top-anchor safety, crag ethics, and CRCC attribution/donations).
  - Official **Danao Routes Google Sheet** (`1bORZEXYr2gu10n5PO2fWr0J0ofkeTBya-VGCzgLmE4I`) + `danaoclimbing.org` is the **primary source** for **Danao Crag** (102 routes / 103 pitches across 11 sectors with star ratings, lengths, 70m/80m rope warnings, descriptions, equippers, and first ascents).
  - **Local Indoor Gyms (`src/data/gyms.json`)** (Rock On Boulder Gym, Ape Bouldering Gym *coming soon*, Habagat Sports Climbing Gym at Metrosports) and **Nationwide Philippines Overview (`src/data/philippines.json`)** (23 crags, 26 gyms, 5 guidebooks outside Cebu, overview-only with public sources & confidence tags).
  - Retains an **optional official theCrag API build-time sync script** for non-destructive future metadata enrichment — all compiled into static typed JSON bundled directly into the app binary for 100% offline use from first launch.
- **Core v1 Capabilities (8 Mobile Screens per `docs/design-plan.md`):**
  - Hierarchical **Crags → Crag → Sector → Route Sheet → Log Sheet** flow with segmented Map/List home, Region Switcher (`philippines.json`), instant cross-crag search & multi-filters, and clickable **grade distribution charts**.
  - Custom **interactive SVG sector topos** on a technical dot grid with native pinch-to-zoom, pan, and route-line tapping + **offline SVG Cebu island and crag approach maps** with native Google Maps (`geo:`) links.
  - **Local-only personal ticklist & ascent log** (`Onsight`, `Flash`, `Redpoint`, `Pinkpoint`, `Toprope`, `Project`) stored in on-device **SQLite (`expo-sqlite`)** with dates, stars, perceived grade, beta notes, Undo toast, sector progress, grade pyramid analytics, and native Android Share/Picker JSON export & import backup.
  - **Crag-day Field utilities:** Global grade system switcher (`FR` / `YDS` / `UIAA` / `AUS`) + AAJ converter, offline **Emergency & Safety quick-sheet** (one-tap native `tel:` dialer links, top-anchor setup SVG diagrams, crag ethics, bad-bolt report), **Trip Logistics & Notable Places**, **Local Gyms** directory, and **CRCC community credit & copyable donations**.
- **Aesthetic Direction:** Match the **Ape Bouldering Gym Instagram** (`instagram.com/ape_bouldering`) black-poster feel blended with **basement.studio** (instrument labels, mono metadata, hairlines, dot grid) and **Anduril** (spec strips): near-black `#0A0A0A` canvas, heavy white uppercase headlines with **one safety-orange (`#F26A1B`) key word/action per view**, tiny uppercase captions, thin white `1.5px` line icons, 5 dark desaturated jungle-foliage & limestone-texture WebP poster backgrounds — plus an optional off-white *"overcast chalk"* (`#E8E6DF`) light mode for midday sun. Match the feel, never Ape's name, logo, or photos.
- **Tech Stack & Distribution:** **React Native + Expo (TypeScript)** with Expo Router, typed 3-layer theme tokens (`src/theme/tokens.ts`), `react-native-svg` + `react-native-gesture-handler` + `react-native-reanimated`, `expo-sqlite`, bundled `@expo-google-fonts/inter` + `ibm-plex-mono`, targeting **Android / Google Play Store** (signed `.aab` via EAS Build, Play Console metadata & zero-data-collection privacy policy ready, iOS-compatible codebase).
- **Success Criteria:**
  - Runs 100% offline in Airplane Mode from cold launch with zero network calls or missing assets (all 250 Cebu routes, 12 interactive SVG topos, Cebu map, local gyms, Philippines overview, 5 dark poster photos, grade converter, safety sheet, and SQLite ticklist).
  - Every route, pitch, quickdraw count, grade, contact, rope warning, gym, and nationwide entry passes automated validation.
  - Builds cleanly as both a testable Android APK and a Play-Store-ready signed Android App Bundle (`.aab`) with minimal permissions and clean Google Play Data Safety compliance.
- **Binding Constraints:**
  - Zero server/database hosting cost or ongoing moderation overhead.
  - Zero invasive Android permissions (no location/camera/call-phone permissions required; zero user data collection).
  - Respectful of CRCC / Lilay Marquez copyright (custom vector topos + explicit attribution & donation links), Danao Climbing access advisories, and theCrag Terms of Service.
- **Out of Scope (v1):**
  - iOS App Store build/submission (codebase stays iOS-ready, Android ships first).
  - User accounts, login, or cloud-synced ticklists.
  - Public tick feeds, route comments, user ratings consensus, or community wiki editing.
  - Monetization, ads, analytics SDKs, or paywalled content.
  - Heavy downloadable offline satellite/raster map tile packs.
