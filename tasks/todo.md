# SugboCrags — Implementation Task List

Tracked against [tasks/plan.md](plan.md) and [SPEC.md](../SPEC.md).

---

## Phase 1: Foundation & Domain Logic

### Task 1: Scaffold Vite + React + TS + Tailwind v4 + Vitest + Vercel Config
**Description:** Initialize the Node/TypeScript project with Vite 6, React 19, Tailwind CSS v4, React Router, Lucide icons, `idb`, `vite-plugin-pwa`, `@fontsource-variable/inter`, `@fontsource/ibm-plex-mono`, Vitest, ESLint, and `vercel.json` (SPA rewrites + SW caching headers). Ensure `CRCC_Cebu_Miniguidebook_2026.pdf` is excluded from build outputs.

**Acceptance criteria:**
- [ ] `npm run dev`, `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build` execute cleanly with zero errors
- [ ] Strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) configured in `tsconfig.json`
- [ ] `vercel.json` includes SPA fallback rewrite and proper `Cache-Control` headers for `/sw.js` and `/manifest.webmanifest`

**Verification:**
- [ ] Build succeeds: `npm run typecheck && npm run build`
- [ ] Manual check: verify `dist/` does not include `CRCC_Cebu_Miniguidebook_2026.pdf`

**Dependencies:** None

**Files likely touched:**
- `package.json`, `tsconfig.json`, `vite.config.ts`, `vercel.json`, `index.html`

**Estimated scope:** Medium (5 files)

---

### Task 2: Build Dataset Index, Schema Validator & Optional theCrag Sync Script
**Description:** Create `src/data/index.ts` exporting typed crags, flattened route/sector lookup maps, and summary stats across all 4 Cebu crags (250 routes / 279 pitches). Write `scripts/validate-data.ts` (wired to `npm run validate:data`) and `scripts/sync-thecrag.ts` (official API non-destructive enrichment contract using `THECRAG_API_KEY`).

**Acceptance criteria:**
- [ ] `npm run validate:data` validates all 4 crag JSON files, 23 sectors, 250 routes, 279 pitches, grade sort indices, and community/map references with 0 errors
- [ ] `src/data/index.ts` exposes `CRAGS`, `ALL_ROUTES`, `getCragById`, `getSectorById`, `getRouteById`, `COMMUNITY`, `GRADE_CHART`, and `CEBU_MAP`
- [ ] `scripts/sync-thecrag.ts` fails gracefully with setup instructions if `THECRAG_API_KEY` is unset and preserves `crcc-2026` fields when merging

**Verification:**
- [ ] Validation passes: `npm run validate:data`
- [ ] Tests pass: `npx vitest run tests/unit/data.test.ts`

**Dependencies:** Task 1

**Files likely touched:**
- `src/data/index.ts`, `scripts/validate-data.ts`, `scripts/sync-thecrag.ts`, `tests/unit/data.test.ts`

**Estimated scope:** Medium (4 files)

---

### Task 3: Implement Pure Domain Engines (Grades, Filters, Seasonality)
**Description:** Build pure, side-effect-free modules in `src/lib/` for grade conversion (`FR`/`YDS`/`UIAA`/`AUS` + all Cebu/Danao slash & uncertain grades), multi-criteria cross-crag route filtering & sorting, and 10°N tropical seasonality/shade readiness helpers.

**Acceptance criteria:**
- [ ] `formatGrade()` accurately converts all 31 AAJ rows plus all 19 Cebu/Danao `specialGrades` (`6b/+`, `7a+/b`, `7c+/8a`, `8?`, `Open`, etc.)
- [ ] `filterRoutes()` supports search text (route name, sector, crag, description, FA), crag filter, grade min/max range, max quickdraws, discipline/multi-pitch, stars, open-project toggle, and tick status
- [ ] `getSeasonStatus()` identifies prime shade/season months for Cantabaco/Mansorela (Mar–Sep), Poog (Oct–Feb), and Danao (Nov–Mar)

**Verification:**
- [ ] Tests pass: `npx vitest run tests/unit/grades.test.ts tests/unit/filters.test.ts tests/unit/seasonality.test.ts`

**Dependencies:** Task 2

**Files likely touched:**
- `src/lib/grades.ts`, `src/lib/filters.ts`, `src/lib/seasonality.ts`, `tests/unit/grades.test.ts`, `tests/unit/filters.test.ts`

**Estimated scope:** Medium (5 files)

---

### Task 4: Implement Local IndexedDB Ticklist Store & JSON Backup Engine
**Description:** Build `src/lib/tick-store.ts` backed by `IndexedDB` (via `idb`, with clean in-memory/localStorage fallback for restricted environments) supporting full tick CRUD, per-pitch multi-pitch ticks, sector/crag progress stats, grade pyramid aggregation, and duplicate-safe JSON export/import.

**Acceptance criteria:**
- [ ] Supports `addTick`, `updateTick`, `deleteTick`, `getAllTicks`, `getTicksByRoute` with `onsight | flash | redpoint | pinkpoint | toprope | project`
- [ ] `computeGradePyramid()` and `computeSectorProgress()` handle multi-pitch & duplicate attempts cleanly (only counting sent styles toward completion)
- [ ] `exportTicksJson()` and `importTicksJson()` validate schema version 1 and deduplicate on import without losing existing ticks

**Verification:**
- [ ] Tests pass: `npx vitest run tests/unit/tick-store.test.ts`

**Dependencies:** Task 2, Task 3

**Files likely touched:**
- `src/lib/tick-store.ts`, `src/hooks/useTicks.ts`, `tests/unit/tick-store.test.ts`

**Estimated scope:** Small (3 files)

---

## Checkpoint 1: Foundation Verified
- [ ] `npm run validate:data` passes (4 crags, 23 sectors, 250 routes, 279 pitches, 0 errors)
- [ ] `npm run typecheck && npm run test && npm run build` all pass cleanly

---

## Phase 2: Design System, Editorial Visuals & Home/Crag Views

### Task 5: Implement Design Tokens, Self-Hosted Fonts, 35mm Grain & App Shell
**Description:** Implement the three-layer CSS tokens (`canopy-dark` default matte basalt/wet-canopy green + `overcast-chalk` midday-sun light theme) from [docs/design-system.md](../docs/design-system.md), import self-hosted Inter Variable & IBM Plex Mono fonts, add the subtle inline SVG 35mm film-grain overlay, preferences hook (`usePreferences`), and responsive App Shell (48px top utility bar with `FR/YDS/UIAA/AUS` switcher, theme toggle, offline indicator + mobile bottom tab bar).

**Acceptance criteria:**
- [ ] Theme switches instantaneously between `canopy-dark` and `overcast-chalk` and persists in `localStorage`
- [ ] Global grade system switcher updates across all routes/pages immediately and persists in `localStorage`
- [ ] Zero external font/CDN network requests; WCAG AA contrast verified in both themes

**Verification:**
- [ ] Build succeeds: `npm run typecheck && npm run build`
- [ ] Manual check: inspect top bar, bottom tab bar, and theme/grade toggles at `390×844` and `1280×800`

**Dependencies:** Task 1

**Files likely touched:**
- `src/styles/tokens.css`, `src/styles/global.css`, `src/hooks/usePreferences.ts`, `src/components/layout/AppShell.tsx`, `src/App.tsx`

**Estimated scope:** Medium (5 files)

---

### Task 6: Generate & Optimize 5 Overcast 35mm Editorial WebP Photographs
**Description:** Generate 5 bespoke heavily-underexposed 35mm overcast wet-tropical-limestone editorial images matching the Ape Bouldering Instagram direction (dark jungle foliage, limestone texture, chalky hands; text-safe for poster headlines) (hero Cebu karst + Cantabaco, Poog, Mansorela, Danao), resize and compress them to lightweight WebP (`~70–130 KB` each) in `public/images/`, and create a reusable `EditorialHero` component with matte vignette framing and subtle metadata spec tags.

**Acceptance criteria:**
- [ ] All 5 WebP assets exist in `public/images/` (`hero-cebu.webp`, `cantabaco.webp`, `poog.webp`, `mansorela.webp`, `danao.webp`), total combined size `< 700 KB`
- [ ] Visual tone is cohesive: dark desaturated foliage and rock close-ups, room for headline text, fine grain
- [ ] `EditorialHero` renders cleanly in both `canopy-dark` and `overcast-chalk` themes without text contrast loss

**Verification:**
- [ ] Command check: verify `public/images/*.webp` file sizes sum to `< 700 KB`
- [ ] Manual check: visually inspect generated images via `read_file`

**Dependencies:** Task 5

**Files likely touched:**
- `public/images/hero-cebu.webp`, `public/images/cantabaco.webp`, `public/images/poog.webp`, `public/images/mansorela.webp`, `public/images/danao.webp`, `src/components/ui/EditorialHero.tsx`

**Estimated scope:** Medium (assets + 1 component)

---

### Task 7: Build Offline Interactive SVG Cebu Island Map & Home Page
**Description:** Build `CebuIslandMap.tsx` (crisp matte vector map of central/north/west Cebu adapted from CRCC 2026 p. 3 + `src/data/cebu-map.json` with clickable pins for Cantabaco, Poog, Mansorela, and Danao) and `HomePage.tsx` featuring the overcast editorial hero, live season-readiness strip ("In Prime Shade Now"), interactive offline map, and asymmetric 4-crag index grid.

**Acceptance criteria:**
- [ ] Tapping/hovering any crag pin on the SVG map highlights its summary card and navigates to `/crags/:cragId`
- [ ] Home page displays total island stats (4 crags, 23 sectors, 250 routes), current-month shade badges, and personal tick progress per crag
- [ ] Works 100% offline with zero external map tile requests

**Verification:**
- [ ] Build succeeds: `npm run typecheck && npm run build`
- [ ] Manual check: verify mobile & desktop layout and map pin interactivity

**Dependencies:** Task 3, Task 4, Task 5, Task 6

**Files likely touched:**
- `src/components/map/CebuIslandMap.tsx`, `src/pages/HomePage.tsx`, `src/components/ui/GradeBadge.tsx`

**Estimated scope:** Small (3 files)

---

### Task 8: Build Crag Dossier Page & Clickable Grade Distribution Chart
**Description:** Build `CragPage.tsx` and `GradeDistributionChart.tsx` presenting each crag's overcast editorial header, technical spec strip (aspect, approach, rock, hardware, GPS + Google Maps link), 12-month seasonality bar, clickable grade distribution chart (clicking a grade bar jumps to filtered routes), Danao coordination / access advisory banner, transit & parking instructions, and sector directory cards.

**Acceptance criteria:**
- [ ] Displays accurate spec metrics, access notes, and offline approach schematics for Cantabaco, Poog, Mansorela, and Danao
- [ ] Clicking any bar on `GradeDistributionChart` filters or navigates directly to routes of that grade in that crag
- [ ] Shows Danao's advance-coordination advisory (`danaoclimbing.org`) prominently on Danao Crag

**Verification:**
- [ ] Tests pass: `npx vitest run tests/components/GradeDistributionChart.test.tsx`
- [ ] Build succeeds: `npm run typecheck && npm run build`

**Dependencies:** Task 7

**Files likely touched:**
- `src/components/routes/GradeDistributionChart.tsx`, `src/components/map/ApproachSketch.tsx`, `src/pages/CragPage.tsx`, `tests/components/GradeDistributionChart.test.tsx`

**Estimated scope:** Medium (4 files)

---

## Checkpoint 2: Visual Identity & Navigation Verified
- [ ] All unit & component tests pass; app builds cleanly
- [ ] Visual review of Home + Crag Dossier on mobile (`390×844`) and desktop (`1280×800`) in both `canopy-dark` and `overcast-chalk`

---

## Phase 3: Interactive SVG Topos, Sector Workspace & Explorer

### Task 9: Author Declarative SVG Topo Geometry for All 12 Guidebook Sectors
**Description:** Create declarative normalized vector wall contours, foliage silhouettes, shared starts, extensions, anchor glyphs, and route paths in `src/data/topos/` for Cantabaco (Areas 0–5, incl. Lower/Upper panels for Areas 1 & 2), Poog (Areas 1–4 + Meteor Wall, incl. Left/Main panels for Area 1), and Mansorela (Main Wall numbered right-to-left `20 ← 1`).

**Acceptance criteria:**
- [ ] Every single one of the 148 CRCC guidebook routes across all 12 sectors has a valid corresponding SVG path entry matched by `topoNumber`
- [ ] Multi-panel sectors (`cantabaco-area-1`, `cantabaco-area-2`, `poog-area-1`) define clean panel assignments (`lower`/`upper`, `left`/`main`)
- [ ] `validate-data.ts` extended to verify 100% 1:1 coverage between CRCC routes and SVG topo paths

**Verification:**
- [ ] Validation passes: `npm run validate:data`

**Dependencies:** Task 2

**Files likely touched:**
- `src/data/topos/types.ts`, `src/data/topos/cantabaco-topos.ts`, `src/data/topos/poog-topos.ts`, `src/data/topos/mansorela-topos.ts`, `src/data/topos/index.ts`

**Estimated scope:** Medium (5 files)

---

### Task 10: Build Interactive `SectorTopoCanvas` & Sector Workspace Page
**Description:** Build `SectorTopoCanvas.tsx` (zoom controls `1x/1.5x/2.25x`, drag pan, fullscreen expand, panel switcher, `18px` touch hit-targets, synchronized active-route highlighting, sent/project visual indicators) and `SectorPage.tsx` pairing the sticky topo (on CRCC sectors) with the synchronized route manifest table (including Danao's star ratings, lengths, 70m/80m rope warnings, descriptions, equippers, and first ascents).

**Acceptance criteria:**
- [ ] Tapping a route line on the SVG highlights the line, dims others, highlights & scrolls to the matching route row, and shows a quick-action summary strip
- [ ] Mansorela renders clearly labeled right-to-left numbering (`20 ← 1`); Cantabaco Areas 1–2 and Poog Area 1 switch panels smoothly
- [ ] Danao sectors display rich expandable route manifests with prominent `ROPE ADVISORY` badges whenever `ropeWarning` is present

**Verification:**
- [ ] Tests pass: `npx vitest run tests/components/SectorTopoCanvas.test.tsx`
- [ ] Build succeeds: `npm run typecheck && npm run build`

**Dependencies:** Task 8, Task 9

**Files likely touched:**
- `src/components/topo/SectorTopoCanvas.tsx`, `src/components/routes/RouteRow.tsx`, `src/pages/SectorPage.tsx`, `tests/components/SectorTopoCanvas.test.tsx`

**Estimated scope:** Medium (4 files)

---

### Task 11: Build Island-Wide Route Explorer & Multi-Filter Page
**Description:** Build `RoutesExplorerPage.tsx` and `RouteFilterBar.tsx` enabling instant search and multi-filtering across all 250 Cebu routes (text query, crag selector, grade min/max range, max quickdraws, multi-pitch only, open projects, star minimum, and unticked/sent/project filter) with sortable tabular columns.

**Acceptance criteria:**
- [ ] Filtering across all 250 routes responds instantaneously (`< 50ms`) with live match count and URL query-param persistence (deep-linkable filters!)
- [ ] Supports one-tap reset and displays grade values in the user's currently selected global grade system
- [ ] Clicking any route opens its detail/tick drawer or jumps directly to its sector topo

**Verification:**
- [ ] Tests pass: `npx vitest run tests/components/RouteFilterBar.test.tsx`
- [ ] Build succeeds: `npm run typecheck && npm run build`

**Dependencies:** Task 3, Task 4, Task 10

**Files likely touched:**
- `src/components/routes/RouteFilterBar.tsx`, `src/pages/RoutesExplorerPage.tsx`, `tests/components/RouteFilterBar.test.tsx`

**Estimated scope:** Small (3 files)

---

## Checkpoint 3: Core Crag Experience Verified
- [ ] All unit & component tests pass; zero TypeScript/ESLint errors
- [ ] Manual check of Cantabaco Area 5 (30-route SVG zoom), Poog Area 1 (Left/Main), Mansorela (R→L), Danao (rope advisories & descriptions), and cross-crag search

---

## Phase 4: Ticklist UI, Field Guide & Offline PWA Verification

### Task 12: Build Route Detail Sheet, Quick-Tick Drawer & Logbook Page
**Description:** Build `RouteDetailSheet.tsx` (full route specs, multi-pitch breakdown table, Danao description/FA/equipper, quick-tick logger for `Onsight`/`Flash`/`Redpoint`/`Pinkpoint`/`Toprope`/`Project`, personal stars & private beta notes) and `LogbookPage.tsx` (sent history, active projects list, horizontal matte Grade Pyramid chart, per-crag completion bars, and JSON Export/Import backup modal).

**Acceptance criteria:**
- [ ] Logging, editing, or deleting a tick immediately updates sector progress bars, topo indicators, and the Grade Pyramid
- [ ] Multi-pitch routes allow logging either the full line or individual pitches (e.g., `P1`, `P2`)
- [ ] Export downloads a valid `sugbocrags-ticks-YYYY-MM-DD.json` file; Import merges cleanly with duplicate prevention and summary feedback

**Verification:**
- [ ] Tests pass: `npx vitest run tests/components/LogbookPage.test.tsx`
- [ ] Build succeeds: `npm run typecheck && npm run build`

**Dependencies:** Task 4, Task 10

**Files likely touched:**
- `src/components/ticks/RouteDetailSheet.tsx`, `src/components/ticks/GradePyramid.tsx`, `src/components/ticks/BackupModal.tsx`, `src/pages/LogbookPage.tsx`, `tests/components/LogbookPage.test.tsx`

**Estimated scope:** Medium (5 files)

---

### Task 13: Build Offline Field Guide Page (Emergency, Anchors, AAJ Converter, Logistics, CRCC)
**Description:** Build `FieldGuidePage.tsx` organizing all offline crag-day utilities into clean tabs: (1) **Emergency & Safety** (one-tap `tel:` dial cards for Brgy. Cantabaco, Toledo Gen Hospital, Day/Night ambulance, CRCC leads, Safety First, Crag Ethics, custom matte SVG diagrams for Maillon-and-Ring & Sling-and-Ring top anchors, Bad Bolt report action), (2) **Grade Converter** (interactive AAJ chart + quick calculator), (3) **Trip Logistics & Notable Places** (Cebu transit, airport fares, coffee/food/guesthouses/ATM with one-tap Google Maps links), (3b) **Local Gyms** (from `src/data/gyms.json`: name, area, status badge `OPEN` / `COMING SOON` / `UNVERIFIED`, Maps + Instagram/website links; rainy-day fallback), and (4) **Community & Support** (*Padayon* dedication, CRCC BPI/GCash/PayPal one-tap copy buttons).

**Acceptance criteria:**
- [ ] Every phone number from CRCC 2026 p. 2 renders as an accessible `tel:` link; blank Barangay entries clearly show `VERIFY LOCALLY`
- [ ] Custom matte vector diagrams illustrate Maillon-and-Ring and Sling-and-Ring top-anchor setups cleanly in both themes
- [ ] One-tap copy works offline for BPI, GCash, and PayPal donation channels with confirmation toast
- [ ] Gyms list renders every entry in `gyms.json`; non-`open` gyms show their status badge

**Verification:**
- [ ] Tests pass: `npx vitest run tests/components/FieldGuidePage.test.tsx`
- [ ] Build succeeds: `npm run typecheck && npm run build`

**Dependencies:** Task 3, Task 5

**Files likely touched:**
- `src/components/field/TopAnchorDiagrams.tsx`, `src/components/field/GradeConverter.tsx`, `src/pages/FieldGuidePage.tsx`, `tests/components/FieldGuidePage.test.tsx`

**Estimated scope:** Medium (4 files)

---

### Task 14: Configure PWA Precaching, Monochrome Icons & Offline E2E Verification
**Description:** Generate matte monochrome PWA icons (`192`, `512`, `maskable`, `apple-touch-icon`), finalize Workbox `vite-plugin-pwa` manifest & precache glob patterns (verifying total precache `< 3.0 MB`), add `useOfflineStatus` indicator (`OFFLINE READY` / `OFFLINE MODE`), and write Playwright E2E test (`tests/e2e/offline-pwa.spec.ts`) verifying full app navigation, SVG topo interaction, and tick logging while `offline: true`.

**Acceptance criteria:**
- [ ] `npm run build` outputs valid `dist/sw.js` and `dist/manifest.webmanifest` with total precache `< 3.0 MB`
- [ ] Playwright E2E passes in `offline: true` mode after initial load: Home → Cantabaco → Area 5 SVG Topo → Log Tick → Reload Offline → Tick Persists → Field Guide Emergency Sheet, with zero console errors
- [ ] Zero broken assets or layout overflow on mobile (`390×844`) and desktop (`1280×800`)

**Verification:**
- [ ] Full validation & build: `npm run validate:data && npm run typecheck && npm run lint && npm run test && npm run build`
- [ ] E2E offline suite: `npm run test:e2e`

**Dependencies:** Task 11, Task 12, Task 13

**Files likely touched:**
- `public/icons/*`, `src/hooks/useOfflineStatus.ts`, `vite.config.ts`, `playwright.config.ts`, `tests/e2e/offline-pwa.spec.ts`

**Estimated scope:** Medium (5 files)

---

## Checkpoint 4: Launch Ready
- [ ] All unit, component, and Playwright offline E2E tests pass
- [ ] Total PWA precache `< 3.0 MB` verified from `vite build` manifest output
- [ ] Ready for `vercel` deploy and final human walkthrough
