# Technical Specification: SugboCrags (Android + iOS Mobile App)

**Version:** 3.0 (React Native + Expo, Android + iOS, All-Philippines Guidebook + Social Logbook MVP, Docs-First)  
**Intent Source:** [docs/intent/sugbocrags.md](docs/intent/sugbocrags.md)  
**Capability Map:** [CAPABILITY-MAP.md](CAPABILITY-MAP.md)  
**Design System:** [docs/design-system.md](docs/design-system.md)  
**Mobile Screen Plan & Figma:** [docs/design-plan.md](docs/design-plan.md)  
**Social Backend Schema (Advance):** [docs/social-schema.md](docs/social-schema.md)  
**Social Frontend MVP Spec:** [docs/social-frontend-spec.md](docs/social-frontend-spec.md)  
**Agent Rules (Docs-First):** [CLAUDE.md](CLAUDE.md) · [GEMINI.md](GEMINI.md)  
**Distribution Target:** Android — Google Play Store (signed `.aab` via EAS Build) + internal `.apk` testing; iOS — Apple App Store (EAS Build + EAS Submit) + TestFlight testing  

---

## Surfaced Assumptions

Before scaffolding begins, verify these assumptions:

1. **Native Mobile (React Native + Expo), Android and iOS:** One React Native + Expo (TypeScript) codebase ships to both Google Play and the Apple App Store. Package/bundle ID `com.sugbocrags.app` on both. Both platforms are v1 release targets; Android remains the primary test device because it is the most common phone at Cebu crags.
2. **Android Minimum & Target SDK:** `minSdkVersion: 24` (Android 7.0+, covers >98% of active Android devices in the Philippines), `targetSdkVersion: 35` / `compileSdkVersion: 36` (Play Store compliant with `edgeToEdgeEnabled: true`).
3. **iOS Minimum & Devices:** iOS 16.4+ (Expo SDK 58 minimum), iPhone only (`supportsTablet: false`), portrait only. iOS builds run on EAS cloud Macs, so no local Mac is required; testing via TestFlight or an EAS development build.
4. **Offline-First Core + Prototype Cloud Layer:** Guidebook data, SVG topos, and personal outdoor/indoor logging stay 100% offline-first in on-device `expo-sqlite` (`sugbocrags.db`). With the Supabase environment variables unset the app makes no network calls. With them set, live email sign-in, sign-out, account deletion, the profile and opt-in sharing of logs reach the backend (§5.11). Signed out, the Feed and Profile show only the user's own local logs; signed in, the Feed also shows other climbers' posts (public, and followers ones from those followed), with report and block. Signed-in climbers can also search for and follow each other. Kudos, comments, photo uploads and cross-device sync are planned (`docs/social-schema.md`) and must not be described as working. `docs/privacy-policy.md`, Google Play Data Safety, and App Store Privacy Labels must be re-checked before shipping live social features.
5. **Minimal Permissions:** No GPS/location, contacts, or `CALL_PHONE` permissions required on either platform, and `app.json` Android permissions remain empty `[]` until live photo uploads are implemented. Emergency phone numbers open the system dialer (`Linking.openURL('tel:...')`), GPS pins open the platform maps app (`geo:` on Android, `https://maps.apple.com/?q=...` on iOS, Google Maps URL as fallback), and JSON backup uses each platform's native Share Sheet and file picker (`expo-sharing` / `expo-document-picker`). System photo picker permissions will be evaluated only when live photo uploads are wired.
6. **Typed Theme Tokens (`src/theme/tokens.ts`):** Use strict TypeScript three-layer theme tokens + React Native `StyleSheet` so the Ape Bouldering black-poster + safety-orange tokens plug directly into both native Views and `react-native-svg` props with zero Metro/Tailwind-v4 fragility.
7. **Data Source Precedence:** `CRCC_Cebu_Miniguidebook_2026.pdf` is authoritative for Cantabaco, Poog, and Mansorela; the official Danao Routes Google Sheet is authoritative for Danao Crag; `gyms.json` and `philippines.json` follow source-backed directory rules; optional `scripts/sync-thecrag.ts` performs non-destructive official API metadata enrichment only.

---

## 1. Objective

Build **SugboCrags**, a free, non-commercial, offline-first Android and iOS climbing guidebook and **Strava-style social logbook** covering **all Philippine climbing crags and indoor gyms** (Luzon, Visayas, and Mindanao), launching with **Cebu** as the complete flagship dataset (**250 routes / 279 pitches across 23 sectors**), indoor gyms, and a nationwide Philippines directory (`philippines.json`, `ph-map.json`) engineered to onboard full route/topo datasets for every Philippine crag incrementally:

- **Cebu Flagship Crags (Full v1 Route + Topo Datasets):**
  - **Cantabaco** (Toledo City) — 6 sectors (Areas 0–5, incl. Multi-pitch Areas 1–2), **89 route lines (106 pitches/variants)**, grades `4`–`8b+` *(CRCC 2026)*.
  - **Poog** (Toledo City) — 5 sectors (Cotton Tree Wall, Beginner's Wall, Candy Crush Wall, Captain's Wall, Meteor Wall), **39 routes**, grades `5a`–`7b/+` *(CRCC 2026)*.
  - **Mansorela** (Sitio Mapa, Brgy. Tagbao) — Main Wall (right-to-left numbering `20 ← 1`), **20 route lines (31 pitches, incl. 8-pitch *Kalandrakas*)**, grades `6b+`–`8a+` + open projects *(CRCC 2026)*.
  - **Danao Crag** (Brgys. Togonon & Ibo, Danao City) — 11 sectors (Lower/Upper Monkey Wall, Fury Road Wall, Lower/Upper Tookay, Pocket Wall, Tago Tower, Dihedral Wall, Cito's Garden, Sikwate Tower, Crystal Wall), **102 route lines (103 pitches, incl. 2-pitch *The King of Danao* and *Quixotic* `8c`)**, star ratings, lengths, 70m/80m rope warnings, descriptions, equippers & first ascents *(Official Danao Routes Sheet + CRCC 2026 transit + `danaoclimbing.org` access advisory)*.
- **All Other Philippine Crags (`src/data/philippines.json` → `src/data/crags/<crag-id>.json`):**
  - 31 crags, 34 gyms, and 5 guidebooks outside the full Cebu datasets (`philippines.json`) across Luzon, Visayas, and Mindanao (each with public sources and confidence level; counting the 4 full Cebu crags and the 3 Cebu gyms in `gyms.json`, the app lists **35 crags and 37 gyms**), mapped onto the offline Philippines SVG (`src/data/ph-map.json`) and accessed via the region switcher on the Crags Home screen.
  - **Graduation Model:** Any regional crag starts as a source-backed overview entry in `philippines.json` (`dataCompleteness: 'overview-plus-sync-ready'`) and graduates to a full `src/data/crags/<crag-id>.json` dataset (`full-guidebook` or `full-sheet`) with sectors, routes, access/emergency info, and optional SVG topos once verified public/author-approved data is curated — automatically appearing in Crags Home, Routes Explorer, Logbook, and offline maps without architectural changes.
- **Indoor Gyms (`src/data/gyms.json` + nationwide gyms in `philippines.json`):** Cebu climbing gyms (**Rock On Boulder Gym**, **Ape Bouldering Gym** *coming soon*, **Habagat Sports Climbing Gym** at Metrosports) plus regional Philippine gyms, each with a status badge and public sources. No hours or prices (they go stale); link out to the gym instead.
- **Editorial Visual Atmosphere:** Dark, desaturated jungle-foliage and limestone-texture WebP images bundled directly inside the app (`assets/images/hero-cebu.webp`, `cantabaco.webp`, `poog.webp`, `mansorela.webp`, `danao.webp`, `< 700 KB` combined for v1, extensible per region) used as poster backgrounds matching the **Ape Bouldering Instagram** direction (`docs/design-system.md`).

### Primary User Journeys (4-Tab Flow: `Feed · Explore · Routes · Profile`, per `docs/design-plan.md` & `docs/social-frontend-spec.md`)
0. **Feed (Landing Tab):** Chronological list of your own outdoor sends/sessions and indoor gym sessions. Following other climbers, kudos, comments and photos return when they are live (Task 25 phases 4–5).
1. **Explore (Crags & Gyms Home):** Opens in **Map** mode on an offline 18-region Philippines SVG map (`ph-map.json`). Only regions with established climbing (`full`/`active` outdoor crags or `open` indoor gyms — excluding `coming-soon`, `unverified`, and `unknown`-status entries from map pins) are highlighted; tapping any active region (or quick-jump chip) smoothly zooms in, reveals outdoor crag & indoor gym pins, and opens a bottom preview panel (`All · Crags · Gyms` filter, **Open guide**, **Routes**, and **Maps** for full Cebu crags, **Details** and **Directions** for overview crags & gyms). Tapping a muted region with directory entries opens its status-labelled search results without adding map pins. Regions without entries show an empty notice. A pin in another region resets the type filter. Returning from List or Search restores the selected region. Includes a compact `Map / List` toggle: if no region is picked on the map yet, **List** mode shows `"No region picked yet"` with a prompt to pick a region on the map; once a region is picked, **List** mode shows that region's crags and gyms.
2. **Crag Dossier & Overview Details:** Full Cebu crags (`/crag/[cragId]`) show a poster header, quick-action bar (**Browse routes**, **Directions**, **Log visit**), personal send progress bar, grouped M3 **Sectors** card with topo/sent badges, clickable grade distribution chart, 12-month seasonality card, dedicated **Hardware** card, and structured **Getting there** logistics card (fee, parking, transit, approach sketch, Danao advance-coordination advisory). Nationwide overview crags (`/crag-overview?cragId=`) open a full-screen info page with status/confidence badges, full summary, untruncated access advisory, disciplines/rock/route estimate, **Log visit** + **Directions**, a **Walls & routes** section (8 crags have a reference route list, §5.6.1; the other 23 say "No route list yet"), and compact sources with `Last reviewed` date.
3. **Sector Workspace (Offline in Airplane Mode):** Crumb + `SAVED OFFLINE` pill, poster title, spec strip, pinch-to-zoom interactive SVG topo on a technical dot grid, synchronized numbered route rows (and rich Danao beta/star/70m–80m rope-advisory rows).
4. **Route Sheet & Separate Logging Sheets:** Bottom sheet (~70%) with route number/name, grade pill, mono spec (length, bolts, pitches), pitch table for multi-pitch, beta notes, sources. Primary: **Log ascent**; Secondary: **Project**. Outdoor logging records crag, date, optional duration, routes & grades sent, style/tries, notes, photos, and visibility; **Indoor Gym Session** logging is separate (gym, date, duration, focus: `Training` / `Hard climbing` / `Projecting`, notes, photos, visibility).
5. **Routes Explorer, Profile (formerly Logbook) & Settings/Safety:** **Routes finds climbs** (Explore finds places): one nationwide list of 572 routes, the 250 guidebook routes plus 322 reference routes (§5.6.1), with no region first (§5.6.2); personal **Profile** page with avatar/bio, mono totals, **Activity** (past outdoor + indoor logs), **Route Ticks** (band-colored horizontal Grade Pyramid, chronological ticks, projects, partials), and outline **Export / Import** JSON backup actions, plus a **Settings & Safety** sheet (`/settings`, opened from Profile/Logbook) housing Theme (`canopy-dark` / `overcast-chalk`), Grade System (`FR`/`YDS`/`UIAA`/`AUS`) + AAJ Converter, Emergency Contacts (section starts open), Top Anchor diagrams with the guidebook anchor warnings and bad-bolt report link, and CRCC Credits & Donations.

---

## 2. Tech Stack

| Layer | Choice | Version | Rationale |
|---|---|---|---|
| Mobile Framework | **React Native + Expo** | Expo SDK `58` / RN `0.88` (latest stable) | Reuses `src/data/*.json` & `schema.ts` directly, native performance on Android and iOS from one codebase |
| Language | **TypeScript** | `^5.8` | Strict typing (`strict: true`, `noUncheckedIndexedAccess: true`) |
| Navigation | **Expo Router** | `^5.x` | Native 4-tab bottom bar (`Feed · Explore · Routes · Profile`) + stack screens & deep links |
| Vector Topos & Maps | **`react-native-svg`** + **`react-native-gesture-handler`** + **`react-native-reanimated`** | Expo SDK-matched | Smooth 60fps native pinch-to-zoom, drag-pan, dot-grid canvas & `20px` touch hit-targets |
| Styling & Theme | **Typed 3-layer Theme Tokens (`src/theme/tokens.ts`)** + RN `StyleSheet` | Built-in | Zero Metro/Tailwind fragility; direct token injection into SVG strokes, StatusBar, and Views |
| Local Database | **`expo-sqlite`** | Expo SDK-matched | Durable native SQLite for ticks, projects, beta notes & preferences |
| Backup & Native Actions | **`expo-file-system`**, **`expo-sharing`**, **`expo-document-picker`**, **`expo-clipboard`**, **`expo-haptics`** | Expo SDK-matched | Native JSON export/import backup (zero storage permissions), one-tap copy, crisp haptics |
| Images & Fonts | **`expo-image`**, **`expo-font`**, **`@expo-google-fonts/inter`** (incl. `800ExtraBold`), **`@expo-google-fonts/ibm-plex-mono`** | Expo SDK-matched | 100% bundled offline WebP decode & offline poster-heavy grotesque + tabular monospace |
| Icons | **`lucide-react-native`** | latest | Thin-stroke (`1.5px`) white line icons, poster style (matching `docs/design-system.md`) |
| Testing | **Jest (`jest-expo`)** + **`@testing-library/react-native`** + **`tsx`** | latest | Fast unit tests for domain/SQLite logic + React Native component tests + build-time data validator |
| Android Build & Release | **EAS Build** (`eas.json`) + local Android SDK (`adb` / Gradle) | Android SDK 35/36 | Local APK debugging via Android Studio/SDK 36.1 + signed Play Store `.aab` releases |
| iOS Build & Release | **EAS Build** (cloud macOS) + **EAS Submit** + TestFlight | Xcode via EAS, iOS 16.4+ | No local Mac needed; EAS manages certificates and provisioning; submit to App Store Connect |
| Over-the-air fixes | **EAS Update** (`expo-updates`) | Expo SDK-matched | Ship route-data and JS fixes to both stores' installs without a new review; native changes still need a store build |

---

## 3. Commands

Full executable commands wired into `package.json`:

```bash
# Build offline 18-region Philippines SVG map (`src/data/ph-map.json`)
npm run build:ph-map     # tsx scripts/build-ph-map.ts
npm run build:regional-routes -- <export.md>  # tsx scripts/build-regional-routes.ts (§5.6.1)

# Validate all bundled JSON datasets (crags, gyms, philippines, grades, map) & SVG topo coverage
npm run validate:data      # tsx scripts/validate-data.ts

# Optional: Enrich bundled JSON from official theCrag API (requires THECRAG_API_KEY env)
npm run sync:thecrag       # tsx scripts/sync-thecrag.ts

# Start Expo dev server (Android emulator, iOS simulator or Dev Client)
npm run start              # expo start
npm run android            # expo run:android
npm run ios                # expo run:ios (Mac only; otherwise use an EAS development build)

# Type-check & lint
npm run typecheck          # tsc --noEmit
npm run lint               # eslint . --max-warnings=0

# Unit & component tests
npm run test               # jest
npm run test:watch         # jest --watch

# Verify Expo config & store readiness
npx expo-doctor

# Build Android deliverables via EAS Build
eas build --platform android --profile preview       # Sideloadable internal .apk
eas build --platform android --profile production    # Signed Google Play Store .aab

# Build iOS deliverables via EAS Build (cloud macOS)
eas build --platform ios --profile preview           # Internal build for registered test iPhones
eas build --platform ios --profile production        # App Store build

# Submit to both stores, and ship data/JS fixes over the air
eas submit --platform all --profile production       # Play Console + App Store Connect (TestFlight first)
eas update --branch production --message "data: ..."
```

---

## 4. Project Structure

```text
sugboCrags/
├── CRCC_Cebu_Miniguidebook_2026.pdf   # Reference source (excluded from app bundle via metro/.easignore)
├── CAPABILITY-MAP.md                  # Module boundary & build-order index
├── SPEC.md                            # This technical specification (v3.0)
├── app.json                           # Expo manifest for Android + iOS (com.sugbocrags.app on both)
├── eas.json                           # EAS Build/Submit profiles (development, preview APK/iOS internal, production AAB/iOS)
├── .easignore                         # Excludes PDF, docs/, tests/, scratch from cloud builds
├── docs/
│   ├── intent/sugbocrags.md           # Confirmed Statement of Intent
│   ├── design-system.md               # Three-layer RN tokens & Ape black-poster aesthetic spec
│   ├── design-plan.md                 # Figma & mobile screen flow spec
│   ├── social-schema.md               # Postgres/Supabase DDL, RLS, photo storage, SQLite v4, repository contracts
│   ├── social-frontend-spec.md        # Feed, Activity Detail, Profile, Climber Profile, Find Climbers, logging UI
│   ├── review-notes-track-b.md        # UI/UX review notes and their status
│   ├── upgrade-test/                  # Seeds and procedure for testing a v1/v2 upgrade on a device
│   ├── terms-of-use.md                # Draft terms for accounts (also src/data/legal.ts)
│   ├── privacy-policy.md              # Privacy policy: local-only use and optional cloud accounts (Play Console, App Store Connect)
│   ├── play-store-listing.md          # Play Store title, descriptions, Data Safety & screenshot checklist
│   └── app-store-listing.md           # App Store name, subtitle, keywords, privacy label, review notes & screenshot checklist
├── tasks/
│   ├── plan.md                        # Implementation plan
│   └── todo.md                        # Task list, acceptance criteria, checkpoints and device-check status
├── supabase/
│   ├── migrations/                    # Social schema and hardening (Postgres, RLS, storage policies)
│   └── functions/delete-account/      # Edge Function: permanent account deletion
├── .agents/                           # SessionStart hook: injects git state, open tasks and the file tree
├── scripts/
│   ├── build-regional-routes.ts       # Builds src/data/regional-routes.json from a local export (§5.6.1)
│   ├── build-ph-map.ts                # Builds offline 18-region Philippines SVG paths (PSA/PSGC + OpenStreetMap ODbL roads) in src/data/ph-map.json
│   ├── validate-data.ts               # Schema, duplicate ID, grade-index, gyms/PH & topo validator
│   └── sync-thecrag.ts                # Optional official theCrag API non-destructive merge script
├── assets/
│   ├── icons/                         # iOS 1024×1024 app icon, Android adaptive foreground/monochrome, splash icon (#0A0A0A)
│   └── images/                        # 5 dark desaturated jungle/limestone WebP poster headers (<700 KB)
├── app/                               # Expo Router file-based screens
│   ├── _layout.tsx                    # Root providers (Theme, SQLite, GestureHandler, Toast), database gate, sheet options (Android sheets need sheetShouldOverflowTopInset or they can open invisibly)
│   ├── (tabs)/
│   │   ├── _layout.tsx                # 4-tab floating glass bar (Feed · Explore · Routes · Profile); Feed is the landing tab
│   │   ├── index.tsx                  # Feed: outdoor and indoor activity cards, filters
│   │   ├── explore.tsx                # Explore: map-first PH regional explorer, Map/List toggle, search across crags, gyms and routes
│   │   ├── routes.tsx                 # Routes: nationwide list of 572 routes by grade, search & filters (§5.6.2)
│   │   └── logbook.tsx                # Profile: Activity, Route ticks, My log, indoor sessions, backup, entry to Settings
│   ├── feed.tsx                       # Compatibility route to the Feed
│   ├── activity/[activityId].tsx      # Own activity detail: edit, visibility, delete
│   ├── entry/                         # Log type chooser (choose), outdoor entry (new, [entryId]), indoor gym session (gym-session)
│   ├── log/[routeId].tsx              # Log sheet for a guidebook route
│   ├── route/[routeId].tsx            # Route sheet (~70%)
│   ├── history.tsx                    # Climb history sheet
│   ├── gym.tsx                        # Offline gym details sheet (M3 hero, Log session + Directions, copyable address, session count, compact sources)
│   ├── crag-overview.tsx              # Offline overview crag info page (full access advisory, summary, walls & routes, Log visit + Directions, sources)
│   ├── account.tsx                    # Account & Sync sheet (optional; needs Supabase env vars)
│   ├── setup.tsx                      # First-time profile setup
│   ├── climbers.tsx                   # Find climbers, follow requests, following and followers
│   ├── climber/[climberId].tsx        # Another climber's page, with report and block
│   ├── legal.tsx                      # Terms of use and privacy summary
│   ├── settings.tsx                   # Settings & Safety: theme, grade system & converter, account entry, Emergency, Top Anchors, Credits & Support
│   └── crag/
│       ├── [cragId].tsx               # Crag dossier: poster, quick actions, progress, M3 sector/season/grade/logistics cards
│       └── [cragId]/
│           └── [sectorId].tsx         # Sector: crumb + offline pill, dot-grid SVG topo + route rows
├── src/
│   ├── theme/
│   │   ├── tokens.ts                  # Primitive → Semantic → Component tokens (canopyDark & overcastChalk)
│   │   └── ThemeProvider.tsx          # Theme + SystemBars + global GradeSystem context
│   ├── data/
│   │   ├── schema.ts                  # Canonical TypeScript data interfaces (Crag, Gym, Philippines, Tick)
│   │   ├── index.ts                   # Typed dataset loader & derived selectors
│   │   ├── route-ids.json             # Every published route ID, append-only (§5.9)
│   │   ├── community.json             # CRCC contacts, safety, ethics, notable places, donations
│   │   ├── gyms.json                  # Cebu indoor climbing gyms (Rock On, Ape, Habagat)
│   │   ├── philippines.json           # Nationwide overview (31 crags, 34 gyms, 5 guidebooks)
│   │   ├── regional-routes.json       # Reference route lists for 8 overview crags (322 routes, §5.6.1; permission pending)
│   │   ├── regions.ts                 # PhRegion → IslandGroup (Luzon · Visayas · Mindanao)
│   │   ├── ph-map.json                # Offline Philippines outline (Natural Earth 1:10m, built by scripts/build-ph-map.ts)
│   │   ├── grade-conversion.json      # AAJ International Grade Chart + Cebu/Danao slash grades
│   │   ├── cebu-map.json              # Offline Cebu SVG map landmarks & crag pins
│   │   ├── crags/
│   │   │   ├── cantabaco.json         # 89 routes / 106 pitches
│   │   │   ├── poog.json              # 39 routes
│   │   │   ├── mansorela.json         # 20 routes / 31 pitches
│   │   │   └── danao.json             # 102 routes / 103 pitches
│   │   └── topos/                     # Declarative 0..1000 vector wall geometry for 12 CRCC sectors
│   │       ├── types.ts
│   │       ├── cantabaco-topos.ts
│   │       ├── poog-topos.ts
│   │       ├── mansorela-topos.ts
│   │       └── index.ts
│   ├── lib/
│   │   ├── grades.ts                  # FR ↔ YDS / UIAA / AUS conversion & sort helpers
│   │   ├── search.ts                  # One text search for every search box (§5.10)
│   │   ├── places.ts                  # Every catalogued crag and gym, searchable (§5.10)
│   │   ├── filters.ts                 # Pure cross-crag route search & multi-filter engine
│   │   ├── seasonality.ts             # 10°N tropical shade & prime-month calculator
│   │   ├── ph-regions.ts              # Pure PH region grouping, pin de-overlapping & map camera math
│   │   ├── tick-db.ts                 # expo-sqlite schema and migrations (DATABASE_VERSION = 4), preferences
│   │   ├── log-db.ts                  # log_entries SQL (visits & personal climbs)
│   │   ├── journal.ts                 # Derived route ticks, partial sends and pyramid (§5.8)
│   │   ├── journal-convert.ts         # Ticks and log entries to journal records
│   │   ├── journal-db.ts              # Journal tables (version 3, extended in version 4) and journal writes
│   │   ├── journal-merge.ts           # Adds records without overwriting any (§5.8)
│   │   ├── journal-adapter.ts         # Ticks and log entries as read from the journal
│   │   ├── journal-format.ts          # Validation of journal records in backups
│   │   ├── recovery.ts                # Reads the journal or old tables after a failed upgrade
│   │   ├── journal-stats.ts           # My log statistics (all-time and by year)
│   │   ├── journal-edit.ts            # Commands: log, revise, delete, restore, match and unmatch climbs
│   │   ├── backup-format.ts           # Backup file versions 1 to 4: build (writes 4) & validate
│   │   ├── backup-db.ts               # One-transaction backup import (journal + gym sessions)
│   │   ├── backup.ts                  # Share sheet export and document-picker import
│   │   ├── gym-sessions-db.ts         # Indoor gym session SQL (database version 4)
│   │   ├── social-db.ts / social-repo.ts / social-types.ts   # Local social store, photos and repository
│   │   ├── share.ts                   # Which logs are shared, and publishing them
│   │   └── supabase.ts                # Supabase client factory; returns null when env vars are unset
│   ├── state/
│   │   ├── AppState.tsx               # Journal, derived ticks, preferences, backup
│   │   ├── SharingState.tsx           # Opt-in sharing and when it runs
│   │   ├── CommunityState.tsx         # Others' posts, report and block
│   │   ├── AccountState.tsx           # App-wide session and server profile (cached: src/lib/profile.ts)
│   │   └── SocialState.tsx            # Own activity, viewer profile and photos
│   └── components/
│       ├── ui/                        # PosterHeader, BrandMark, Glass, SheetHeader, SearchField, primitives (buttons, pills, toast)
│       ├── crags/                     # CragCard, RegionalRoutes (walls & routes on overview pages)
│       ├── map/                       # PhilippinesMapCanvas, RegionPinPanel, CragsListView, PlaceSearch, MapMarkers, ApproachSketch, gym details button
│       ├── topo/                      # SectorTopoCanvas (dot-grid + pinch/pan zoom + safety-orange active line)
│       ├── routes/                    # RouteListRow, RouteFilterBar and sheet, GradeDistributionChart, GradeBadge
│       ├── ticks/                     # RouteSheet (~70%), GradePyramid, Stars, Undo helpers
│       ├── logbook/                   # ClimbForm, VisitForm, MarkForm, ClimbHistory, MyLogView, RouteTicksView, RoutePicker, CragPicker, MatchControls
│       ├── social/                    # FeedScreen, ActivityCard, GymSessionForm, LogTypeChooserSheet, profile views, VisibilityPicker
│       ├── recovery/                  # DatabaseGate, RecoveryScreen
│       └── field/                     # EmergencyContacts, TopAnchorDiagrams, GradeConverter (Settings sheet); GymsList, NationwideGyms, DirectoryGymCard (gym sheet; the grouped NationwideGyms list is not rendered by any screen)
└── tests/
    ├── unit/                          # Jest: data, grades, filters, search, journal, migration, backup, gym sessions, social
    └── components/                    # Jest + Testing Library: screens, forms, topo, theme, social
```

---

## 5. Key Mobile Architectural Designs

### 5.0 Offline crag and sector navigation
Full guidebook cards and map previews open /crag/[cragId]. The poster, season, hardware, access and sector list come from the bundled record. Cantabaco and Poog show schematic approach steps. Grade bars open /routes with cragId and an exact gradeFr. Sector links open /crag/[cragId]/[sectorId] and validate both IDs before displaying the numbered route list. A route opens its existing sheet with Log ascent. Only show line geometry when verified against the guidebook. Keep the text guide available independently of topos.

### 5.1 Native Pinch-Zoom SVG Sector Topo (`SectorTopoCanvas`)
- Offline diagrams are schematic traces of CRCC 2026 pages 8-18, labelled by source page and sector route number. Use a 1000-unit panel width and proportional height. Display the diagram as a reference only. No PDF, photographs or inferred Danao lines are bundled. Number controls disambiguate overlapping paths. Dashed lines indicate alternatives. Cantabaco Area 5 route 19 shows only the common start with 18. Mansorela routes 2 and 7 stop at the first printed anchors, before unnumbered continuations.
- Rendered with `react-native-svg` on a subtle technical dot grid (matching `docs/design-plan.md` & `basement.studio` aesthetic) inside a `GestureDetector` (`Gesture.Simultaneous(pinch, pan, doubleTap)`) driven on the UI thread via `react-native-reanimated` (`useSharedValue` + `useAnimatedStyle`) for 60fps zoom (`1x` to `3x`) and pan on dense walls like Cantabaco Area 5 (30 routes) and Mansorela (20 routes, right-to-left `20 ← 1`).
- Every route path renders a crisp `2px` hairline vector PLUS a transparent `20px` stroke hit-target (`onPress`) so chalky thumbs select lines reliably, triggering subtle `Haptics.selectionAsync()`.
- Active tapped route highlights in **safety orange (`tokens.topo.lineActive`: `#F26A1B` dark / `#A8440C` chalk)** — obeying the "one orange thing per screen" rule — while dimming other lines to `0.16`, scrolling the `FlatList` route manifest to the matching row, and pinning a compact bottom strip.
- Supports dual-panel switching (`Lower` / `Upper` on Cantabaco Areas 1–2; `Left` / `Main` on Poog Area 1) and a full-screen expand modal.

### 5.2 On-Device SQLite Ticklist, Undo Toast & Android JSON Backup (`src/lib/tick-db.ts`)
> **Historical (database versions 1 and 2, backup versions 1 and 2).** The app now runs **database version 4** (`DATABASE_VERSION` in `src/lib/tick-db.ts`) and writes **Backup V4**, which reads backup versions 1 to 4. The current journal is §5.8; indoor gym sessions and Backup V4 are §5.11. The `ticks` and `log_entries` tables below are only read by the upgrade and its recovery screen. Backup export and import use the same Share Sheet and file picker described here.

- Uses `expo-sqlite` (`sugbocrags.db`) with schema migrations (`PRAGMA user_version`):
  - `ticks` table (`id TEXT PRIMARY KEY`, `route_id TEXT`, `pitch_label TEXT`, `style TEXT`, `date_iso TEXT`, `stars INTEGER`, `perceived_grade_fr TEXT`, `beta_notes TEXT`, `created_at TEXT`, `updated_at TEXT`).
  - `preferences` key-value table (`theme`, `grade_system`).
  - `log_entries` table, added in database version 2 (`id TEXT PRIMARY KEY`, `kind`, `crag_id`, `crag_name`, `region`, `date_iso`, `route_name`, `grade_text`, `discipline`, `result`, `notes`, `created_at`, `updated_at`), indexed by date. Visits and personal climbs; rules in §5.7.
- Logging an ascent in the Log Sheet saves immediately to SQLite (supporting per-pitch logging on multi-pitch climbs like *Kalipay P2*, *No Place Like 'Haven' P1*, or *The King of Danao P2*), returns to the Sector screen with a `✓` marker, and surfaces an **Undo toast** that deletes the newly inserted row on tap.
- **Backup / Restore (store safe, zero storage permissions):**
  - Export writes `sugbocrags-backup-YYYY-MM-DD.json` into `FileSystem.cacheDirectory` and opens the native Share Sheet (`Sharing.shareAsync`): Drive/Messenger on Android, Files/AirDrop on iOS. It always writes **version 2** (`schemaVersion`, `app`, `exportedAt`, `preferredGradeSystem`, `ticks`, `entries`); both arrays are present even when empty.
  - Export reads both tables from SQLite at that moment. A failed read, or any stored record that would not pass import, writes no file and says why; nothing is left out silently. Records are ordered by date (newest first), then creation time (newest first), then ID.
  - Import opens the native file picker (`DocumentPicker.getDocumentAsync({ type: 'application/json' })`), accepts `schemaVersion` 1 or 2, and merges without duplicating existing IDs. Version 1 holds ticks only. Backups move between Android and iPhone unchanged. Apps that only know version 1 reject a version 2 file before writing anything.
  - **Import rules (`parseBackup` in `src/lib/backup-format.ts`):** the whole file is validated before any database write. One bad record rejects it with a short reason naming the record. `importRecords` (`src/lib/backup-db.ts`) then adds ticks and log entries in one transaction: if any insert fails, neither table changes.
    - Every tick needs a non-empty `id` and `routeId`, a supported `style`, a real calendar `dateIso` (`YYYY-MM-DD`), and ISO 8601 `createdAt` / `updatedAt` with a time zone (both checks in `src/lib/dates.ts`, shared with log entries). Optional `stars` is a whole number 1–5; `pitchLabel`, `perceivedGradeFr` and `betaNotes` are strings; `null` counts as absent.
    - Unknown route IDs, future dates and long notes are accepted.
    - Log entries follow the rules in §5.7. Repeated IDs inside one array collapse when the records are identical and reject the file when they differ. A tick and a log entry may share an ID. An ID already on the device keeps the device's record.
    - A `schemaVersion` above 2 asks the user to update the app; a missing or non-integer version is rejected. Version 2 needs both arrays. Fields the file's version does not know (including `entries` in version 1) reject the file, so nothing is silently dropped.
    - **One database queue (`src/lib/db-queue.ts`):** the transaction is not exclusive, so every read and write in `tick-db`, `log-db` and `backup-db` waits its turn. A save made during an import runs after it, a failed import cannot roll it back or show its uncommitted rows, and transactions never nest. Database access outside these modules would bypass the queue. Inside a transaction, use only the unqueued `insert*` / `select*` functions; calling a queued one there would wait on itself.

### 5.3 Android Play Store Compliance & Bundle Hygiene
- **Package ID:** `com.sugbocrags.app`
- **Edge-to-Edge UI:** `edgeToEdgeEnabled: true` in `app.json` + `react-native-safe-area-context` + `expo-status-bar` adapting light/dark system icons seamlessly between `canopy-dark` and `overcast-chalk`.
- **Adaptive Icon:** Near-black `#0A0A0A` canvas with crisp white/safety-orange minimalist climbing mark (plus Android 13+ Material You monochrome foreground).
- **Splash:** Two steps on the same `#0A0A0A` canvas in both themes. The native splash shows the bare rock, without its orange line, because Android 12+ allows only a centred icon on a solid colour. `LaunchScreen` (`src/components/splash/LaunchScreen.tsx`) then takes over with the same rock in the same place, draws the orange route to the anchor, shows the name and tagline, and fades into the app. The app mounts once the line is drawn; Reduce Motion shows the finished picture at once, and a 6 s fallback opens the app if the animation never finishes.
- **Lean APK/AAB Size:** Exclude `CRCC_Cebu_Miniguidebook_2026.pdf` (27.8 MB) via `.easignore` and Metro blocklist; keep 5 WebP poster photos `< 700 KB` total.
- **Google Play Privacy & Data Safety:** Documented in `docs/privacy-policy.md` and `docs/play-store-listing.md`. A build with the Supabase environment variables unset makes no network calls, shows no ads and collects no personal data ("Local-only MVP" answers). A build with them set contacts Supabase for sign-in, sign-out and account deletion. What reaches the server is the account email, Supabase-managed credentials, the profile and, only with sharing on, public and followers logs (§5.11); not private logs, comments, kudos or photos. The items the team still has to confirm are listed in `docs/privacy-policy.md` and `docs/play-store-listing.md`.

### 5.4 iOS App Store Compliance
- **Bundle ID:** `com.sugbocrags.app`; `supportsTablet: false`; portrait only; `ITSAppUsesNonExemptEncryption: false` in `app.json` (skips the export-compliance prompt).
- **Privacy:** App Store privacy label "Data Not Collected" for a local-only build. A build with Supabase configured collects the account email, a user ID and the profile (name, handle, bio, home places), linked to the user and used only for app functionality (`docs/app-store-listing.md`); Expo generates the required privacy manifest (`PrivacyInfo.xcprivacy`) for the SDK APIs used. No `NS*UsageDescription` strings, because no protected APIs (location, camera, contacts, photos) are used.
- **App Icon & Launch Screen:** 1024×1024 icon (no transparency), `#0A0A0A` splash followed by the animated `LaunchScreen` (§5.3); status bar light/dark follows `canopy-dark` / `overcast-chalk`.
- **Native Feel:** Safe areas and the home indicator respected; swipe-back on stacks; sheets dismiss with a downward swipe; Dynamic Type up to 1.3× without clipping.
- **Review Readiness:** Full Cebu data at launch (no "coming soon" shells), support URL and privacy policy URL, review notes explaining that the guidebook and personal log work fully offline (a local-only build needs no login; a build with Supabase configured should say that sign-in is optional and that signed-in users can opt in to uploading their public and followers logs, and that sync is not available yet).
- **Accounts:** Apple Developer Program ($99/yr) for App Store Connect and TestFlight, alongside the Google Play developer account ($25 once). EAS manages iOS certificates and provisioning profiles.

### 5.5 Official theCrag API Sync Script (`scripts/sync-thecrag.ts`)
- Unchanged contract: optional build-time developer script using official `THECRAG_API_KEY` env var to non-destructively enrich optional metadata without overwriting `crcc-2026` or `danao-routes-sheet` core route fields.

---

### 5.6 Nationwide Directory & Offline Philippines Map (Task 15, data layer)
- **Regions (`src/data/regions.ts`):** `IslandGroup = 'Luzon' | 'Visayas' | 'Mindanao'` and `PhRegion`, the 18 official PSA regions (incl. Negros Island Region, 2024). `REGION_ISLAND_GROUP` maps each region to its island group. Every `RegionalCrag.region` and `RegionalGym.region` must be a `PhRegion` (enforced by `validate:data`). Cebu crags belong to `Central Visayas` / `Visayas`.
- **Unified directory (`src/data/index.ts`):** `CRAG_DIRECTORY: DirectoryCrag[]` lists every catalogued Philippine crag in one shape: the full-dataset Cebu crags (`kind: 'full'`, opens `/crag/[cragId]`) and the `philippines.json` overview entries (`kind: 'overview'`, source-backed summary + external links). Fields: `id, name, kind, region, islandGroup, province, municipality?, approxLocation, status`. `cragsByIslandGroup()` returns them grouped `Luzon → Visayas → Mindanao`, sorted by name. A crag that graduates to `src/data/crags/<id>.json` is listed once, as `full`.
- **Map (`src/data/ph-map.json`):** built by `npm run build:ph-map` (`scripts/build-ph-map.ts`) from MIT-licensed PSA/PSGC medium-resolution region boundaries (`faeldon/philippines-json-maps`) + stitched OpenStreetMap highway vectors (`© OpenStreetMap contributors`, ODbL; visible attribution rendered on the map). ViewBox `0 0 1000 1400`; bounds lat `4.5–21.2`, lng `115.69–127.91` so one unit is the same ground distance on both axes (no east–west stretch). `regions` stores the 18 PSGC region outlines (and `src/data/index.ts` derives `PH_MAP.paths` per island polygon at runtime so paths are never duplicated in JSON). Pins use `projectToPhMap(lat, lng)` from verified venue-level coordinates for indoor gyms and barangay/town coordinates for overview crags; zoom reaches `120×` (neighborhood scale) so tight neighbors remain clustered until zoomed in, and any residual fan-out renders an exact-coordinate anchor dot + hairline leader. Raw downloads are cached in `.cache/` at build time and never bundled.

- **Directory content rules:** an overview crag is `active` and a gym is `open` only with a public source from about the last 18 months; anything older stays `unknown` / `unverified`, and only `active` crags and `open` gyms become map pins. A gym whose wall type no source states has an empty `disciplines` list. Disputed or private access is written into `accessNotes`. The targeted review on 2026-12-16 brought the overview to 31 crags and 34 gyms. Map previews distinguish city and town markers from venues. Search shows access notes for off-map crags.

#### 5.6.1 Reference Route Lists for Overview Crags (`src/data/regional-routes.json`)
- **Scope:** 322 sport routes at 8 overview crags: Wawa 75, Kiokong 71, Mataas 52, Igbaras 44, Atimonan 25, Dingle 25, GSpot Laguindingan 20, Tubungan 10. Cebu crags are never included; their sources (assumption 7) are unchanged.
- **Release gate (exception to §5.5):** the list was scraped from theCrag pages on 2026-12-26, outside the official API. That conflicts with §5.5 and with the note in `tasks/todo.md` Task 16 that the site refuses automated access; how it was scraped has not been checked against §8. The product owner approved local development with it on 2026-12-26. **Do not merge to `main` or release it until** the scrape method is checked, theCrag gives permission, the local developers and groups named in Task 16 are asked, and the data owner signs off. Tracked in `tasks/todo.md` Task 23.
- **Fields:** wall name, route name, grade, length, bolts, pitches, project flag, and theCrag IDs. Descriptions, stars, ascent counts and first-ascent notes are left out, and validation rejects them. Some descriptions hold hazard warnings, so the page and the route sheet say that hazard notes are on theCrag, and the sheet links there.
- **Grades:** `gradeFr` and `gradeYds` are kept as the source states them; the data never fills one in from the other. On screen, grades are converted to the user's system with the app's chart, and the crag's range may use a converted YDS grade; a French grade the chart cannot convert is marked "FR". A route with neither shows "Grade not listed", or "Project". Two Mataas entries that the source names only "delete" are listed as "Unnamed".
- **Not guidebook routes:** these records are not in `ALL_ROUTES`, `route-ids.json`, the logbook's route picker or guidebook matching, and cannot be ticked. They do appear in the Routes tab and Explore search (§5.6.2). The crag stays `kind: 'overview'`, and its status and access notes come only from `philippines.json`. Graduation (§1) still needs a verified full dataset.
- **Build:** `npm run build:regional-routes -- <export.md>` (`scripts/build-regional-routes.ts`) regenerates the file. The export itself is never committed. `validate:data` checks crag references, ID uniqueness, field ranges and theCrag IDs.

#### 5.6.2 Nationwide Route List (`src/lib/route-list.ts`)
- **`LISTED_ROUTES`** joins guidebook and reference routes for display and search only. Each item keeps its own source record; a reference route's ID is `thecrag-<theCrag ID>` and is never stored.
- **Order:** easiest first, then by name, whatever the crag. Slash grades sort under their lower grade, and an uncertain grade ("6b?") under the grade it names. Routes with no usable grade come last.
- **Headings:** by grade when browsing, in the chosen grade system: French grades that share one UIAA or AUS grade share a heading, and in YDS a route goes by the YDS grade its source states; by wall when one crag is chosen; none while searching, where the best match comes first and every row names its crag.
- **Controls:** one row: **Crag** (grouped Luzon, Visayas, Mindanao), **Grade** and **Filters**. The tab always opens on all crags; no filter is remembered.
- **Filters:** max draws, multi-pitch and open projects use whatever a reference route states. Stars, rope warnings and ticks leave reference routes out, and the sheet says so.
- **One sheet:** `/route/[routeId]` opens both kinds. A reference route shows its grade, length, bolts and wall, credits and links theCrag, and links to its crag page with that wall open. **Browse routes** on a crag page opens the Routes tab on that crag.
- **Logging:** `/log/thecrag-<id>` opens the climb form as a personal climb with the name, grade and crag filled in. A name used twice at one crag gets its wall added, and logging the same route again adds to the same climb. Only that text is saved, so the entry survives if the reference list is removed. It is not a route tick.

### 5.7 Nationwide Logbook Storage (`log_entries`)
- **Purpose:** records crag activity anywhere in the Philippines, including crags with no route list and climbs that are not in the official route database. Storage and app state only; no screens yet.
- **Ticks stay separate:** `ticks` / `TickEntry` remain ascents of listed routes, unchanged and not migrated. A log entry never becomes a tick and never counts toward sends, sector or crag progress, or the grade pyramid.
- **Two kinds** (`LogEntry` in `src/data/schema.ts`):
  - `visit`: went to a crag. Crag, date, optional notes. It holds no climb fields.
  - `climb`: a personal attempt or ascent. Crag and date, plus optional `routeName`, `gradeText`, `discipline` (`ClimbingDiscipline`), `result` (`sent` | `attempted`) and notes. It stays a climb when all of these are empty, creates no visit, and its kind cannot be changed.
- **Crag reference:** `cragId` must be in `CRAG_DIRECTORY` when an entry is created or moved to another crag. `cragName` and `region` (a `PhRegion`; island group derives from it) are copied from the directory at that moment and kept, so old entries stay readable if the directory changes. Editing other fields keeps the stored copy.
- **Database version 2:** adds the `log_entries` table and a date index, with `PRAGMA user_version = 2` set in the same transaction. Ticks and preferences are untouched.
- **Responsibilities:** `src/lib/log-entries.ts` builds and validates entries (form text is trimmed, blank means absent); `src/lib/log-db.ts` holds the SQL and validates before every write; `AppState` loads entries and exposes add, update and remove.
- **Value rules, for every write and import:** kind, discipline and result are known values; `region` is an official `PhRegion`; `dateIso` is a real calendar date; `createdAt` / `updatedAt` are ISO 8601 with a time zone (`src/lib/dates.ts`, the same rules as tick import).
- **Imported records (`parseLogEntry`):** input is untrusted. It must be a plain object with only the `LogEntry` fields; `null` or blank optional text counts as absent; text is otherwise kept as written. Unknown crag IDs are accepted, because the directory can change.
- **Honest results:** updating a missing ID, or one of the other kind, is an error. Once a write succeeds, app state takes the written entry directly, so a later read failure cannot report a saved entry as failed.
- **Backup:** log entries are exported and imported with ticks as backup version 2 (§5.2).
- **Not yet included:** screens and crag picker, statistics, and matching climbs to official routes.
- **Replaced:** since database version 3, ticks and log entries live in one journal (§5.8). This table is kept for one release and only read by the upgrade and its recovery screen.

### 5.8 Logbook v3: One Journal, Derived Ticks
**Status:** approved design. Implemented: database version 3 (the app is now at version 4, §5.11), the migration, Backup V3 (the app now writes Backup V4, §5.11), the Route ticks and My log screens, the climb and visit forms, climb history, deletion with Undo, the Partial sends group, sessions, project statistics and guidebook matching. This section replaces the separation between ticks and log entries described in §5.2 and §5.7.

**Principle:** My log is the only record of climbing activity. Route ticks is computed from it. A climb is never recorded twice.

**Tables** (database version 3):

| Table | One row is | Fields besides `id`, `created_at`, `updated_at` |
|---|---|---|
| `sessions` | One outing. With no climbs it is a visit | `crag_id`, `crag_name`, `region`, `date_iso`, `notes` |
| `climbs` | One route or personal project | `crag_id`, `crag_name`, `region`, `route_id`, `name`, `grade_text`, `discipline`, `matched_at` |
| `climb_logs` | One climb's tries on one outing | `climb_id`, `session_id` or `date_iso`, `outcome`, `tries`, `send_style`, `pitch_label`, `stars`, `perceived_grade_fr`, `notes` |
| `project_marks` | The user tracking a climb as a project | `climb_id`, `date_iso`, `pitch_label`, `stars`, `perceived_grade_fr`, `notes` |

- A log line has **exactly one** of `session_id` and `date_iso`. Its climb and session are at the same crag. Foreign keys are switched on at every start; nothing cascades.
- A session with lines, and a climb with a line in a session, cannot change crag.
- **IDs:** sessions and climbs share one set of IDs, and log lines and project marks share another, so one ID never means two things.
- The tables check structure only (references, session or date, style only on sends, tries at least 1, onsight and flash one try). Value formats such as dates and styles are checked in code, so one odd old row cannot block the upgrade.
- `outcome` is `sent` or `attempted`. It is empty only for migrated climbs that had no result. `send_style` exists only on sends.
- Crag fields are required for new records; they are empty only on a migrated tick whose route cannot be resolved.

**Attempts**
- `tries` is optional. Unknown stays empty: it is never estimated and never counted as zero.
- A send counts as a try (3 tries and `sent` = two failures, then success). Onsight and flash are always 1.

**Repeated sends**
- Every send is its own log line with its own date or session. None replaces another.
- Route ticks has **one entry per official route**, with the date and style of its first whole-route send (ordered by date, then creation time, then ID).
- Route tick statistics count distinct official routes, never send occasions. Later sends and all attempts show in My log and on the route sheet.

**Style ranking** (best first)

| Rank | Style |
|---|---|
| 1 | Onsight |
| 2 | Flash |
| 3 | Redpoint |
| 4 | Pinkpoint |
| 5 | Top rope |
| — | Unknown (no style recorded) |

- The **historical entry** shows the first send's own date and style, even if a later send was better. If that send has no style, it shows `Sent` with no style.
- The **grade pyramid's style split** counts each route once, under the best style among all its whole-route sends. Any recorded style outranks unknown.
- A route whose sends all lack a style still counts in the pyramid total, under `other` (with pinkpoint and top rope). A style is never guessed or defaulted on a stored record.
- Example: first sent on top rope, later flashed: the entry keeps the first date and `Top rope`; the pyramid counts it once, as Flash.
- Styles are stored as the user recorded them; the ranking does not check them against earlier history.

**Whole-route and partial sends**
- A log line with an empty or blank `pitch_label` is about the **whole route**. A line with a `pitch_label` is about **that one pitch**. Pitches are offered only for official multi-pitch routes.
- A **whole-route send** is a `sent` line with no `pitch_label`. A **partial send** is a `sent` line with one.
- Only whole-route sends make a route sent: Route ticks entries, send totals, hardest grade, grade pyramid, crag and sector progress, the Routes sent mark and filter, and project completion.
- Partial sends complete nothing. They never add up to a whole-route send, even when every pitch is logged: the user logs the whole route for that.
- Partial sends and pitch attempts are kept in full and shown in My log and on the route sheet, with their pitch labels.
- **Partial sends group:** Route ticks lists, apart from completed routes and labelled as partial, every route with a partial send and no whole-route send, with the pitches sent and the route's recorded history. It counts toward nothing. A whole-route send removes the route from the group; its partial records stay.
- Several pitches in one outing are several lines. Pitch labels are stored references: treat them as permanent, like route IDs.
- **Change from today:** a pitch tick currently counts its route as sent (except in the pyramid). After the upgrade it does not, so send totals and progress can drop for routes with only pitch ticks. No record is removed.

**Deleting sends**
- From Route ticks, a route with **one** whole-route send can be deleted on the row, after a confirmation, with Undo.
- A route with **several** opens its climb history first, where one send is chosen and deleted, with the same confirmation and Undo.
- The confirmation says the send is also removed from My log, because it is the same record.
- Deleting a send removes only that line. The climb, its project mark, its other lines and its session stay. A climb or project is removed only by its own explicit action in the history.

**Projects** are separate from outcomes.
- Only the user's explicit toggle makes a project; a failed attempt never does.
- A whole-route send completes a project (on a custom climb, any send). Completing, or removing the mark, never deletes or changes log lines.
- A route is shown as a project while it is marked and not sent.

**Sessions** (one outing at one crag on one date; with no climbs it is called a visit)
- Quick log needs no session, and no session is ever inferred or created without a choice. Two sessions may share a crag and date.
- **New session:** crag, date and optional notes. **Save and add climbs** opens the saved session; **Save without climbs** records a visit. A note says when that crag and day already have one.
- **Session screen:** crag, date, notes and every line of the session. **Add a climb** logs a new line into it: the date is the session's, and only that crag's routes and the user's climbs there are offered. A line opens to be edited or deleted.
- **Same outing?** appears when a new line's crag and date already have a session, with nothing preselected and no save without an answer: **Add to that session**, **Start a new session**, or **Keep separate** (no session).
- **Remove from session** keeps the line: it stays in the log on the session's date, with no session, and Undo puts it back. Deleting a line is a different action, in the line editor. Editing a line can also move it into, or out of, a session of the same crag and date.
- A line in a session takes its date from the session, so changing a session's date moves its lines and nothing else; it asks first. Crag cannot change while it has lines.
- **Delete session** asks first, then removes only the session record. Every line stays, standalone, on the session’s date, with all its other values; climbs and project marks are untouched. The session’s notes go with the record, and the confirmation says so. It is one transaction. Undo puts back the exact session and lines, or nothing if one of them has changed since.

**Route selection** offers the user's earlier climbs at the crag, then official routes, then a custom name. Logging must work at crags with no route list.

**Matching a custom climb to a guidebook route**
- Explicit only, to a route at the same crag. Names are never matched automatically.
- Sets `route_id` and `matched_at` on the climb; no line, session or note moves. Unmatch clears them.
- If the route already has a climb, both rows remain and are shown together. Original custom names remain searchable. New guidebook entries, including Log another from a linked history, stay on the guidebook route after unmatching.
- A send with no recorded style may be given one; it can stay unknown.
- A custom climb has no pitches, so its sends count as whole-route sends once matched. The confirmation says so.

**Guidebook changes never rewrite history**
- A climb keeps its own copy of the name and grade as logged. Renames show the current name; regrades move the pyramid, as today.
- Route IDs are permanent (§5.9).

**Statistics in My log**

| Statistic | Definition |
|---|---|
| Climbing days | Distinct dates with a log line |
| Sessions | Recorded sessions with at least one climb (none are inferred) |
| Crag days | Distinct crag and date pairs with a log line (a visit with no climbs is not one) |
| Climbs | Distinct routes, or custom climbs, with a log line |
| Attempts | Sum of known tries on all lines, pitch lines included: `12`, `12+` when some are unknown, `not recorded` when all are |
| Sends | Distinct climbs with a whole-route send; partial sends are not counted |
| Projects completed | Marked climbs that have a whole-route send |
| Tries before send | Whole-route tries logged before the first whole-route send, plus that line's, minus 1; `not recorded` if any is unknown |
| Most visited crags | Ranked by recorded sessions, visits included; log lines without a session never count |

A migrated record whose route cannot be resolved has no crag: it counts in every statistic except crag days.

Route ticks keeps sends, projects, hardest grade, pyramid and crag progress, for official routes only.

**UI**
- The Logbook tab keeps `Route ticks | My log`, Route ticks by default, with backup under both.
- **Route ticks:** totals, one row per sent route under the date of its first whole-route send, then **Projects** (marked, not sent) and **Partial sends**, the pyramid and crag progress. A row with one send has Delete; a row with several, and every project and partial row, opens the climb history.
- **My log:** **Log a climb** and **New session**; search; filters (all, sent, attempts, projects, sessions; guidebook or custom; crag; year). **Activity** lists log lines, project marks and visits by date, with a session’s lines under it; **Climbs** lists one row per climb. Under Projects, All projects, Active and Completed filter both views. Only marked climbs qualify. A whole-route send anywhere in the climb history makes a project completed. Year and search narrow the visible records while status reflects the full history. Custom climbs carry a `CUSTOM` label. An expandable summary for all years or the selected year shows days, sessions, tries, completed projects and crags ranked by recorded visits. The year chip also scopes the headline totals. Other filters affect only the list. Count each marked climb as completed in the year of its first whole-route send, even when repeated in later years. In Climbs, the selected year, outcome and note query must apply to the same record.
- **Climb history:** Show whether a marked project is active or completed, its recorded sessions, tries and sends. Offer confirmed matching and individual unmatching at the same crag. Show every line and project mark of one climb, oldest first, each editable or deletable. Tap a project mark to correct its date and notes while preserving its climb, pitch, rating and grade. A climb with no lines or marks left can be removed there.
- **Climb form:** pick an official route from any bundled crag, an earlier custom climb, or a new custom climb (crag and name required; grade and discipline optional). Outcome is required on a new line; tries and style may be left unknown. Marking as a project is a separate switch that only adds; marks are removed in the history. A route sheet's **Log ascent** opens this form with Sent and Redpoint preselected.
- A custom climb's crag can change only while it has one line outside any session.

**Migration to version 3** (one transaction, including the version number; a failure leaves version 2 intact)

| Version 2 record | Becomes |
|---|---|
| Send ticks | One climb per `route_id`; one `sent` line per tick (tries 1 for onsight/flash, otherwise empty) |
| Project ticks | Project marks |
| Visits | Sessions |
| Personal climbs | One climb and one line each, no session; a missing result stays empty |

Record IDs are kept, with these rules for converted records:
- A personal climb keeps its ID; its log line is `entry:<id>`. A route's climb is `route:<route_id>`.
- If a generated ID is already taken by a stored record, the generated one gets `~2`, `~3` and so on. Stored IDs are never changed by the conversion.

Nothing is merged by name and no session is invented. Version 1 databases pass through version 2 in the **same transaction**, so any failure leaves the database exactly as it was. The old tables are kept, unread by the app, for one release: records deleted afterwards remain in them until they are dropped. Going back to an older build is not supported.

**Project information:** the only stored project state is a tick with style `project`, and every one becomes a project mark. No mark is created from anything else. Marks the earlier app deleted (it removed them when a send was logged, and on request) were not kept anywhere and cannot be recovered, so completed projects from before version 3 are not counted.

**Failed upgrade:** a recovery screen offers **Retry** and **Export backup**, and writes nothing by itself. From database version 3 it exports the journal as a version 3 backup, because the old tables are out of date by then. Before version 3 it exports the old tables as a version 2 backup. A record that would not import again is still exported, with a warning.

**Backups:** this section describes Backup V3 (`sessions`, `climbs`, `logs`, `projectMarks`); export now writes version 4, which adds `gymSessions` (§5.11). Backup includes standalone climbs with no logs or project marks, even when those are the only records. Report these separately from ticks and log entries. Versions 1 and 2 import through the migration's converter, so repeating an import adds nothing. The whole file is validated before anything is written; a broken reference or a crag mismatch rejects it.

**Import and ID collisions:** nothing on the device is ever overwritten: the device wins its ID. An exact duplicate (every field equal, timestamps as instants) is skipped.

- **Log lines and project marks** are compared first as the backup has them, with their original climb and session IDs. One already on the device is skipped, whatever happened to its climb or session since. A different one under a used ID is added as `<id>~2` (and so on) and the user is told. So a line edited after a backup was made comes back as a copy when that backup is imported.
- **Sessions and climbs** with the same ID and creation time are two versions of one record. The device's version is kept, and lines new to the device join it: renaming a climb or editing session notes never splits or repeats history. The backup's version is added as `<id>~2` only when a new line needs it: its climb has another crag, or its session another crag or date. A version that is not added is counted and reported as kept as on this device; it stays in the backup file.
- **A different record** under a used ID (another creation time or kind) is added as `<id>~2`, and its references follow.

Importing the same file again adds nothing.

One exception: a route's climb (`route:<route_id>`) holds nothing the user entered, so it is the same climb when the route is the same. Its crag, name and grade copies and its timestamps stay as the device has them.

**Writes:** every screen change is a pure command over the journal (`src/lib/journal-edit.ts`), applied in one transaction to the journal read inside it. A delete returns what it removed; Undo puts exactly that back, or refuses if a different record now has the ID.

**Database rules:** multi-table writes run in one `transaction()` using only unqueued functions (§5.2); Undo restores the deleted line with its original ID and timestamps.

**Release assumption and upgrade testing:** the app is treated as not publicly released until an external distribution is confirmed, but existing local data is never discarded. Version 3 is not done without:
- fresh-install and upgrade-from-version-2 tests;
- version 1 and 2 backup import;
- interruption and rollback at each migration step, reopening a file-backed database;
- preservation of every existing tick, visit and personal climb;
- fixtures covering the current state: every tick style, pitch ticks, project ticks, repeated sends, an unresolvable route ID, visits, and climbs with and without a result.

### 5.9 Permanent Route IDs
- `src/data/route-ids.json` lists every published route ID. It is append-only.
- `validate:data` and Jest fail if a listed ID is missing from the data, if a route is not listed, or if an ID is listed twice. A test also pins the original 250 entries.
- Renaming or regrading a route keeps its ID. **Until the app can resolve aliases and retired routes (a later PR), a published ID cannot be changed or removed at all.**
- The check cannot tell whether an ID now describes a different climb; review route data changes for that.

### 5.10 Search (`src/lib/search.ts`)
- **One engine** behind the Routes tab, the Crags tab search, the climb and crag pickers, and My log. Pure TypeScript, offline, no native module.
- **Matching:** every word must match, in any order. Case, accents and punctuation are ignored (`pina` finds `Piña`).
- **Grades:** a route is found by its grade in any system, whatever the display setting. French and YDS grades match from the start (`6a` finds `6a+`; `5.10` finds `5.10b`); UIAA and Australian grades match whole.
- **Order:** name matches first, then grade, place, and description or first ascent. Equal matches keep the list's order.
- **Typos:** only when nothing matches as typed, the closest names and places are offered, labelled as similar. Words under 4 letters and grades must be exact.
- **Crags tab:** a search button beside the Map / List switch opens one search across all catalogued crags, gyms, provinces and routes. Every matching place is shown. The `/gym?gymId=` sheet shows the bundled gym record, status, disciplines, **Log session** (prefills `/entry/gym-session?gymId=`), **Directions**, copyable address, local session count, and compact deduplicated sources from search, pin previews and regional lists; the `/crag-overview?cragId=` page shows the full offline record, untruncated access advisory, walls and routes where listed (§5.6.1), **Log visit** (prefills `/entry/new?kind=visit&cragId=`), **Directions**, and sources for the 31 nationwide overview crags. Off-map gyms stay off the map. Only external links need connectivity. Category and gym filters apply before ranking and typo suggestions. Gyms can be filtered by one discipline and by whether they have a map pin. Island group names match gyms across their regions. Singular and plural category searches work with disciplines and locations (for example, "bouldering gyms Davao"). When a name or place is misspelled, the other words still constrain suggestions. A pinned crag or gym opens on the map. Entries kept off the map (unverified, unknown, coming soon, closed) are listed with that status and their links.
- **Speed:** the index is built once per list. Typing stays responsive because results render at lower priority. Measured on a desktop with 20,000 synthetic routes: under 10 ms per search (about 25 ms with the JS optimizer off). Revisit a native (Rust) engine only if a real phone shows lag.

### 5.11 Indoor Gym Sessions, Outdoor Duration & Social Layer
- **Strict Separation of Indoor vs. Outdoor Logs:**
  - **Indoor Gym Sessions** record a gym (`gymId` from `gyms.json` / `philippines.json` or custom name), `dateIso`, `durationMinutes`, `focus` (`'training' | 'hard-climbing' | 'projecting'`), optional `disciplines` (`'bouldering' | 'top-rope' | 'lead'`), "what they did" `notes`, optional `photos`, and `visibility` (`'public' | 'followers' | 'private'`).
  - Indoor gym sessions are stored separately from outdoor `sessions` / `climbs` / `climb_logs` and **never** appear in outdoor `Route ticks`, crag/sector progress, or the outdoor Grade Pyramid.
- **Non-Destructive Outdoor Extensions:**
  - Outdoor `sessions` gain optional `durationMinutes`, optional `title`, and `visibility` (`'public' | 'followers' | 'private'`); standalone `climb_logs` gain `visibility`; both support optional attached `photos` persisted in `local_activity_photos`. All Logbook v3 (§5.8) rules, permanent route IDs (§5.9), and Backup V1/V2/V3 imports remain intact. Backup V4 adds `gymSessions` alongside `sessions`, `climbs`, `logs`, and `projectMarks`.
- **Database version 4 (`src/lib/tick-db.ts`):** additive. The journal tables gain `duration_minutes`, `title` and `visibility` on `sessions` and `visibility` on `climb_logs`. New tables: `gym_sessions`, `local_activity_photos` and `sync_outbox`. `migrateDbIfNeeded` runs every pending step and sets `user_version = 4` in one transaction. A fresh install and a database at version 1 or 2 create the journal tables from `JOURNAL_SCHEMA`, which already contains the version 4 columns, so there is no separate version 3 stage and no `ALTER`; version 1 and 2 records are copied into that journal first (§5.8). Only a database already at exactly version 3 runs the `ALTER TABLE` statements. Every path then creates the three new tables.
- **Backup V4 (`src/lib/backup-format.ts`, `src/lib/backup-db.ts`, `src/lib/backup.ts`):** export writes `schemaVersion: 4` with `sessions`, `climbs`, `logs`, `projectMarks` and `gymSessions`. Import accepts versions 1 to 4 and rejects a higher version with "This backup is from a newer app version." The journal records and the gym sessions are added in one transaction, all or nothing (`importFullBackup`). For gym sessions, a record already on the device wins on an ID match and the incoming one is counted as skipped. Journal records follow §5.8: identical records are skipped, and a different record under a taken ID is renamed and reported.
  - **Size check:** `pickBackup` refuses a file larger than 25 MB only when the file picker reports a size. If it reports none, the file is read and validated like any other; it is not rejected on size.
  - **Not in a backup:** the attached sample-photo references (`local_activity_photos`); the local social state kept under `social.mvp.state.v1` in `preferences` (viewer profile edits, follows, blocks, reports, kudos overrides and comments); the sync outbox; and the Supabase session. Restoring on another device brings back the journal and gym sessions but none of these.
- **What is live and what is prototype (`main` at `df3d6c5`):**
  - **Live Supabase authentication and account deletion** (`src/lib/supabase.ts`, `app/account.tsx`, `supabase/functions/delete-account`). The client exists only when `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are set; otherwise the app makes no network calls and the sheet says "Offline-only build". Sign-up and sign-in (email and password, or magic link), sign-out and Delete account (calls the `delete-account` Edge Function) all contact Supabase. The session is kept in the local `preferences` table and is app-wide (`src/state/AccountState.tsx`). After the first sign-in, `/setup` asks for a display name, handle, optional bio and home places, public or private, and acceptance of the terms (`docs/terms-of-use.md`, shown at `/legal`). The profile is saved to `profiles` and cached on the phone (`account.profile.v1`); saving needs a connection. Logs are uploaded only if the climber turns sharing on (`docs/social-schema.md` §1.1, `src/state/SharingState.tsx`).
  - **On the device.** Signed out, the Feed and Profile show only the user's own local logs. There is no sample content (removed 2026-12-27, Task 25 phase 2). Kudos, comments and photo picking are hidden until they work against the server. Viewer-profile edits without an account stay on the device (`preferences` key `social.mvp.state.v1`). Follows, comments and photo references saved by earlier builds are kept and not shown.
  - **Sharing (opt-in).** Signed in and set up, the climber can publish a copy of public and followers logs to `activities`; private logs never leave the phone. Edits and deletes follow, and **Stop sharing** removes the posts. The local `sync_outbox` table is unused. **Reading others (phase 4a):** signed in, the Feed also shows other climbers' posts (public, and followers ones from those followed) and `/climber/[climberId]`, with report, block and unblock (`src/state/CommunityState.tsx`). **Following (phase 4b):** `/climbers` searches and follows, private accounts approve requests, and the Feed has All and Following.
  - **Not working, and not to be described as working:** kudos or comments, photo upload, and cross-device sync. Live sign-up, sign-in and account deletion have been checked on an Android emulator, not the magic link (`tasks/todo.md`, Task 25).
- **Navigation:** the tab bar is Feed · Explore · Routes · Profile, and Feed is the landing tab. The Field tab was removed; Emergency, Top Anchors, the grade converter and Credits & Support are in the Settings & Safety sheet (`app/settings.tsx`), opened from Profile.
- **Advance Schema & Frontend MVP Spec:**
  - Full Postgres/Supabase DDL, Row-Level Security policies, photo storage layout, planned SQLite v4 migration, and TypeScript repository contracts are documented in [docs/social-schema.md](docs/social-schema.md).
  - The frontend MVP screen specs, navigation phasing, and local/mock data adapter are documented in [docs/social-frontend-spec.md](docs/social-frontend-spec.md).

---

## 6. Code Style

- Strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`, zero `any`).
- Pure domain logic (`src/lib/grades.ts`, `filters.ts`, `seasonality.ts`) remains 100% framework-agnostic TypeScript (no React Native imports) so it runs in plain Node/Jest in milliseconds.
- Token-only styling: zero hardcoded hex colors in screens/components — always read from `useTheme().tokens`.

```tsx
// Example component pattern using typed three-layer theme tokens
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { formatGrade } from '../../lib/grades';
import type { Route } from '../../data/schema';

export function RouteRow({ route, onPress }: { route: Route; onPress: () => void }) {
  const { tokens, gradeSystem } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[styles.row, { backgroundColor: tokens.bg.surface, borderBottomColor: tokens.border.hairline }]}
      accessibilityRole="button"
    >
      <Text style={[styles.mono, { color: tokens.text.secondary }]}>
        {String(route.topoNumber).padStart(2, '0')}
      </Text>
      <View style={styles.main}>
        <Text style={[styles.name, { color: tokens.text.primary }]} numberOfLines={1}>
          {route.name}
        </Text>
      </View>
      <Text style={[styles.grade, { color: tokens.text.primary }]}>
        {formatGrade(route.gradeFr, gradeSystem)}
      </Text>
    </Pressable>
  );
}
```

---

## 7. Testing Strategy

| Level | Tool | Scope | Target |
|---|---|---|---|
| **Data & Topo Integrity** | `scripts/validate-data.ts` + Jest | All 4 crag JSONs (250 routes / 279 pitches), `gyms.json`, `philippines.json`, grade indices, unique IDs, 100% 1:1 SVG topo coverage on all 12 CRCC sectors | 100% pass gated before every commit/build |
| **Unit Tests** | Jest (`tests/unit/`) | `grades.ts` (all 31 AAJ + 19 Cebu/Danao special grades), `filters.ts`, `seasonality.ts`, `tick-db.ts` (SQLite CRUD, grade pyramid, JSON backup merge) | ≥ 90% branch coverage on `src/lib/` |
| **Component Tests** | `jest-expo` + `@testing-library/react-native` | `SectorTopoCanvas`, `RouteFilterBar`, `GradeDistributionChart`, `LogbookScreen`, `FieldScreen` (emergency `tel:` links, Local Gyms status badges & donation copy) | All critical interactive states |
| **Android Build & Offline Verification** | `npx expo-doctor` + Android Gradle / `adb` | Verify local Android debug APK compiles cleanly against installed SDK 36.1, launches offline with zero redbox/console errors, and `eas.json` production `.aab` config validates | Zero build warnings/errors |
| **iOS Build & Offline Verification** | EAS iOS build + TestFlight (or iOS simulator on a Mac) | Same offline cold-start flow as Android on a real iPhone: Crag → Sector → topo tap → log tick → Undo → relaunch; export to Files and import back | Zero crashes; passes before every App Store submission |

---

## 8. Boundaries

- **Always do:**
  - **Docs-First:** Before implementing any new feature, scope expansion, screen, schema change, or regional crag dataset, update the relevant documentation (`docs/intent/sugbocrags.md`, `SPEC.md`, `docs/design-plan.md`, `docs/design-system.md`, `tasks/plan.md`, `tasks/todo.md`) first, and keep docs synchronized with code (see `CLAUDE.md` and `GEMINI.md`).
  - Run `npm run validate:data`, `npm run typecheck`, and `npm run test` before marking any task complete.
  - Keep minimum interactive touch targets `≥ 48×48dp` on Android and `≥ 44×44pt` on iOS, and follow every screen rule in `docs/design-plan.md` (one orange thing per screen, 52pt primary bottom CTA, hairline rows, `Saved offline` pill).
  - Preserve CRCC 2026 attribution, exact emergency numbers, Danao 70m/80m rope warnings, Danao advance-coordination advisories, and public source links on `gyms.json` / `philippines.json`.
  - Enforce WCAG AA contrast in both `canopy-dark` and `overcast-chalk` themes.
- **Ask first:**
  - Adding any native Expo plugin, Android permission, or iOS `NS*UsageDescription` / entitlement to `app.json` (including photo-picker permissions when live photo uploads are wired).
  - Modifying the canonical `Route` / `Crag` / `TickEntry` schemas after v1 launch.
  - Connecting social data to the backend (enqueuing or reading social records), live photo uploads, crash reporters, or any new external network calls (update `docs/privacy-policy.md`, store disclosures, account deletion, and UGC moderation first). Supabase sign-in and account deletion already exist (§5.11).
- **Never do:**
  - Commit keystores (`*.jks`, `*.keystore`), Google Play service account keys, Apple certificates/keys (`*.p8`, `*.p12`, `*.mobileprovision`), or `THECRAG_API_KEY`.
  - Bundle `CRCC_Cebu_Miniguidebook_2026.pdf` (27.8 MB) into Android `.apk` / `.aab` or iOS `.ipa` assets.
  - Use Ape Bouldering's name, gorilla mark, or copyrighted photos for branding (only list Ape as a factual entry in `gyms.json`).
  - Bypass CAPTCHAs or anti-bot restrictions on theCrag or any third-party site.

---

## 9. Success Criteria

1. **100% Offline Cold Start on Android and iOS:** With Airplane Mode enabled from fresh launch, users can browse all 4 Cebu crags (250 routes / 279 pitches), pinch-zoom all 12 CRCC dot-grid SVG topos, inspect all 11 Danao walls with descriptions & rope warnings, view 5 dark poster WebP photos, switch regions to view `philippines.json`, browse Local Gyms (`gyms.json`), convert grades, dial emergency contacts, and log/undo/export/import ticks in SQLite with zero errors.
2. **Play Store Release Readiness:** Valid `app.json` (`com.sugbocrags.app`, adaptive icon, `edgeToEdgeEnabled: true`), `eas.json` (`preview` APK + `production` signed AAB), clean `npx expo-doctor`, zero invasive permissions, and complete `docs/privacy-policy.md` + `docs/play-store-listing.md`.
3. **App Store Release Readiness:** `app.json` iOS block (`com.sugbocrags.app`, `supportsTablet: false`, `ITSAppUsesNonExemptEncryption: false`, 1024 icon), `eas.json` iOS preview + production profiles, a TestFlight build verified on a real iPhone, the privacy label that matches the build ("Data Not Collected" local-only, "Data Linked to You" with accounts), and complete `docs/app-store-listing.md`.
4. **Data Fidelity:** 100% of CRCC 2026, Danao official sheet, `gyms.json`, and `philippines.json` entries pass `npm run validate:data` with 0 errors.
5. **Visual Craft:** Cohesively executes the **Ape Bouldering black-poster + safety-orange** + **basement.studio / Anduril** specification (`docs/design-system.md` & `docs/design-plan.md`) in both `canopy-dark` and `overcast-chalk` daylight modes.
