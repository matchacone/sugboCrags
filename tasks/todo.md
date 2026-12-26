# SugboCrags (Android / Expo) — Implementation Task List

Tracked against [tasks/plan.md](plan.md), [SPEC.md](../SPEC.md) (v3.0), and [docs/design-plan.md](../docs/design-plan.md).

> **Reconciliation note, 2026-12-20 (against `main` at `df3d6c5`).** Several older tasks below describe screens that have since changed. They are kept as the record of what was built, and each is annotated where it no longer matches the app:
> - The tab bar is now **Feed · Explore · Routes · Profile** (Task 21). The **Field** tab and `app/(tabs)/field.tsx` were removed in `a676b51`; its Emergency, Top Anchors, grade converter and Credits & Support sections now sit in the Settings & Safety sheet (`app/settings.tsx`).
> - The app runs **database version 4** and writes **Backup V4** (reads versions 1–4). Tasks 4 and Logbook v3 describe earlier versions.
> - The app lists **35 crags** (the 4 full Cebu crags plus 31 overview listings in `philippines.json`) and **37 gyms** (3 in `gyms.json` plus 34 in `philippines.json`), plus 5 guidebooks. `npm run validate:data` prints 31 crags, 34 gyms and 5 guidebooks for `philippines.json`, and "directory 35 crags".
> - **Social features are not live** (Tasks 17–22, 25). The sample content was removed: the Feed and Profile show only the user's own logs. Live Supabase sign-in and account deletion exist, but nothing enqueues or reads social records. See SPEC §5.11. Ticked boxes in Tasks 18–22 describe screens and infrastructure that were built, not working social features.
> - Boxes labelled "Checked on a device…" or similar track device evidence, and all of them are still open. Many older ticked criteria describe device behavior (haptics, the Android share sheet, `tel:` dialing, rendering). They were ticked on automated tests and have not been confirmed on a device.
> - The 2026-12-20 test, typecheck and `validate:data` ticks below passed on `df3d6c5` with an uncommitted dependency bump in the working tree (`npx expo install --fix`: five Expo patch updates in `package.json` and `package-lock.json`). The same suites (58 suites, 785 tests) also passed on `2b880e0` before that bump.

## Ownership Split
- **Shared Prerequisite:** Task 1 (Scaffold — merge to `main` first)
- **You (Track B — Design, Visuals, Maps & Topos):** Tasks 5, 6, 7, 8, 9, 10
- **Chrislyr (Track A — Data, Logic, SQLite Logbook & Field):** Tasks 2, 3, 4, 11, 12, 13
- **Shared Finish:** Task 14 (Adaptive icons + Play Store docs & Android build check)

---

## Phase 1: Foundation & Domain Logic

### Task 1: Scaffold Expo + Expo Router + TypeScript + Jest + Android/EAS Config `[Owner: Shared — Do First]`
**Description:** Initialize the React Native + Expo TypeScript project with Expo Router, `react-native-svg`, `react-native-gesture-handler`, `react-native-reanimated`, `react-native-safe-area-context`, `expo-sqlite`, `expo-image`, `expo-font`, `@expo-google-fonts/inter`, `@expo-google-fonts/ibm-plex-mono`, `expo-file-system`, `expo-sharing`, `expo-document-picker`, `expo-clipboard`, `expo-haptics`, `lucide-react-native`, Jest (`jest-expo`), and ESLint. Configure `app.json` (`com.sugbocrags.app`, `edgeToEdgeEnabled: true`), `eas.json` (`development`, `preview` APK, `production` signed AAB), `.easignore`, and `metro.config.js` (excluding the 27.8 MB reference PDF).

**Acceptance criteria:**
- [x] `npm run typecheck`, `npm run lint`, `npm run test`, and `npx expo-doctor` pass cleanly
- [x] `app.json` declares `android.package: "com.sugbocrags.app"`, edge-to-edge (default in Expo SDK 58), and zero unnecessary Android permissions
- [x] `.easignore` and `metro.config.js` exclude `CRCC_Cebu_Miniguidebook_2026.pdf` from Metro and EAS bundles

**Verification:**
- [x] Commands pass: `npm run typecheck && npx expo-doctor`

**Dependencies:** None

**Files likely touched:**
- `package.json`, `tsconfig.json`, `app.json`, `eas.json`, `.easignore`, `metro.config.js`

**Estimated scope:** Medium (5–6 config files)

---

### Task 2: Build Dataset Index, Schema Validator & Optional theCrag Sync Script `[Owner: Chrislyr · Track A]`
**Description:** Create `src/data/index.ts` exporting typed Cebu crags, flattened route/sector lookup maps, `GYMS` (`gyms.json`), `PHILIPPINES` (`philippines.json`), `COMMUNITY`, `GRADE_CHART`, and `CEBU_MAP`. Write `scripts/validate-data.ts` (`npm run validate:data`) verifying all 4 crags (250 routes / 279 pitches), local gyms, nationwide directory entries (required public `sources` on every entry), and grade indices. Write `scripts/sync-thecrag.ts` (official API non-destructive enrichment contract using `THECRAG_API_KEY`).

**Acceptance criteria:**
- [x] `npm run validate:data` validates all 4 Cebu crags, 23 sectors, 250 routes, 279 pitches, `gyms.json` (3 gyms), `philippines.json` (31 crags / 34 gyms / 5 guidebooks), grade indices, and map/community references with 0 errors
- [x] `src/data/index.ts` exports `CRAGS`, `ALL_ROUTES`, `GYMS`, `PHILIPPINES`, `COMMUNITY`, `GRADE_CHART`, `CEBU_MAP`, and lookup helpers
- [x] `scripts/sync-thecrag.ts` exits cleanly with setup guidance if `THECRAG_API_KEY` is unset and protects `crcc-2026` & `danao-routes-sheet` core fields

**Verification:**
- [x] Validation passes: `npm run validate:data`
- [x] Tests pass: `npx jest tests/unit/data.test.ts`

**Dependencies:** Task 1

**Files likely touched:**
- `src/data/index.ts`, `scripts/validate-data.ts`, `scripts/sync-thecrag.ts`, `tests/unit/data.test.ts`

**Estimated scope:** Medium (4 files)

---

### Task 3: Implement Pure Domain Engines (Grades, Filters, Seasonality) `[Owner: Chrislyr · Track A]`
**Description:** Implement pure, framework-agnostic TypeScript engines in `src/lib/` for grade conversion (`FR`/`YDS`/`UIAA`/`AUS` + all 19 Cebu/Danao special grades), instant cross-crag route filtering & sorting, and 10°N tropical seasonality/shade readiness helpers.

**Acceptance criteria:**
- [x] `formatGrade()` accurately converts all 31 AAJ rows plus all 19 Cebu/Danao slash/uncertain/open grades (`6b/+`, `7a+/b`, `7c+/8a`, `8?`, `Open`)
- [x] `filterRoutes()` filters all 250 routes by search query (name, sector, crag, beta description, FA), crag, grade band/range, max draws, discipline/multi-pitch, beginner-friendly, min stars, open projects, rope advisory, and tick status
- [x] `getSeasonStatus()` accurately scores prime shade windows for Cantabaco/Mansorela (Mar–Sep), Poog (Oct–Feb), and Danao (Nov–Mar)

**Verification:**
- [x] Tests pass: `npx jest tests/unit/grades.test.ts tests/unit/filters.test.ts tests/unit/seasonality.test.ts`

**Dependencies:** Task 2

**Files likely touched:**
- `src/lib/grades.ts`, `src/lib/filters.ts`, `src/lib/seasonality.ts`, `tests/unit/grades.test.ts`, `tests/unit/filters.test.ts`

**Estimated scope:** Medium (5 files)

---

### Task 4: Implement `expo-sqlite` Local Ticklist DB & Android JSON Backup Engine `[Owner: Chrislyr · Track A]`
**Description:** Build `src/lib/tick-db.ts` backed by `expo-sqlite` (`sugbocrags.db`) with schema migration (`PRAGMA user_version`), tick CRUD (supporting multi-pitch per-pitch ticks and instant Undo delete), sector/crag completion stats, grade pyramid aggregation, and duplicate-safe JSON export/import helpers (`expo-file-system`, `expo-sharing`, `expo-document-picker`).

**Acceptance criteria:**
- [x] Supports `addTick`, `updateTick`, `deleteTick`, `getAllTicks`, `getTicksByRoute` across `onsight | flash | redpoint | pinkpoint | toprope | project`
- [x] `computeGradePyramid()` and `computeSectorProgress()` accurately separate sent ascents from project attempts
- [x] JSON export/import validates `schemaVersion === 1` and merges without duplicating existing tick IDs

**Verification:**
- [x] Tests pass: `npx jest tests/unit/tick-db.test.ts`

**Dependencies:** Task 2, Task 3

**Files likely touched:**
- `src/lib/tick-db.ts`, `src/hooks/useTicks.ts`, `tests/unit/tick-db.test.ts`

**Estimated scope:** Small (3 files)

---

## Checkpoint 1: Foundation Verified
- [x] `npm run validate:data` passes (4 Cebu crags / 250 routes / 279 pitches + `gyms.json` + `philippines.json`, 0 errors)
- [x] `npm run typecheck && npm run test` all green

---

## Phase 2: Design System, Poster Visuals & Home/Crag Screens

### Task 5: Build Typed 3-Layer Black-Poster Tokens, Offline Fonts & 4-Tab Shell `[Owner: You · Track B]`
**Description:** Implement `src/theme/tokens.ts` (`canopy-dark` neutral `#0A0A0A` black-poster + `#F26A1B` safety orange default, plus `overcast-chalk` `#E8E6DF` / `#A8440C` midday-sun light theme per `docs/design-system.md`), `ThemeProvider.tsx` (theme + global grade system persisted in SQLite + edge-to-edge Android `StatusBar`), bundled offline `Inter` (incl. `800ExtraBold`) & `IBM Plex Mono` fonts, shared UI primitives (`InstrumentButton`, `OfflinePill`, `UndoToast`), and the 4-tab matte bottom bar (`Crags · Routes · Logbook · Field` when built; replaced by `Feed · Explore · Routes · Profile` in Task 21).

**Acceptance criteria:**
- [x] Theme flips cleanly between `canopy-dark` and `overcast-chalk` including Android status/navigation bar icon contrast
- [x] Global grade switcher (`FR`/`YDS`/`UIAA`/`AUS`) updates immediately across all screens
- [x] Bundled offline fonts load cleanly before splash screen hides with zero network dependency

**Verification:**
- [x] Commands pass: `npm run typecheck && npm run test`

**Dependencies:** Task 1, Task 4

**Files likely touched:**
- `src/theme/tokens.ts`, `src/theme/ThemeProvider.tsx`, `src/components/ui/Primitives.tsx`, `app/_layout.tsx`, `app/(tabs)/_layout.tsx`

**Estimated scope:** Medium (5 files)

---

### Task 6: Generate & Optimize 5 Dark Jungle/Limestone WebP Poster Photos & `PosterHeader` `[Owner: You · Track B]`
**Description:** Generate 5 dark, desaturated, close-cropped WebP poster photographs matching the **Ape Bouldering Instagram** direction (dark jungle monstera/fern foliage, textured Cebu limestone, chalky grip; generous negative space for heavy white + single safety-orange uppercase headlines) for `hero-cebu`, `cantabaco`, `poog`, `mansorela`, and `danao` (`< 700 KB` total in `assets/images/`), and build `PosterHeader.tsx` using `expo-image` with dark scrim & spec strip.

**Acceptance criteria:**
- [x] All 5 WebP images exist in `assets/images/`, totaling `< 700 KB` combined (312 KB actual)
- [x] Visual tone matches `docs/design-system.md`: dark desaturated foliage and rock close-ups, room for headline text, subtle film grain, zero Ape branding
- [x] `PosterHeader` maintains WCAG AA legibility for overlaid uppercase headlines and spec strips in both themes

**Verification:**
- [x] Command check: verify `assets/images/*.webp` total size `< 700 KB`
- [x] Visual check: inspect all 5 generated images via `read_file`

**Dependencies:** Task 5

**Files likely touched:**
- `assets/images/hero-cebu.webp`, `assets/images/cantabaco.webp`, `assets/images/poog.webp`, `assets/images/mansorela.webp`, `assets/images/danao.webp`, `src/components/ui/PosterHeader.tsx`

**Estimated scope:** Medium (assets + 1 component)

---

### Task 7: Build Map-First Philippines Regional Home Screen (`PhilippinesMapCanvas`, `RegionPinPanel`, `CragsListView`) `[Owner: You · Track B]`
**Description:** Refactor Screen 01 (**Crags Home**) into a map-first Philippines climbing explorer (`app/(tabs)/index.tsx`): offline 18-region `react-native-svg` Philippines map (`src/data/ph-map.json` generated by `scripts/build-ph-map.ts`) with uniform safety-orange highlights for the 10 established active regions (confirmed `full`/`active` crags or `open` indoor gyms) and muted inactive regions. Tapping a highlighted region (or quick-jump chip) smoothly zooms into that region, reveals outdoor crag & indoor gym pins (`src/lib/ph-regions.ts` with zoom-aware screen-space clustering and spiderfying), and opens `RegionPinPanel` (`All · Crags · Gyms` filter, preview card with `OPEN GUIDE` and `ROUTES` for full Cebu crags and Maps/source links for overview crags & gyms, plus scrollable pin strip). Includes a `Map / List` toggle to `CragsListView` (Cebu flagship `PosterHeader` + `CragCard`s + nationwide regions list).

**Acceptance criteria:**
- [x] Tapping any highlighted region on the 18-region Philippines SVG map smoothly zooms in and reveals its crag & gym pins + `RegionPinPanel`
- [x] Region pin panel supports `All · Crags · Gyms` filtering, `OPEN GUIDE` and `ROUTES` for full Cebu crags, and source/Maps links for overview crags & gyms
- [x] `Map / List` toggle switches cleanly to `CragsListView` (Cebu poster cards + nationwide regions list); zero network requests

**Verification:**
- [x] Commands pass: `npm run validate:data && npm run typecheck && npm run lint && npm run test`

**Dependencies:** Task 3, Task 4, Task 5, Task 6

**Files likely touched:**
- `scripts/build-ph-map.ts`, `src/data/ph-map.json`, `src/lib/ph-regions.ts`, `src/components/map/PhilippinesMapCanvas.tsx`, `src/components/map/RegionPinPanel.tsx`, `src/components/map/CragsListView.tsx`, `app/(tabs)/index.tsx`

**Estimated scope:** Medium (4 files)

---

### Task 8: Build Crag Dossier Screen & Clickable Grade Distribution Chart `[Owner: You · Track B]`
**Description:** Build Screen 02 (**Crag Dossier** — `app/crag/[cragId].tsx`), `GradeDistributionChart.tsx`, and `ApproachSketch.tsx`: poster header, mono spec strip, 12-tick seasonality shade row, clickable band-colored grade distribution bar chart, access block (fee, parking, transit, Danao `danaoclimbing.org` advance-coordination banner), offline approach sketch, sectors list, full-width 52pt **Directions** primary CTA (`geo:` Google Maps intent), and `Saved offline` secondary instrument indicator.

**Acceptance criteria:**
- [x] Tapping any bar in `GradeDistributionChart` navigates to the Routes tab pre-filtered to that crag + grade
- [x] Danao Crag prominently displays the `danaoclimbing.org` advance-coordination banner and 70m/80m rope hardware note
- [x] Offline SVG approach sketches render for Cantabaco and Poog without external tiles

**Verification:**
- [x] Tests pass: `npx jest tests/components/GradeDistributionChart.test.tsx`

**Dependencies:** Task 7

**Files likely touched:**
- `src/components/routes/GradeDistributionChart.tsx`, `src/components/map/ApproachSketch.tsx`, `app/crag/[cragId].tsx`, `tests/components/GradeDistributionChart.test.tsx`

**Estimated scope:** Medium (4 files)

---

## Checkpoint 2: Visual Identity & Navigation Verified
- [x] All unit & component tests pass; `npm run typecheck` clean *(2026-12-20, `df3d6c5` plus the uncommitted dependency bump: 58 suites / 785 tests pass, typecheck exit 0)*
- [ ] Home (incl. Philippines Region Switcher) & Crag Dossier verified in both `canopy-dark` and `overcast-chalk`

---

## Phase 3: Interactive Dot-Grid SVG Topos, Sector Screen & Explorer

### Task 9: Author Declarative SVG Topo Geometry for All 12 CRCC Guidebook Sectors `[Owner: You · Track B]`
**Description:** Create declarative normalized `0..1000` vector cliff silhouettes, foliage edges, anchor `× ×` glyphs, shared starts, extensions, and route paths in `src/data/topos/` for Cantabaco (Areas 0–5, incl. Lower/Upper panels on Areas 1–2 with `#4 Kalipay` as the 3-pitch line), Poog (Areas 1–4 + Meteor Wall, incl. Left/Main panels on Area 1), and Mansorela (Main Wall right-to-left `20 ← 1`). Extend `scripts/validate-data.ts` to assert 100% 1:1 topo coverage across all 148 CRCC routes.

**Acceptance criteria:**
- [x] All 148 route numbers across 12 CRCC sectors have a trace keyed by `topoNumber`. Cantabaco Area 5 #19 is partial. Mansorela #2 and #7 stop before unnumbered continuations.
- [x] Multi-panel sectors (`cantabaco-area-1`, `cantabaco-area-2`, `poog-area-1`) cleanly separate `lower`/`upper` and `left`/`main` paths
- [x] `npm run validate:data` enforces 1:1 route-to-topo integrity

**Verification:**
- [x] Validation passes: `npm run validate:data`

**Dependencies:** Task 2

**Files likely touched:**
- `src/data/topos/types.ts`, `src/data/topos/cantabaco-topos.ts`, `src/data/topos/poog-topos.ts`, `src/data/topos/mansorela-topos.ts`, `src/data/topos/index.ts`

**Estimated scope:** Medium (5 files)

---

### Task 10: Build Dot-Grid Pinch-Zoom `SectorTopoCanvas` & Synchronized Sector Screen `[Owner: You · Track B]`
**Description:** Build Screen 03 (**Sector** — `app/crag/[cragId]/[sectorId].tsx`) and `SectorTopoCanvas.tsx` matching `docs/design-plan.md`: breadcrumb + `SAVED OFFLINE` pill, poster title, mono spec strip, interactive `react-native-svg` topo on a technical dot grid with `GestureDetector` pinch/pan/double-tap zoom (`reanimated`), `20px` touch hit-targets, safety-orange active line highlight, panel toggle, fullscreen modal, and synchronized hairline `RouteRow` manifest (including Danao's stars, lengths, clay-red `ROPE` warnings, descriptions, equippers & FAs).

**Acceptance criteria:**
- [x] Tapping any SVG route line triggers haptic feedback, highlights the line in safety orange (`#F26A1B`/`#A8440C`), dims others to `0.16`, and highlights/scrolls to the matching route row
- [x] Offline sector routes open the route sheet and reflect a logged ascent and Undo
- [x] Mansorela renders clearly labeled `20 ← 1` right-to-left numbering; multi-panel sectors switch smoothly
- [x] Every Danao route with `ropeWarning` displays a prominent clay-red rope advisory tag

**Verification:**
- [x] Tests pass: `npx jest tests/components/SectorTopoCanvas.test.tsx`
  - Automated evidence 2026-12-20 (not device evidence): a tapped line turns safety orange, the others take the `0.16` dim colour and the page scrolls to the matching row (`SectorTopoCanvas.test.tsx`). Mansorela shows `20 ← 1`. Every Danao route with a `ropeWarning` shows a `Rope` tag in the sector manifest, and only those routes do (`SectorScreen.test.tsx`). The "Sector → route sheet → log → Sent → Undo" path is covered in `CragScreen.test.tsx`.
  - Corrected 2026-12-20: Danao #20 *Fun Country* states "70m rope required" in its own beta but had no `ropeWarning`; it now has the same text as its siblings, and `tests/unit/data.test.ts` checks every Danao route that states a required rope length. The sector row now shows the `Rope` tag used by `RouteListRow` and the route sheet; before, it showed plain text. `RouteRow.tsx`, named under "Files likely touched", was never created; the sector row is `SectorRouteRow` in `app/crag/[cragId]/[sectorId].tsx`.

- [ ] Check pinch, pan, line selection and modal dismissal on Android and iOS.
  - iPhone evidence 2026-12-20 (Expo Go 58, dev server; not a standalone build): pinch, pan, double-tap, line selection, number chips, modal expand/close and the Danao `Rope` tag on #20 reported passing by the owner. **Android is not checked**, so this box stays open.
- [ ] Confirm the upper branch of Cantabaco Area 5 route 19 with the authors. Its current trace covers the shared lower section only.
  - Question for the authors: on CRCC 2026 p. 13 (Area 5), route 19 *Juicy Extension* (7b) shares its lower section with 18 *Juicy* (7a). Above the last anchor of 18, which line does 19 follow, and which anchor does it finish at? The app draws 19 on top of 18's trace and flags it "Partial trace only". No code depends on the answer. Until it arrives the trace must not be extended.

**Dependencies:** Task 8, Task 9

**Files likely touched:**
- `src/components/topo/SectorTopoCanvas.tsx`, `src/components/routes/RouteRow.tsx`, `app/crag/[cragId]/[sectorId].tsx`, `tests/components/SectorTopoCanvas.test.tsx`

**Estimated scope:** Medium (4 files)

---

### Task 11: Build Island-Wide Route Explorer & Multi-Filter Screen `[Owner: Chrislyr · Track A]`
**Description:** Build Screen 06 (**Routes** — `app/(tabs)/routes.tsx`) and `RouteFilterBar.tsx`: search field, filter chips (grade bands, discipline/multi-pitch, crag, beginner-friendly, open projects, rope advisory, tick status), and results rendered as hairline `RouteRow` items with crag name in the mono meta line.

**Acceptance criteria:**
- [x] Filtering all 250 routes updates smoothly with live match count and one-tap reset
- [x] Displays grades in the active global grade system and respects pre-selected filter params passed from `GradeDistributionChart`
- [x] Tapping any route opens `RouteSheet` or jumps directly to its sector topo

**Verification:**
- [x] Tests pass: `npx jest tests/components/RouteFilterBar.test.tsx`

**Dependencies:** Task 3, Task 4, Task 10

**Files likely touched:**
- `src/components/routes/RouteFilterBar.tsx`, `app/(tabs)/routes.tsx`, `tests/components/RouteFilterBar.test.tsx`

**Estimated scope:** Small (3 files)

---

## Checkpoint 3: Core Crag Experience Verified
- [x] All unit & component tests pass; `npm run typecheck && npm run lint` green
- [ ] Dot-grid pinch-zoom SVG topos (Cantabaco Area 5, Poog Area 1, Mansorela R→L), Danao manifests, and 250-route explorer verified

---

## Phase 4: Ticklist Flow, Offline Field Guide & Google Play Readiness

### Task 12: Build Route Sheet (~70%), Log Sheet + Undo Toast & Logbook Screen `[Owner: Chrislyr · Track A]`
**Description:** Build Screens 04, 05, and 07 matching `docs/design-plan.md`: `RouteSheet.tsx` (~70% bottom sheet with route #/name, grade pill, mono spec, multi-pitch table, Danao rope-warning banner & beta notes, sources, 52pt safety-orange **Log ascent** CTA, outline **Project** action), `LogSheet.tsx` (Onsight/Flash/Redpoint/TR segmented control, today's date, stars, perceived grade, note, multi-pitch picker, 52pt **Save** → returns to Sector with `✓` and **Undo toast**), and `app/(tabs)/logbook.tsx` (mono totals, band-colored horizontal `GradePyramid`, chronological tick list, outline **Export / Import** native Share/Picker JSON backup).

**Acceptance criteria:**
- [x] Saving a tick persists immediately in `expo-sqlite`, updates the Sector row with `✓`, and displays an Undo toast that cleanly reverts the save if tapped
- [x] Multi-pitch routes support logging either the full line or individual pitches (e.g., *Kalipay P2*, *The King of Danao P1*)
- [x] Export opens Android Share Sheet with `sugbocrags-ticks-YYYY-MM-DD.json`; Import reads & merges via `expo-document-picker` without duplicating IDs

**Verification:**
- [x] Tests pass: `npx jest tests/components/LogbookScreen.test.tsx`

**Dependencies:** Task 4, Task 10

**Files likely touched:**
- `src/components/ticks/RouteSheet.tsx`, `src/components/ticks/LogSheet.tsx`, `src/components/ticks/GradePyramid.tsx`, `app/(tabs)/logbook.tsx`, `tests/components/LogbookScreen.test.tsx`

**Estimated scope:** Medium (5 files)

---

### Task 13 (SUPERSEDED, not a live feature): Build Offline Field Screen (Emergency, Anchors, Grades, Logistics, Local Gyms, CRCC) `[Owner: Chrislyr · Track A]`
> **Superseded 2026-12-20.** The boxes below record what was built at the time. They do not describe the current app. The Field tab, `app/(tabs)/field.tsx` and `tests/components/FieldScreen.test.tsx` were removed in `a676b51`. Emergency contacts, Top Anchors, the grade converter and Credits & Support (copyable donation details) now render in the Settings & Safety sheet (`app/settings.tsx`, covered by `tests/components/SettingsScreen.test.tsx`). Gyms are reached from Explore (map pins and list), search and the gym sheet (`app/gym.tsx`). The criteria below are the original record.
**Description:** Build Screen 08 (**Field** — `app/(tabs)/field.tsx`) matching `docs/design-plan.md`: Emergency phone rows first (`tel:` tap to call for Brgy. Cantabaco, Toledo Gen Hospital, Day/Night ambulance, CRCC leads; blank Barangay slots clearly flagged `VERIFY LOCALLY`), followed by Top Anchor SVG diagrams (Maillon-and-Ring & Sling-and-Ring + Safety First, Crag Ethics with circled thin white line icons, Bad Bolt report), interactive AAJ Grade Converter, Getting There & Notable Places (with Google Maps links), **Local Gyms** (`src/data/gyms.json`: Rock On, Ape Bouldering, Habagat at Metrosports with `OPEN` / `COMING SOON` / `UNVERIFIED` status badges + Maps/Instagram/website links), and CRCC *Padayon* credits & one-tap `expo-clipboard` copyable donations (BPI / GCash / PayPal).

**Acceptance criteria:**
- [x] Every listed emergency number launches Android's native dialer (`tel:`) offline; blank Barangay slots show `VERIFY LOCALLY`
- [x] Custom `react-native-svg` anchor diagrams render crisply in both `canopy-dark` and `overcast-chalk` themes
- [x] Local Gyms section renders every entry in `src/data/gyms.json` with its status badge and source links (no stale hours/prices)
- [x] One-tap copy copies BPI, GCash, or PayPal details with haptic confirmation

**Verification:**
- [x] Tests pass: `npx jest tests/components/FieldScreen.test.tsx`

**Dependencies:** Task 3, Task 5

**Files likely touched:**
- `src/components/field/TopAnchorDiagrams.tsx`, `src/components/field/GradeConverter.tsx`, `src/components/field/GymsList.tsx`, `app/(tabs)/field.tsx`, `tests/components/FieldScreen.test.tsx`

**Estimated scope:** Medium (5 files)

---

### Task 14: Adaptive Icons, Play Store Docs, EAS Config & Local Android Build Verification `[Owner: Shared — Icons: You · Build/Docs: Chrislyr]`
**Description:** Generate `#0A0A0A` black-poster Android adaptive icon, Material You monochrome icon, and splash icon in `assets/icons/`; author `docs/privacy-policy.md` ("0 data collected") and `docs/play-store-listing.md` (Play Console metadata, Data Safety answers, release checklist); verify local Android debug APK builds cleanly via Expo prebuild + Gradle using `/opt/android-studio/jbr` and `~/Android/Sdk`, and validate `eas.json` production `.aab` configuration.

**Acceptance criteria:**
- [x] Android adaptive + monochrome icons and splash configured cleanly in `app.json`
- [x] `docs/privacy-policy.md` and `docs/play-store-listing.md` cover every Google Play Console requirement (Data Safety, permissions justification, store copy) *(support email + CRCC permission still TODO, owner: Chrislyr)*
- [x] Android build compiles cleanly against SDK 36 and excludes the 27.8 MB reference PDF. Built in the cloud with EAS (`eas build -p android --profile preview`, APK installs); a local Gradle build is not used on the Track A machine (Java 25 only, 16 GB RAM)

**Verification:**
- [x] Full check: `npm run validate:data && npm run typecheck && npm run lint && npm run test && npx expo-doctor`
- [x] EAS preview build (APK) finished; production `.aab` profile configured in `eas.json`

**Dependencies:** Task 11, Task 12, Task 13

**Files likely touched:**
- `assets/icons/*`, `app.json`, `eas.json`, `docs/privacy-policy.md`, `docs/play-store-listing.md`

**Estimated scope:** Medium (5 files)

---

## Checkpoint 4: Google Play & App Store Release Ready (Cebu Flagship + PH Directory)
- [x] All unit, component, and data validation suites pass *(2026-12-20, `df3d6c5` plus the uncommitted dependency bump: `validate:data` valid, 58 suites / 785 tests pass)*
- [ ] Local Android build & iOS TestFlight build run 100% offline in Airplane Mode
- [ ] Ready to run `eas build --platform all --profile production` for store upload

---

## Phase 5: Nationwide Philippine Crags Expansion (All Philippine Crags)

### Task 15: Nationwide Region Architecture & Offline Philippines Map `[Owner: Shared]`
**Description:** Extend `src/data/schema.ts` and `src/data/index.ts` so `Crag.region` supports all Philippine regions (Luzon, Visayas, Mindanao) alongside Cebu sub-regions, and wire the interactive offline Philippines SVG map (`src/data/ph-map.json`) + region filter into the Crags Home screen so every catalogued Philippine crag (full dataset or overview-stage) is browsable from one unified home flow.

**Split:** data layer (regions, `CRAG_DIRECTORY`, validator, `ph-map.json` outline) — Chrislyr · Track A. Map + region switcher UI on Crags Home — Track B.

**Acceptance criteria:**
- [x] Docs updated first (`SPEC.md` §5.6, `docs/design-plan.md`) before schema or UI changes
- [x] Data layer: every `philippines.json` region is a known `PhRegion`; `CRAG_DIRECTORY` lists all 31 overview + 4 Cebu crags by island group; `ph-map.json` has real outlines *(Track A)*
- [ ] All 31 overview crags in `philippines.json` and the 4 Cebu crags are browsable by island group / region offline *(Track B UI; map and list views exist and have component tests in `tests/components/CragsHomeScreen.test.tsx`, but this is not checked on a device)*
  - *Automated evidence 2026-12-20 (not device evidence):* searching `Luzon`, `Visayas` or `Mindanao` lists every directory crag in that island group, on the map or not, and all 35 are reached (`tests/unit/directory.test.ts`). Tapping a region with no map pins opens its off-map listings (`tests/components/CragsHomeScreen.test.tsx`). Browsing a region, the list and search makes no network request in that test. **How the 31 are reached:** 8 active overview crags and the 4 Cebu crags appear as map pins and in the region list. The other 23 are `unknown` and, by design (SPEC §5.6), are listed through search. Of those 23, 17 sit in regions that also have pins, so tapping that region on the map or opening its list does not show them; only search does. Whether that meets "browsable by region" is a Track B decision. Still open until checked on an iPhone.
- [x] `npm run validate:data && npm run typecheck && npm run lint && npm run test` pass *(2026-12-20, `df3d6c5` plus the uncommitted dependency bump)*

---

### FLD-07: Nationwide Gyms on the Field Screen `[Branch: bazer]`
> **Superseded 2026-12-20, open question.** The Field screen no longer exists. The grouped component (`NationwideGyms`, `src/components/field/NationwideGyms.tsx`) is still exported and tested, but no screen renders it; only `ALL_GYMS` and `DirectoryGymCard` are used, by `app/gym.tsx`. Decide whether to surface the grouped directory somewhere (for example in Explore) or retire the component.
**Description:** The Field screen's Gyms section is one directory of every gym in `GYMS` (`gyms.json`, Cebu) and `PHILIPPINES.gyms` (`philippines.json`), grouped `Luzon · Visayas · Mindanao`, with groups closed by default. Cebu gyms sit in Visayas (Central Visayas). Each gym shows its existing status (`Open` / `Coming soon` / `Unverified`), disciplines, location, city, region, links and sources, plus source confidence where recorded (Cebu entries have none). The section shows the older of the two last-checked dates. Both datasets are unchanged.

**Acceptance criteria:**
- [x] Groups and counts are derived from the data; every gym from both datasets appears exactly once
- [x] Status and source confidence are shown as recorded (no separate "verified" flag)
- [x] Cebu gyms keep their row, status and links, listed under Visayas (shared row component and data unchanged)

**Verification:**
- [x] `npm run validate:data && npm run typecheck && npm run lint && npm run test`
- [ ] Checked on a device or emulator

**Dependencies:** Task 13, Task 15 (data layer)

**Files likely touched:**
- `src/components/field/NationwideGyms.tsx`, `app/(tabs)/field.tsx`, `tests/components/NationwideGyms.test.tsx`

**Note:** Task 7 also lists these gyms in the region switcher. Confirm with Track B whether it reuses `NationwideGyms`.

---

### LOG-15 / BUG-05: Backup Import Reliability `[Branch: bazer]`
**Description:** Backup import validates every tick, handles repeated IDs, and imports all or nothing (rules in SPEC §5.2). The export format stays at version 1.

**Acceptance criteria:**
- [x] Every tick field is validated, including real calendar dates and timestamps; unknown route IDs are accepted
- [x] Identical repeated IDs collapse; conflicting ones reject the file; existing device records win
- [x] Newer and invalid backup versions, and unknown fields, are rejected with a short reason
- [x] A failed import leaves the ticklist unchanged

**Verification:**
- [x] `npm run validate:data && npm run typecheck && npm run lint && npm run test`
- [ ] Export and import checked on a device with the real share sheet and file picker

**Dependencies:** Task 4, Task 12

**Files likely touched:**
- `src/lib/ticks.ts`, `src/lib/backup.ts`, `app/(tabs)/logbook.tsx`, `tests/`

---

### Task 16: Incremental Onboarding of Regional Philippine Crag Datasets `[Owner: Shared]`
**Description:** Graduate priority Philippine crags (e.g., Wawa/Montalban, Atok/Benguet, El Nido, Bohol, Negros, Mindanao) from overview entries in `philippines.json` into full `src/data/crags/<crag-id>.json` datasets with verified public/community-approved routes, access/emergency info, seasonality, poster imagery, and optional SVG topos.

**Acceptance criteria:**
- [ ] Every onboarded crag has explicit source attribution and written community/author permission where required
- [ ] `scripts/validate-data.ts` validates every new crag JSON, grade index, and source link with 0 errors
- [ ] Zero network dependency; all bundled assets stay lean for mobile store limits

**Targeted review 2026-12-16** added Good Climbs Eton Centris, Hangar 8 and Climb Shack. Dated sources now support showing Boulder24 and Tropeak on the map. Tubungan and Antonia remain off the map until access is confirmed. No route data was imported.

**Directory review 2026-12-14 (`feat/ph-verified-data`):** `philippines.json` now holds 29 overview crags and 31 gyms. No crag or gym status changed: no public source that could be opened supported a promotion or a closure. No new full crag dataset was added, because no route list was found under an open licence. The 8 active crags and 12 open gyms were not re-checked.

**Open data check, 2026-12-16**. The [OpenBeta December 13 export](https://github.com/OpenBeta/parquet-exporter/releases/tag/v2026-12-13) had no Philippine records among 232,037 climbs. Checked country labels and the Philippine bounding box. The live API returned zero climbs for both Philippines and Atimonan. Recheck future releases before importing. [OpenBeta licensing](https://openbeta.io/about) excludes photos.

**Route lists that need permission before onboarding (do not copy without it; Task 23 holds a local-only exception for theCrag lists):**
- Wawa/Montalban (100+ routes), Atimonan (~20), Dingle, Nagtipunan (22+), El Nido (30+ DWS lines), Baguio boulders: Climb Philippines guides. Owner: ClimbPH Project, Inc. (terms forbid copying without written permission); ask through `climbphilippines.com/contact.html`.
- Kiokong (100+), Igbaras (~45), Rumagayray, Mataas: the developers. Ask the Philippine Bolting Team / PH Bolting Fund, the Iloilo Climbing Community and the Albay Climbing Community.
- Ambongdolan (~43 problems): TheTopo premium topo; ask TheTopo and the Baguio-Benguet climbing community.
- Wawa (67 climbs) and El Nido (13 climbs) on Mountain Project: ask Mountain Project (onX).
- theCrag Philippines pages: use the official API route in SPEC §5.5 only; the site refuses automated page access.

---

### Nationwide Logbook: Storage Foundation and Backup Version 2 `[Branch: feat/nationwide-logbook-storage]`
**Description:** `log_entries` table, database version 2, storage operations and app state for visits and personal climbs (SPEC §5.7), then backup version 2 in the same PR. No screens.

**Acceptance criteria:**
- [x] Upgrading from version 1 keeps every tick and preference; reopening is safe
- [x] Visits and personal climbs can be added, read, updated and deleted for any directory crag
- [x] App state loads entries and stays consistent when a write fails

**Verification:**
- [x] `npm run validate:data && npm run typecheck && npm run lint && npm run test`
- [ ] Upgrade from an installed version 1 app checked on a device

**Backup version 2:**
- [x] Export reads both tables, always writes version 2, and refuses a record that could not be imported
- [x] Version 1 and 2 import; newer versions are rejected before any write
- [x] Ticks and log entries import in one transaction; device records win
- [ ] Export from one installation and import into a clean one, on a device; both record types restored
- [ ] Importing the same file again changes nothing, on a device
- [ ] A failed import leaves no partial data, on a device (`expo-sqlite` rollback is only simulated in tests)
- [ ] An older build rejects a version 2 file, on a device

**Next:** Logbook v3, below.

---

### Logbook v3: One Journal, Derived Ticks `[Branch: feat/logbook-ui]`
**Description:** SPEC §5.8. Each step is its own pull request and needs approval before it starts. PR 7 needs only PR 4; the others run in order.

**Note:** an earlier visit/climb UI for database version 2 is on this branch, uncommitted. It is not released on its own; PRs 4 and 5 rework it.

**PR 1: Documentation and route ID guard**
- [x] SPEC, design plan, intent, capability map and tasks describe the approved design as planned
- [x] `route-ids.json` with the 250 published IDs; removing or changing one fails `validate:data` and Jest

**PR 2: Types, converter, derivation, statistics (no database change)**
- [x] Every tick and log entry converts to exactly one log line, project mark or session
- [x] Repeated sends: one tick per route with the first send's date and style; route counts, progress and pyramid totals are not inflated; every send stays in the history
- [x] Pyramid style split uses the best ranked style (onsight, flash, redpoint, pinkpoint, top rope, unknown); top rope then flash reads as top rope in the entry and flash in the pyramid; a missing style is never filled in
- [x] Only whole-route sends count; partial sends stay in the history, and logging every pitch does not make a whole-route send
- [x] Routes with only partial sends are derived as a separate group that counts toward nothing
- [x] Unknown tries stay unknown in every statistic and are never zero
- [x] A failed attempt creates no project; a send completes one without removing history

**PR 3: Version 3 migration, Backup V3, app state**
- [x] Before and after upgrading: pyramid totals and projects match; send totals and progress differ only for routes with only pitch ticks
- [x] Fresh install and upgrades from versions 1 and 2 pass, with fixtures covering every tick style, pitch and project ticks, repeated sends, an unresolvable route ID, visits, and climbs with and without a result
- [x] Interruption at each migration step rolls back, checked by reopening a file-backed database
- [x] Versions 1 and 2 import without duplicates; a failed migration or import changes nothing
- [x] ID collisions are renamed and reported, never overwritten or dropped
- [x] Recovery screen with Retry and version 2 export after a failed upgrade
- [ ] Upgrade of an installed build on a device or emulator (procedure: `docs/upgrade-test/README.md`)

**Later, separate PR:** route aliases and retired routes (§5.9); retire the unused version 2 write code and tables.

**PR 4: Climb form, route picker, My log, delete and Undo**
- [x] Official and custom climbs are logged once, with or without a number of tries
- [x] Route ticks shows the Partial sends group with pitch labels and history, distinct from completed routes
- [x] Route ticks shows one row per route. One send deletes on the row with confirmation and Undo; several open the climb history. Deleting a send never removes the climb or project
- [x] Visits; a matching session is offered ("Same outing?"), never attached automatically
- [x] Climb history, search and filters
- [ ] Checked on a device or emulator

**PR 5: Sessions**
- [x] New session takes several climbs; saved with none, it is a visit
- [x] Same-day sessions stay separate
- [x] "Same outing?" offers that session, a new one, or none
- [x] A line can be removed from a session and kept
- [x] Deleting a session keeps its lines on its date, with confirmation and Undo
- [x] Crag days count climbing only; most visited ranks recorded sessions
- [ ] Checked on an iPhone

**PR 6: Project history, statistics, filters**
- [x] Project progress, session counts and chronological marks in climb history
- [x] Filter marked climbs by current project status in Activity and Climbs
- [x] Annual and all-time statistics in My log and filters that match the same record
- [x] A project across three sessions with 12 tries reads as one climb, one send
- [x] Edit project mark dates and notes from climb history
- [x] Back up and restore climbs with no remaining log lines or marks
- [x] Run both documented upgrade seeds through file-backed SQLite and restore the resulting backups

**PR 7: Matching**
- [x] Matching and unmatching controls in climb history
- [x] Match then unmatch leaves the history unchanged

**Device checks (none performed):**
- [ ] Upgrade from an installed earlier build keeps every tick

---

### Search Refactor `[Owner: Chrislyr]` `[Branch: feat/search-refactor]`
**Description:** One search engine for every search box, plus search on the Crags tab (SPEC §5.10).

**Acceptance criteria:**
- [x] Routes, crag picker, climb picker and My log all use `src/lib/search.ts`
- [x] Any word order, accents ignored, all four grade systems, crags found by province
- [x] Crags tab searches every catalogued crag, gym and route
- [x] Typos offer similar names, labelled as similar

**Verification:**
- [x] `npm run validate:data && npm run typecheck && npm run lint && npm run test`
- [ ] Checked on a device or emulator

---

## Phase 6: Social Logbook MVP (Frontend-First) & Backend Readiness

### Task 17: Docs-First Scope Update, Advance Backend Schema & Frontend MVP Spec `[Branch: feat/social-logbook]`
**Description:** Update project intent, spec, capability map, design plan, and agent rules for the all-Philippines guidebook + Strava-style social logbook direction; author advance Postgres/Supabase + SQLite v4 schema (`docs/social-schema.md`) and frontend MVP screen spec (`docs/social-frontend-spec.md`).

**Acceptance criteria:**
- [x] `docs/intent/sugbocrags.md`, `CAPABILITY-MAP.md`, `SPEC.md`, `CLAUDE.md`, `GEMINI.md`, `docs/design-plan.md`, `tasks/plan.md`, and `tasks/todo.md` updated cleanly
- [x] `docs/social-schema.md` documents Postgres DDL, RLS policies, photo storage, SQLite v4 migration, and TypeScript `SocialRepository` contracts
- [x] `docs/social-frontend-spec.md` documents Feed, Activity Detail & Comments, separate Indoor Gym vs. Outdoor logging, Personal Profile, Climber Profile, Find Climbers, and target `Feed · Explore · Routes · Profile` navigation

---

### Task 18: Local SQLite v4 Indoor Gym Sessions & `SocialRepository` Mock Adapter
**Description:** Implement additive SQLite v4 migration (`gym_sessions`, `sessions` duration/title/visibility, `climb_logs` visibility, `local_activity_photos`, `sync_outbox`), pure gym session CRUD (`src/lib/gym-sessions-db.ts`), isolated mock social fixtures (`src/data/mock-social.ts`), and `SocialRepository` adapter (`src/lib/social-repo.ts`) with unit tests.

**Acceptance criteria:**
- [x] Indoor `gym_sessions` persist offline in SQLite and never mix into outdoor `Route ticks`, crag progress, or the Grade Pyramid
- [x] Existing Logbook v3 data and Backup V3 import/export continue working cleanly after v4 migration
- [x] `SocialRepository` merges local SQLite outdoor & indoor logs with `mock-social.ts` fixtures cleanly

---

### Task 19: Separate Logging UI (Log Type Chooser, Indoor Gym Form & Outdoor Updates)
**Description:** Build `LogTypeChooserSheet.tsx` (Outdoor Crag vs. Indoor Gym), `app/entry/gym-session.tsx` (gym picker, date, duration, focus `Training / Hard climbing / Projecting`, disciplines, what-you-did notes, MVP photo slot, visibility), and extend outdoor `EntrySheetScreen` / `ClimbForm` / `VisitForm` with optional duration, photos, and visibility.

**Acceptance criteria:**
- [x] Indoor and outdoor logging are clearly separated; indoor sessions require gym, date, duration, and focus
- [x] Saving either form works 100% offline with Undo toast support
- [x] Component tests pass in both `canopy-dark` and `overcast-chalk` themes

---

### Task 20: Social Frontend MVP Screens (Feed, Activity Detail, Profile, Climber Profile & Find Climbers)
> **Status 2026-12-20:** the screens exist and are tested, but they run on bundled sample data (`src/data/mock-social.ts`) plus the user's own local logs. Following, kudos, comments and photos are saved only on the device and are not shared with anyone. The boxes below describe the screens, not live social features.
**Description:** Build `app/(tabs)/feed.tsx`, `app/activity/[activityId].tsx`, `app/climber/[handle].tsx`, `app/climbers.tsx`, and evolve `app/(tabs)/logbook.tsx` into the Personal Profile (`Activity` of outdoor + indoor logs, `Route Ticks` + Grade Pyramid, `Backup`, `Followers/Following`, `Edit profile`).

**Acceptance criteria:**
- [x] Feed renders outdoor and indoor cards with photos, kudos, comments, and `Following / All / Outdoor / Indoor` filters
- [x] Activity Detail displays full sends/session details, photos, comments thread + composer, and `Report / Block` or `Edit / Delete` actions
- [x] Personal Profile displays past outdoor & indoor logs alongside preserved Route Ticks & JSON Backup
- [x] Component tests pass for Feed, Activity Detail, Profile, and offline/empty states

---

### Task 21: Bottom Tab Bar Rework (`Feed · Explore · Routes · Profile`)
**Description:** Switch the bottom tab bar in `app/(tabs)/_layout.tsx` to the target 4-tab layout (`Feed · Explore · Routes · Profile`, landing on `Feed`).

**Acceptance criteria:**
- [x] `app/(tabs)/index.tsx` (`Feed`), `app/(tabs)/explore.tsx` (`Explore`), and `app/(tabs)/_layout.tsx` wired with 4 tabs (`Feed`, `Explore`, `Routes`, `Profile`), `unstable_settings.anchor = 'index'`, `backBehavior="initialRoute"`, and `tabBarSpace()` preserved (`app/feed.tsx` kept as compatibility route)
- [x] Cold-start landing tab and social MVP screens verified on a real Android/iOS device or emulator (verified on 3 GB Android emulator `Medium_Phone`, zero logcat errors/warnings)

---

### Task 22: Live Backend Wiring & Store Compliance Gates
**Description:** Provision Supabase Auth & Postgres tables from `docs/social-schema.md`, enable RLS, wire `sync_outbox` + photo uploads, and complete Play Store / App Store UGC & privacy compliance (`docs/privacy-policy.md`, Data Safety, Privacy Labels, account deletion, report/block).

**Acceptance criteria:**
- [x] SQL migration (`supabase/migrations/20261220000000_social_schema.sql`), `delete-account` Edge Function, pinned `@supabase/supabase-js`, SQLite-backed auth client (`src/lib/supabase.ts`), `sync_outbox` flusher (`src/lib/social-sync.ts`), and `app/account.tsx` sheet wired (Email + Password / Magic Link, offline-safe when env unset) *(2026-12-20: sign-in, sign-out and delete-account work against Supabase; the flusher and "Sync now" button exist, but nothing calls `enqueueOutbox` and nothing reads records back)*
- [x] `docs/privacy-policy.md`, `docs/play-store-listing.md`, and `docs/app-store-listing.md` updated for both local-only and live social account builds (zero Android runtime permissions kept `[]`)
- [x] Create `sugbocrags` Supabase project (`vtisgzgggplfofmrbqhp`, `ap-southeast-1`), apply `social_schema` migration (13 tables, 48 RLS policies, 4 storage policies, `activity-photos` private bucket, 0 security lints), and deploy `delete-account` Edge Function (`verify_jwt: true`)
- [ ] Verify live sign-up / magic link / sync / `delete-account` end-to-end on a device or emulator; set support email & public Privacy Policy URL before store submission; evaluate live photo uploads separately
- [ ] Enqueue local social actions into `sync_outbox` and retrieve remote records (follows, feed, comments, kudos). Today nothing enqueues and nothing is read from Supabase. *(Added 2026-12-20 from the docs review.)*
- [ ] Real photo picker and upload. Today the app has no photo picking. *(Added 2026-12-20.)*
- [x] Product decision before any public release: the Feed showed invented climbers, comments and photos. *(Decided 2026-12-27: removed, Task 25 phase 2.)*
- [ ] Team confirms the points marked TODO or "confirm" in `docs/privacy-policy.md`, `docs/play-store-listing.md` and `docs/app-store-listing.md`. *(Added 2026-12-20.)*

---

### Task 25: Live Social Features `[Branch: feat/live-social]`
**Description:** Replace the sample social content with real accounts, sharing, follows, kudos, comments, reports, blocks and photos (`docs/social-schema.md` §1.1). Decided 2026-12-27: signed out shows only your own logs; only new public or followers logs are shared unless you choose to share past ones; photos come last. Supersedes the three open social items in Task 22.

**Phases:**
- [ ] 0. Sign-up, sign-in, magic link and account deletion checked on a device or emulator
- [x] 1. Server migration and row-level security tests (local Supabase)
- [x] 2. Account session, first-time profile setup, sample content removed
  - [x] 2a. Sample content removed (PR #55)
  - [x] 2b. App-wide session, first-time setup, profile saved to the server (checked on an Android emulator against local Supabase, 2026-12-27)
  - [ ] Team approves the draft terms of use and privacy policy
- [x] 3. Sharing logs: opt-in, past logs, edits and deletes (checked on an Android emulator against local Supabase, 2026-12-27; iOS not checked)
  - [ ] Report and block (phase 4) work before any release that includes sharing
- [ ] 4. Feed, follow, search, profiles, kudos, comments, report, block and unblock
  - [x] 4a. Read the feed and climber pages, report, block and unblock (checked on an Android emulator against local Supabase, 2026-12-27; iOS and the live project not checked)
  - [x] 4b. Search, follow and follow requests; private accounts approve followers, public follows are instant and removable (checked on an Android emulator against local Supabase, 2026-12-27; iOS and the live project not checked)
  - [ ] 4c. Kudos and comments
- [ ] 5. Photo picking and upload
- [x] Migration applied to the live project (needs the owner's approval)
- [ ] Someone is named to review reports

---

### Task 23: Regional Crag Info Pages `[Branch: feat/regional-crag-pages]`
**Description:** Turn the overview crag sheet into a full info page for all 31 crags outside Cebu, and add reference walls and routes for 8 of them (SPEC §5.6.1).

**Acceptance criteria:**
- [x] All 31 overview crags open a full-screen page that keeps their existing status, access notes and warnings
- [x] 322 routes across 8 crags show wall, name, grade, length and bolts, with theCrag credited; the other 23 crags say "No route list yet"
- [x] `validate:data` checks `regional-routes.json`; unit and component tests pass
- [x] Cebu data unchanged, and reference routes stay out of ticks *(the Routes tab and search changed in Task 24)*
- [x] Checked on an Android emulator (API 35, Expo Go, 2026-12-26): 9 crags opened, walls, Log visit, YDS grades, both themes
- [ ] Checked on an iPhone, and in Airplane Mode on an installed build
- [ ] **Release gate:** scrape method checked against SPEC §8, theCrag permission received, the developers and groups listed in Task 16 asked about their crags, and data owner (Track A) signed off. README and store listing credit theCrag. Development went ahead on 2026-12-26 by the product owner's decision; do not merge to `main` or release before this is ticked

---

### Task 24: Nationwide Routes Tab `[Branch: feat/regional-crag-pages]`
**Description:** Make the 322 reference routes findable in Routes beside the guidebook routes, organised by grade with no region first (SPEC §5.6.2).

**Acceptance criteria:**
- [x] 572 routes in one list: grade headings when browsing, wall headings for one crag, best match first when searching
- [x] One control row (Crag, Grade, Filters); the crag picker is grouped by island group
- [x] Every route opens the same style of sheet and can be logged; a reference route saves as a personal climb, never a tick
- [x] Guidebook data, ticks, route picker and backups unchanged; tests pass
- [x] Checked on an Android 11 emulator (Expo Go), in both themes and at 1.0, 1.3 and 2.0 text size
- [ ] Checked on iPhone, in Airplane Mode and in an installed build
- [ ] **Release gate:** same as Task 23
