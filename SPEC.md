# Technical Specification: SugboCrags

**Version:** 1.1 (Approved)  
**Intent Source:** [docs/intent/sugbocrags.md](docs/intent/sugbocrags.md)  
**Capability Map:** [CAPABILITY-MAP.md](CAPABILITY-MAP.md)  
**Design System:** [docs/design-system.md](docs/design-system.md)  
**Deployment Target:** Vercel (static SPA + PWA)

---

## Surfaced Assumptions

Before any implementation begins, please verify these assumptions (correct anything that does not match your intent):

1. **Web App First (PWA):** Delivered as a mobile-first responsive web app installable via *"Add to Home Screen"* on iOS/Android; no App Store or Play Store wrapper in v1.
2. **Modern Browsers Only:** Targets evergreen Chromium, Safari (iOS 16+), and Firefox; no legacy browser polyfills.
3. **Zero Backend / Local-First Storage:** All user state (ticks, projects, notes, preferred grade system, theme) lives on-device in `IndexedDB` (with clean JSON export/import backup). Clearing browser site data without a backup clears local ticks.
4. **CRCC 2026 Precedence:** For Cantabaco, Poog, and Mansorela, `CRCC_Cebu_Miniguidebook_2026.pdf` is authoritative for route names, sector numbering, French grades, and quickdraw counts. Optional theCrag API sync enriches metadata (`description`, `lengthMeters`, `firstAscent`, `theCragRouteId`) without overwriting CRCC 2026 core fields.
5. **No Raw PDF Asset Extraction:** Sector topos and maps are redrawn as clean custom SVG geometry rather than extracting watermarked/copy-restricted images from the 27.8 MB PDF.
6. **Self-Hosted Fonts:** Typography (`Inter` / `IBM Plex Mono` or `Instrument Sans` / `JetBrains Mono`) is bundled via `@fontsource` so the app renders identically offline with zero external CDN requests.

---

## 1. Objective

Build **SugboCrags**, a free, non-commercial, offline-first digital climbing guidebook and personal logbook covering all documented outdoor climbing crags in Cebu, Philippines:

- **Full Verified Dataset Coverage (250 route entries / 279 individual pitches & variants across 4 crags and 23 sectors):**
  - **Cantabaco** (Toledo City) — 6 sectors (Areas 0–5, incl. Multi-pitch Areas 1–2), 89 route lines (106 pitches/variants), grades `4`–`8b+` *(CRCC 2026)*.
  - **Poog** (Toledo City) — 5 sectors (Cotton Tree Wall, Beginner's Wall, Candy Crush Wall, Captain's Wall, Meteor Wall), 39 routes, grades `5a`–`7b/+` *(CRCC 2026)*.
  - **Mansorela** (Sitio Mapa, Brgy. Tagbao) — Main Wall (right-to-left numbering), 20 route lines (31 pitches, incl. 8-pitch *Kalandrakas*), grades `6b+`–`8a+` + open projects *(CRCC 2026)*.
  - **Danao Crag** (Brgys. Togonon & Ibo, Danao City) — 11 sectors (Lower/Upper Monkey Wall, Fury Road Wall, Lower/Upper Tookay, Pocket Wall, Tago Tower, Dihedral Wall, Cito's Garden, Sikwate Tower, Crystal Wall), 102 route lines (103 pitches, incl. 2-pitch *The King of Danao* and *Quixotic* `8c`), star ratings, lengths, 70m/80m rope warnings, descriptions, equippers & first ascents *(Danao Routes official sheet + CRCC 2026 transit + `danaoclimbing.org` access advisory)*.
- **Local Indoor Gyms:** Cebu climbing gyms in `src/data/gyms.json` (Rock On Boulder Gym, Ape Bouldering Gym *(coming soon)*, Habagat Sports Climbing Gym at Metrosports), each with a status badge and public sources. No hours or prices (they go stale); link out to the gym instead.
- **Editorial Visual Atmosphere:** 5 dark, desaturated jungle-foliage and limestone-texture images (hero + 4 crag headers, optimized WebP ~80–120 KB each, precached offline) used as poster backgrounds, matching the Ape Bouldering Instagram direction (docs/design-system.md).

### Primary User Journeys
1. **Trip Planning (Online / Desktop or Mobile):** Explore Cebu crags on the Cebu SVG map, check seasonality/aspect shade windows (Mar–Sep S/SE vs. Oct–Feb N vs. Nov–Mar Danao), filter routes across Cebu by target grade & quickdraw count, inspect transit/parking/guesthouses/coffee spots.
2. **At the Crag (Offline / Airplane Mode on Mobile):** Open the installed PWA with zero signal, switch to Cantabaco Area 5 or Poog Area 2, tap numbered lines on the interactive SVG topo to check draws (`14+anchor`), shared starts, extensions, and pitch breakdowns, toggle grade scale (`FR` ↔ `YDS`), and log an `Onsight` / `Redpoint` / `Project` with private beta notes.
3. **Safety & Community Stewardship (Offline):** One-tap access to the Emergency Quick-Sheet (`tel:` dial links for Brgy. Cantabaco, Toledo Gen Hospital, Day/Night ambulance, CRCC leads), maillon-and-ring / sling-and-ring top-anchor inspection guide, crag ethics, bad-bolt reporting, and CRCC donation channels.

---

## 2. Tech Stack

| Layer | Choice | Version | Rationale |
|---|---|---|---|
| Build & Dev | **Vite** | `^6.x` | Instant HMR, fast static bundle, best-in-class PWA plugin ecosystem |
| UI Framework | **React** + **TypeScript** | `^19.x` / `^5.7` | Strict typing for route schemas, clean declarative SVG components |
| Routing | **React Router** (`HashRouter` or SPA `BrowserRouter` with fallback) | `^7.x` | Clean deep-linking (`/crags/cantabaco/cantabaco-area-5`) that works reliably offline on any static host |
| Styling | **Tailwind CSS** | `^4.x` | CSS-first `@theme` mapped cleanly to our three-layer design tokens |
| Icons | **Lucide React** | `^0.475+` | Thin-stroke (`1.5px`) white line icons, poster style |
| Offline / PWA | **`vite-plugin-pwa`** (Workbox `generateSW`) | `^0.21+` | Automatic precaching of app shell, bundled JSON, SVG topos, and self-hosted fonts |
| Local Persistence | **`idb`** (tiny IndexedDB wrapper) + `localStorage` for prefs | `^8.x` | Durable offline ticklist storage without 5 MB quota risks; easy JSON export/import |
| Fonts | **`@fontsource-variable/inter`** + **`@fontsource/ibm-plex-mono`** | latest | 100% offline self-hosted grotesque sans + technical tabular monospace |
| Testing | **Vitest** + **React Testing Library** + **Playwright** | latest | Fast unit/integration tests + real browser offline PWA verification |
| Hosting | **Vercel** (`vercel.json` SPA rewrites + SW headers) | Free tier | Instant global CDN, zero-config Vite deployment, clean `/crags/:id` SPA routes |

---

## 3. Commands

Full executable commands to be wired into `package.json`:

```bash
# Development server (local network exposed for phone testing)
npm run dev -- --host

# Type-check without emitting
npm run typecheck          # tsc --noEmit

# Lint & format check
npm run lint               # eslint . --max-warnings=0

# Validate all bundled crag/route/grade JSON files against schema & invariants
npm run validate:data      # tsx scripts/validate-data.ts

# Optional: Enrich bundled JSON from official theCrag API (requires THECRAG_API_KEY env)
npm run sync:thecrag       # tsx scripts/sync-thecrag.ts

# Unit & component test suite
npm run test               # vitest run
npm run test:watch         # vitest

# End-to-end tests (including offline airplane-mode PWA check)
npm run test:e2e           # playwright test

# Production build & local PWA preview
npm run build              # npm run validate:data && tsc -b && vite build
npm run preview            # vite preview --port 4173
```

---

## 4. Project Structure

```text
sugboCrags/
├── CRCC_Cebu_Miniguidebook_2026.pdf   # Reference source (excluded from dist/ build)
├── CAPABILITY-MAP.md                  # Module boundary & build-order index
├── SPEC.md                            # This technical specification
├── docs/
│   ├── intent/
│   │   └── sugbocrags.md              # Confirmed Statement of Intent
│   └── design-system.md               # Three-layer tokens & black-poster aesthetic spec
├── scripts/
│   ├── validate-data.ts               # Schema, duplicate ID, & grade-index integrity checks
│   └── sync-thecrag.ts                # Optional official theCrag API merge script (non-destructive)
├── vercel.json                        # SPA rewrite rules + Service Worker no-cache headers
├── public/
│   ├── manifest.webmanifest           # Generated/configured via vite-plugin-pwa
│   ├── images/                        # 5 optimized overcast 35mm WebP hero/crag editorial photos
│   └── icons/                         # Matte monochrome PWA app icons (192, 512, maskable)
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── styles/
│   │   ├── tokens.css                 # Primitive → Semantic → Component CSS variables
│   │   └── global.css                 # Tailwind v4 entry, 35mm grain overlay, tabular utils
│   ├── data/
│   │   ├── schema.ts                  # Canonical TypeScript data interfaces
│   │   ├── index.ts                   # Typed dataset loader & derived selectors
│   │   ├── community.json             # CRCC contacts, safety, ethics, places, donations
│   │   ├── gyms.json                  # Cebu indoor climbing gyms (status + sources)
│   │   ├── grade-conversion.json      # AAJ International Grade Chart + Cebu slash grades
│   │   ├── cebu-map.json              # Offline Cebu SVG map landmarks & crag pins
│   │   ├── crags/
│   │   │   ├── cantabaco.json
│   │   │   ├── poog.json
│   │   │   ├── mansorela.json
│   │   │   └── danao.json
│   │   └── topos/                     # Normalized 0..100 vector wall profiles & route paths
│   │       ├── cantabaco-topos.ts
│   │       ├── poog-topos.ts
│   │       └── mansorela-topos.ts
│   ├── lib/
│   │   ├── grades.ts                  # FR ↔ YDS / UIAA / AUS conversion & sort helpers
│   │   ├── filters.ts                 # Pure cross-crag route search & filter engine
│   │   ├── tick-store.ts              # IndexedDB ticklist CRUD, pyramid stats, JSON export/import
│   │   └── seasonality.ts             # Current-month shade/season readiness helper
│   ├── hooks/
│   │   ├── useTicks.ts
│   │   ├── usePreferences.ts          # Grade system + theme (canopy-dark / overcast-chalk)
│   │   └── useOfflineStatus.ts
│   ├── components/
│   │   ├── ui/                        # Token-driven primitives (Badge, Sheet, Tabs, Switch)
│   │   ├── layout/                    # Top utility bar, mobile bottom tab bar, offline pill
│   │   ├── map/                       # Interactive offline Cebu SVG map & approach sketches
│   │   ├── topo/                      # Interactive SVG sector topo canvas (tap/hover/zoom)
│   │   ├── routes/                    # Route table/cards, filter bar, grade distribution chart
│   │   ├── ticks/                     # Tick log drawer, grade pyramid chart, backup modal
│   │   └── field/                     # Emergency sheet, top-anchor SVG guide, AAJ converter
│   └── pages/
│       ├── HomePage.tsx               # Overcast Cebu hero, offline map, crag overview grid
│       ├── CragPage.tsx               # Crag dossier: conditions, grade chart, sectors, access
│       ├── SectorPage.tsx             # Interactive SVG topo + synchronized route table
│       ├── RoutesExplorerPage.tsx     # Island-wide search & multi-filter across all Cebu routes
│       ├── LogbookPage.tsx            # Personal ticklist, projects, grade pyramid, export/import
│       └── FieldGuidePage.tsx         # Emergency quick-dial, safety, ethics, places, AAJ chart, CRCC support
└── tests/
    ├── unit/                          # grades.test.ts, filters.test.ts, tick-store.test.ts, data.test.ts
    ├── components/                    # SectorTopo.test.tsx, RouteFilter.test.tsx
    └── e2e/                           # offline-pwa.spec.ts
```

---

## 5. Key Architectural Designs

### 5.1 Interactive SVG Sector Topo Architecture
Every sector in Cantabaco (6), Poog (5), and Mansorela (1) gets a declarative vector specification in `src/data/topos/*.ts`:
- **Coordinate System:** Normalized `viewBox="0 0 1000 620"` (single panel) or dual-panel toggle/split (`lower` / `upper` for Cantabaco Areas 1–2 multi-pitch; `left` / `main` for Poog Area 1 Cotton Tree Wall).
- **Visual Layers (back to front):**
  1. Matte atmospheric rock face silhouette & subtle contour hatching lines (inspired by topographic maps & limestone strata, zero busy clipart).
  2. Subtle foliage edge markers (deep dark forest green `#1F2E24`, low opacity).
  3. Route paths (`<path>` dashed or crisp thin `2px` hairline vectors with generous `18px` invisible touch hit-target paths so thumbs at the crag can tap effortlessly!).
  4. Shared-start junction nodes, extension continuation arrows, and top-anchor `× ×` glyphs.
  5. Numbered route pills anchored cleanly along the base line — preserving **left-to-right** order on Cantabaco & Poog and **right-to-left (`20 ← 1`)** order on Mansorela!
- **Synchronized Interaction:**
  - Tapping/hovering a route line on the SVG highlights the line in crisp bone-chalk (`--topo-line-active`), dims non-selected lines to `35%`, scrolls to / highlights the matching row in the route list, and opens a compact bottom strip showing `Name · Grade · Draws · Quick-Tick`.
  - Ticked routes display a subtle muted moss-sage completion marker (`✓`) on their topo pill; active `Project` routes display an understated amber-clay ring.
  - Supports pinch/button zoom (`1x`, `1.5x`, `2.25x`) and drag-pan for dense walls like Cantabaco Area 5 (30 routes) and Mansorela (20 routes).

### 5.2 Official theCrag API Sync Script (`scripts/sync-thecrag.ts`)
- **ToS & Safety Compliant:** Uses ONLY the official theCrag API (`THECRAG_API_KEY` environment variable provided by the user, respecting rate limits and attribution). Never scrapes HTML or bypasses anti-bot/Cloudflare protections.
- **Non-Destructive Merge Contract:**
  - For crags with `dataCompleteness: "full-guidebook"` (`cantabaco`, `poog`, `mansorela`), the script **never overwrites** `name`, `topoNumber`, `gradeFr`, `quickdraws`, `quickdrawsDisplay`, or `pitches` sourced from `crcc-2026`. It only fills optional enrichment fields (`description`, `lengthMeters`, `firstAscent`, `theCragRouteId`) matched by normalized route name + sector.
  - For `overview-plus-sync-ready` crags (`danao`, `dreamland-boulders`, or newly discovered Cebu child areas on theCrag), the script populates/updates sectors and routes tagged with `sources: ["thecrag-api"]`, then runs `validate-data.ts` before writing JSON.

### 5.3 Offline-First PWA Caching Strategy
- **Precache Everything Critical:** Workbox `generateSW` precaches `index.html`, JS/CSS bundles (which inline all Cebu JSON datasets & SVG topo geometry), self-hosted `@fontsource` WOFF2 subsets, and icons.
- **Target Cache Footprint:** `< 2.0 MB` total precache (contrast with 27.8 MB PDF!) — installs in ~2 seconds on Philippine mobile 4G before leaving Cebu City.
- **No Network Dependency at Runtime:** Zero runtime calls to external APIs, Google Fonts, or map tile servers. External links (Google Maps GPS pins, `danaoclimbing.org`, `ceburockclimbing.org`, `thecrag.com`) degrade gracefully when offline with a subtle `"Requires signal"` micro-hint.
- **Offline Indicator:** Subtle status indicator in the top utility bar (`OFFLINE READY` once service worker is active; `OFFLINE MODE` pill when `navigator.onLine === false`).

### 5.4 Local Ticklist & Backup Contract
- Stored in `IndexedDB` (`sugbocrags-db`, store `ticks`, indexed by `routeId`, `style`, `dateIso`).
- Supports logging multiple ascents per route (or per pitch on multi-pitch climbs like *Kalipay P2* or *No Place Like 'Haven' P1*).
- **Derived Analytics:**
  - Sector & crag progress (`Sent / Total established routes`, excluding Open projects unless sent).
  - Personal Grade Pyramid (horizontal matte bar chart grouped by user's selected grade scale, segmented by Onsight / Flash / Redpoint).
  - **Backup/Restore:** One-tap `Export JSON` (`sugbocrags-ticks-YYYY-MM-DD.json`) and `Import JSON` with merge/deduplicate preview so switching phones never loses send history.

---

## 6. Code Style

- **TypeScript Strict Mode:** `strict: true`, `noUncheckedIndexedAccess: true`, zero `any`.
- **Pure Domain Logic:** Keep grade conversion, filtering, and analytics as pure functions in `src/lib/` completely decoupled from React state so they are trivially unit-tested.
- **Token-Only Styling:** Never hardcode hex values in components; always reference semantic CSS variables / Tailwind theme tokens from `src/styles/tokens.css`.
- **Example Pattern (`src/lib/grades.ts`):**

```ts
import gradeChart from '../data/grade-conversion.json';
import type { GradeSystem } from '../data/schema';

export function formatGrade(gradeFr: string, system: GradeSystem): string {
  if (system === 'FR' || gradeFr === 'Open' || gradeFr === '-') {
    return gradeFr;
  }
  const special = gradeChart.specialGrades[gradeFr as keyof typeof gradeChart.specialGrades];
  if (special) {
    return special[system.toLowerCase() as 'yds' | 'uiaa' | 'aus'] ?? gradeFr;
  }
  const row = gradeChart.rows.find((entry) => entry.fr === gradeFr);
  if (!row) return gradeFr;
  return row[system.toLowerCase() as 'yds' | 'uiaa' | 'aus'] ?? gradeFr;
}
```

---

## 7. Testing Strategy

| Level | Tool | Scope | Target |
|---|---|---|---|
| **Data Integrity** | `scripts/validate-data.ts` + Vitest | Every JSON file in `src/data/`: unique IDs, valid `gradeSortIndex`, pitch count accuracy, contiguous `topoNumber`, no orphan crag/sector refs | 100% pass gated on every build |
| **Unit Tests** | Vitest (`tests/unit/`) | `grades.ts` (all AAJ rows + Cebu slash/project grades), `filters.ts`, `seasonality.ts`, `tick-store.ts` (CRUD, pyramid calc, export/import merge) | ≥ 90% branch coverage on `src/lib/` |
| **Component Tests** | Vitest + React Testing Library | Interactive SVG topo route selection, multi-panel switch, grade system toggle, route filter bar, emergency call links | All critical interactive states |
| **E2E & Offline PWA** | Playwright (`tests/e2e/`) | Load app, wait for Service Worker activation, flip browser context `offline: true`, navigate Crag → Sector → SVG Topo → log tick → reload offline → verify tick & topo still render with zero console errors | Pass on mobile (`390×844`) & desktop (`1280×800`) |

---

## 8. Boundaries

- **Always do:**
  - Run `npm run validate:data`, `npm run typecheck`, and `npm run test` before considering any implementation slice complete.
  - Preserve CRCC 2026 attribution, safety disclaimers, and exact emergency numbers.
  - Enforce WCAG AA contrast (`≥ 4.5:1` body text, `≥ 3:1` UI graphics/topo lines) in both `canopy-dark` and `overcast-chalk` themes.
  - Keep touch targets `≥ 44×44px` on mobile for crag-side usability with chalky fingers.
- **Ask first:**
  - Adding any new third-party runtime dependency beyond the stack listed in Section 2.
  - Modifying the canonical `Route` / `Crag` / `TickEntry` JSON schemas after v1 launch (breaking local backups).
  - Adding any backend service, analytics tracker, or external network call.
- **Never do:**
  - Commit API keys (`THECRAG_API_KEY`) or secrets to git.
  - Bundle `CRCC_Cebu_Miniguidebook_2026.pdf` (27.8 MB) or ripped/watermarked PDF pages into `public/` or `dist/`.
  - Bypass CAPTCHAs, Cloudflare challenges, or anti-bot restrictions on theCrag or any third-party site.
  - Fabricate unverified route names, bolt counts, or GPS pins for crags whose full catalogs are not yet verified.

---

## 9. Success Criteria

1. **Offline Completeness:** After a single initial load, enabling Airplane Mode / Playwright `offline: true` allows browsing all 4 Cebu crags, all 250 routes / 279 pitches, interactive SVG topos for Cantabaco/Poog/Mansorela (12 sectors), rich Danao sector manifests (11 sectors with descriptions/stars/rope warnings), 5 overcast editorial WebP headers, offline Cebu map, AAJ grade converter, safety/emergency sheet, and full local ticklist CRUD with zero failed resource errors.
2. **Performance & Footprint:** Total PWA precache size `< 3.0 MB` (including 5 optimized WebP editorial images + self-hosted fonts); Lighthouse PWA & Accessibility scores `≥ 95`; cross-crag filter updates in `< 50ms`.
3. **Data Fidelity:** 100% of routes, multi-pitch breakdowns, quickdraw counts, grades, emergency contacts, transport notes, notable places, and CRCC donation channels from `CRCC_Cebu_Miniguidebook_2026.pdf` and the official Danao Routes sheet pass automated validation.
4. **Visual Craft:** Matches the Ape Bouldering Instagram look (black poster layouts, heavy white uppercase headlines, single safety-orange accent, dark jungle/rock imagery) in both dark default and quiet overcast-chalk daylight mode.

---

## 10. Resolved Decisions (Formerly Open Questions)

1. **Editorial Photography:** Approved — generate 5 heavily-underexposed 35mm overcast wet-tropical-limestone editorial WebP images (`hero-cebu`, `cantabaco`, `poog`, `mansorela`, `danao`) precached offline alongside matte SVG topos and typography.
2. **Crag Scope & Danao Data:** Dreamland Boulders removed; Danao Crag fully populated with all 102 routes across 11 sectors from the official Danao Routes spreadsheet (`1bORZEXYr2gu10n5PO2fWr0J0ofkeTBya-VGCzgLmE4I`), while retaining `scripts/sync-thecrag.ts` for optional future enrichment.
3. **Hosting Target:** **Vercel** (`vercel.json` with SPA rewrite and Service Worker caching headers).
