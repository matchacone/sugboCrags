# Implementation Plan: SugboCrags (Android + iOS / Expo · All Philippine Crags)

## Overview

Build **SugboCrags**, a free, offline-first **Android & iOS mobile app** (React Native + Expo + TypeScript) serving as a digital climbing guidebook and personal logbook for **all Philippine climbing crags** (Luzon, Visayas, and Mindanao). Launches with **Cebu** as the complete flagship dataset (**Cantabaco**, **Poog**, **Mansorela**, and **Danao Crag** — **250 routes / 279 pitches across 23 sectors**), Cebu & nationwide indoor gyms (`gyms.json`, `philippines.json`), and an offline Philippines map (`ph-map.json`) engineered so every Philippine crag can graduate incrementally from a source-backed overview entry to a full crag dossier, sector/route manifest, and interactive SVG topo. Designed around the **Ape Bouldering black-poster + safety-orange** aesthetic combined with **basement.studio** (dot grid, instrument labels, hairlines), **Anduril** (spec strips), and Liquid Glass floating chrome per [docs/design-system.md](../docs/design-system.md) and [docs/design-plan.md](../docs/design-plan.md). **Docs-First** workflow is enforced via [CLAUDE.md](../CLAUDE.md) and [GEMINI.md](../GEMINI.md).

> **Status note, 2026-12-20 (`main` at `df3d6c5`).** The guidebook and personal log stay fully offline. Phase 6 adds a social layer and an optional hosted backend (Supabase), so "100% offline" now applies to the guidebook and logging, not to the optional account features. Task checkboxes below were reconciled against [tasks/todo.md](todo.md) on this date; a box stays open where `todo.md` still lists an unchecked device check. The app lists 35 crags (4 full Cebu guides plus 31 overview listings) and 37 gyms (3 Cebu plus 34 elsewhere). The social features are a prototype on bundled sample data; only Supabase sign-in and account deletion are live (SPEC §5.11). The 2026-12-20 check results were obtained with an uncommitted dependency bump in the working tree (see `todo.md`).

## Architecture Decisions

- **React Native + Expo + Expo Router (TypeScript):** Consumes `src/data/*.json` (crags, `gyms.json`, `philippines.json`, `community.json`) and `src/data/schema.ts` directly with zero translation; delivers the screen architecture in `docs/design-plan.md` (tabs are now `Feed · Explore · Routes · Profile`, Task 21) and keeps iOS portability intact.
- **Typed 3-Layer Theme Tokens (`src/theme/tokens.ts`) + `StyleSheet`:** Avoids Metro/NativeWind v4 toolchain friction and injects the exact `#0A0A0A` poster black + `#F26A1B` safety orange (`canopy-dark`) and `#E8E6DF` / `#A8440C` (`overcast-chalk`) tokens directly into Views, Android SystemBars, and `react-native-svg` paths.
- **Native 60fps Dot-Grid SVG Topos (`react-native-svg` + `gesture-handler` + `reanimated`):** Declarative vector geometry for all 12 CRCC guidebook sectors (Cantabaco 0–5, Poog 1–4 + Meteor, Mansorela R→L) on a subtle dot grid with smooth two-finger pinch-zoom, drag-pan, `20px` invisible touch hit-targets, haptic feedback, safety-orange active highlight, and synchronized `FlatList` route selection.
- **On-Device SQLite (`expo-sqlite`) + Zero-Permission Backup:** Stores all ticks, projects, beta notes, and preferences strictly on-device with an instant Undo toast on save; exports/imports JSON via Android's native Share Sheet (`expo-sharing`) and Storage Access Framework (`expo-document-picker`) with zero invasive permissions.
- **Google Play Store Compliance From Day 1:** `com.sugbocrags.app`, `edgeToEdgeEnabled: true`, Android adaptive + monochrome icon, `eas.json` (`development`, `preview` APK, `production` signed AAB), `.easignore` excluding the 27.8 MB reference PDF, plus Play Console privacy policy & Data Safety documentation (`0` data collected for a local-only build; the Cloud Social Accounts answers apply once live accounts are enabled).

## Dependency Graph

```text
Task 1: Expo + Expo Router + TypeScript + Jest + EAS Android Scaffold
  ├── Task 2: Data Index, Validator (Crags, Gyms, PH) & Optional theCrag Sync Script
  │     ├── Task 3: Pure Domain Engines (Grades, Filters, Seasonality) + Jest Tests
  │     └── Task 4: expo-sqlite Local Ticklist DB & Android JSON Backup + Jest Tests
  └── Task 5: Typed 3-Layer Poster Tokens, Offline Fonts, Grain & 4-Tab Shell
        └── Task 6: 5 Dark Jungle/Limestone WebP Poster Photos & PosterHeader Component
              └── Task 7: Offline SVG Cebu Island Map, Region Switcher (PH) & Crags Home Screen
                    ├── Task 8: Crag Dossier Screen & Clickable Grade Distribution Chart
                    ├── Task 9: Declarative SVG Topo Geometry (12 CRCC Sectors)
                    │     └── Task 10: Dot-Grid Pinch-Zoom SectorTopoCanvas & Sector Screen
                    ├── Task 11: Cross-Crag Route Explorer & Multi-Filter Screen
                    ├── Task 12: Route Sheet (~70%), Log Sheet + Undo Toast & Logbook Screen
                    └── Task 13: Offline Field Screen (Emergency, Anchors, Grades, Logistics, Local Gyms, CRCC)
                          └── Task 14: Adaptive Icons, Play Store Docs, EAS Config & Android Build Check
```

## Task List Summary

Detailed acceptance criteria, file lists, and verification steps live in [tasks/todo.md](todo.md).

### Phase 1: Foundation & Domain Logic
- [x] **Task 1:** Scaffold Expo + Expo Router + TypeScript + Jest + Android/EAS config
- [x] **Task 2:** Build typed dataset loader (`src/data/index.ts`), `validate-data.ts` (incl. `gyms.json` & `philippines.json`), and optional `sync-thecrag.ts`
- [x] **Task 3:** Implement pure domain engines (`grades.ts`, `filters.ts`, `seasonality.ts`) with Jest unit tests
- [x] **Task 4:** Implement `expo-sqlite` local ticklist DB, grade pyramid & JSON export/import backup with unit tests

### Checkpoint 1: Foundation Verified
- [ ] `npm run validate:data`, `npm run typecheck`, `npm run test`, and `npx expo-doctor` all pass *(2026-12-20: the first three pass on `main`; `expo-doctor` reports 19 of 20 checks, with five Expo packages one patch release behind — `expo`, `expo-blur`, `expo-router`, `react-native-worklets`, `jest-expo`)*

### Phase 2: Design System, Poster Visuals & Home/Crag Screens
- [x] **Task 5:** Build typed 3-layer Ape black-poster tokens (`canopy-dark` / `overcast-chalk`), bundled Inter (incl. `800`) + IBM Plex Mono fonts, edge-to-edge StatusBar, Undo Toast & 4-tab Expo Router shell
- [x] **Task 6:** Generate & optimize 5 dark jungle-foliage & limestone-texture WebP poster photos (`assets/images/*.webp`) & `PosterHeader` component
- [x] **Task 7:** Build offline `react-native-svg` 18-region Philippines Map (`ph-map.json`), region zoom + crag/gym pins (`PhilippinesMapCanvas`, `RegionPinPanel`), & Map/List Crags Home Screen (`CragsListView`)
- [x] **Task 8:** Build Crag Dossier Screen (poster header, spec strip, 12-tick season row, clickable grade chart, access/Danao advisory, sectors list, Directions CTA)

### Checkpoint 2: Visual Identity & Navigation Verified
- [ ] All tests pass; Home & Crag Dossier verified visually on Android in both `canopy-dark` and `overcast-chalk` *(tests pass as of 2026-12-20; the visual check is still open)*

### Phase 3: Interactive Dot-Grid SVG Topos, Sector Screen & Explorer
- [x] **Task 9:** Author declarative SVG topo geometry for all 12 CRCC guidebook sectors (Cantabaco 0–5, Poog 1–4 + Meteor, Mansorela R→L)
- [x] Sector guide with numbered routes, warnings, project and send status, route sheets, ascent logging and Undo
- [x] **Task 10:** Build native pinch-zoom dot-grid `SectorTopoCanvas` & synchronized Sector Screen (incl. rich Danao beta & rope-warning manifests)
- [x] **Task 11:** Build island-wide Route Explorer Screen (search & filter chips across all 250 routes)

### Checkpoint 3: Core Crag Experience Verified
- [ ] Component tests for SVG topo & filters pass; Cantabaco Area 5, Poog Area 1, Mansorela R→L, and Danao rope advisories verified

### Phase 4: Ticklist Flow, Offline Field Guide & Google Play Readiness
- [ ] **Task 12:** Build Route Sheet (~70% bottom sheet), Log Sheet + Undo Toast & Logbook Screen (mono totals, grade pyramid, native Export/Import) *(`todo.md` ticks its criteria; left open here because export and import on a real share sheet and file picker are still unchecked on a device)*
- ~~**Task 13:** Build Offline Field Screen (Emergency `tel:` dial first, Top Anchor SVG diagrams, AAJ Grade Converter, Logistics, Local Gyms `gyms.json`, CRCC copyable donations)~~ **Superseded, not completed as specified.** The Field tab was removed in `a676b51`; its content now lives in the Settings & Safety sheet.
- [ ] **Task 14:** Generate Android adaptive/monochrome icons & splash, write Play Store privacy policy & listing docs, verify local Android APK build (`JAVA_HOME=/opt/android-studio/jbr`) & EAS production AAB config *(icons, docs and the EAS preview build are done per `todo.md`; the support email and CRCC written permission are still open)*

### Checkpoint 4: Store Release Ready (Cebu Flagship + Nationwide Directory)
- [ ] `npm run validate:data && npm run typecheck && npm run lint && npm run test && npx expo-doctor` green *(2026-12-20: all but `expo-doctor` pass; see Checkpoint 1)*
- [ ] Local Android debug APK & TestFlight/iOS build run 100% offline in Airplane Mode

### Phase 5: Nationwide Philippine Crags Expansion (Post-Cebu Graduation)
- [ ] **Task 15:** *(data layer and map UI built; the on-device region-browsing check is open. Automated island-group search coverage added 2026-12-20, see `todo.md`)* Generalize `Crag` schema & `src/data/index.ts` region grouping (`Luzon · Visayas · Mindanao`) and interactive offline `PhilippinesMap` (`ph-map.json`) with regional crag pins
- [x] **Logbook v3 implementation** covers sessions, project mark editing, standalone climb backups, project status filters, annual and all-time project statistics and reversible guidebook matching (SPEC §5.8).
- [ ] **Logbook device verification** covers installed upgrades, Android forms and iPhone sessions as tracked in `tasks/todo.md`.
- [ ] **Task 23:** Info pages for all 31 overview crags, with 322 reference routes at 8 of them (SPEC §5.6.1). Built locally; merge and release wait on theCrag permission and data-owner sign-off
- [ ] **Task 24:** Nationwide Routes tab: guidebook and reference routes in one list by grade (SPEC §5.6.2). Same release gate as Task 23
- [ ] **Task 16:** Onboard next priority Philippine crag datasets (e.g., Wawa / Montalban, Atok / Benguet, El Nido, Bohol, Negros, Mindanao) from verified public/author-approved sources into `src/data/crags/<crag-id>.json`, updating `validate-data.ts` and regional poster imagery per Docs-First rules

### Phase 6: Social Logbook MVP (Frontend-First) & Backend Readiness
- [x] **Task 17:** Docs-First scope update, advance backend schema (`docs/social-schema.md`), and frontend MVP spec (`docs/social-frontend-spec.md`)
- [x] **Task 18:** Local SQLite v4 indoor gym sessions (`gym_sessions`), outdoor duration/visibility fields, and `SocialRepository` mock-data adapter (`src/data/mock-social.ts`) + unit tests
- [x] **Task 19:** Separate logging UI — Log Type Chooser, Indoor Gym Session form, and Outdoor form duration/visibility/photos additions + component tests
- [x] **Task 20:** Social Frontend MVP screens — Social Feed, Activity Detail & Comments, Personal Profile (evolving Logbook), Climber Profile, and Find Climbers + component tests in both themes & offline states *(runs on bundled sample data; nothing is shared between users)*
- [x] **Task 21:** Bottom Tab Bar Rework (`Feed · Explore · Routes · Profile`, `Feed` as `app/(tabs)/index.tsx` landing tab, `Explore` at `app/(tabs)/explore.tsx`, `anchor: 'index'`, `backBehavior="initialRoute"`, `tabBarSpace()` preserved; verified on 3 GB Android emulator)
- [ ] **Task 22:** Live Backend & Store Compliance — `sugbocrags` (`vtisgzgggplfofmrbqhp`, `ap-southeast-1`) live with RLS, storage, `delete-account` Edge Function, client, outbox flusher, Account sheet & store docs; pending live device auth test, support email & public Privacy Policy URL. Sign-in and account deletion are live; the sync outbox does not yet enqueue or read social records, and photos are bundled samples (SPEC §5.11)

## Parallelization & Team Split (2 Contributors)

After **Task 1** is merged to `main` (so both contributors share the exact same `package.json`, lockfile, and Expo config), work splits into two low-conflict parallel tracks:

- **You — Track B (Design, Visuals, Maps & Interactive Topos):**
  - **Tasks 5, 6, 7, 8, 9, 10** — `src/theme/`, `assets/images/`, `src/components/ui/`, `src/components/map/`, `src/components/philippines/`, `src/components/topo/`, `src/data/topos/`, `GradeDistributionChart.tsx`, `RouteRow.tsx`, `app/(tabs)/_layout.tsx`, `app/(tabs)/index.tsx`, `app/crag/**`.
- **Chrislyr — Track A (Data, Domain Logic, SQLite Logbook & Field Guide):**
  - **Tasks 2, 3, 4, 11, 12, 13** — `src/data/index.ts`, `scripts/`, `src/lib/`, `src/hooks/`, `src/components/ticks/`, `src/components/field/`, `RouteFilterBar.tsx`, `app/(tabs)/routes.tsx`, `app/(tabs)/logbook.tsx`, and (until its removal) `app/(tabs)/field.tsx`.
- **Shared Sync Points on `main`:**
  1. **Sync 0:** Merge **Task 1** (Scaffold) to `main` before branching.
  2. **Sync 1:** Merge **Tasks 2–4** (Chrislyr) & **Tasks 5–6** (You) to `main` so Track B has real data/hooks and Track A has real theme tokens/UI primitives.
  3. **Sync 2:** Merge **Tasks 7–10** (You) & **Tasks 11–13** (Chrislyr) to `main` and wire cross-screen links (`RouteSheet` from Sector/Routes, `GradeDistributionChart` → filtered Routes).
  4. **Sync 3 (Task 14):** Together — adaptive/splash icons (You) + Play Store docs & local Android APK/AAB build verification (Chrislyr).

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Dense SVG topos (Cantabaco Area 5: 30 lines, Mansorela: 20 lines) cramped on phone screens | High | Use `react-native-gesture-handler` + `reanimated` smooth `1x–3x` pinch-zoom/pan on dot grid, `20px` transparent touch hit-targets, haptic feedback, and fullscreen expand modal |
| Android SDK / JDK path not globally exported on dev machine (`ANDROID_HOME` unset, JBR at `/opt/android-studio/jbr`) | Medium | Document exact env vars (`ANDROID_HOME=$HOME/Android/Sdk JAVA_HOME=/opt/android-studio/jbr`) in build scripts & README; validate via Gradle/adb |
| 27.8 MB PDF accidentally bundled into APK/AAB | High | Exclude `CRCC_Cebu_Miniguidebook_2026.pdf` in `.easignore` and `metro.config.js` blocklist; verify final APK/AAB asset size |
| Play Store Data Safety or Android 15 edge-to-edge rejection | High | Enable `edgeToEdgeEnabled: true`, request zero invasive permissions, ship clear `docs/privacy-policy.md` ("0 data collected") |
| Danao 70m/80m rope warnings overlooked on small screens | High | Surface clay-red `ROPE` badge directly on route rows and full safety callout banner on Route Sheet |
