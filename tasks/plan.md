# Implementation Plan: SugboCrags

## Overview

Build **SugboCrags**, a free, offline-first Progressive Web App (PWA) digital climbing guidebook and personal logbook for all 4 major Cebu limestone crags (**Cantabaco**, **Poog**, **Mansorela**, and **Danao Crag** — **250 routes / 279 pitches across 23 sectors**). The app combines the Arc'teryx / Salomon / ROA / norda overcast matte basalt & wet tropical foliage editorial aesthetic (including 5 bespoke 35mm editorial WebP photographs and a quiet midday-sun light toggle) with custom interactive SVG sector topos, an offline SVG Cebu island map, instant cross-crag filtering, local IndexedDB ticklist & grade pyramid analytics, an offline emergency/safety quick-sheet, and zero-config Vercel deployment.

## Architecture Decisions

- **Pure Client-Side Offline PWA (`Vite + React 19 + TS + Tailwind v4 + vite-plugin-pwa`):** All 250 routes, 12 interactive SVG topo definitions, self-hosted fonts (`@fontsource-variable/inter` + `@fontsource/ibm-plex-mono`), and 5 compressed overcast editorial WebP images precache in one Workbox pass (`< 3.0 MB`), guaranteeing 100% airplane-mode operation at the crag.
- **Zero-Cycle Module Boundaries:** Strictly follow [CAPABILITY-MAP.md](../CAPABILITY-MAP.md) bottom-up: `data-layer` & `design-system` → `local-ticklist`, `svg-topos-and-maps`, `field-utilities` → `crag-explorer` → `pwa-offline`.
- **Declarative SVG Topo Geometry:** Represent Cantabaco (6 sectors), Poog (5 sectors), and Mansorela (1 sector, right-to-left) as clean normalized vector paths (`src/data/topos/*.ts`) with generous `18px` invisible touch hit-targets, zoom/pan, and synchronized route-list selection. Danao sectors render rich route manifests with star ratings, lengths, 70m/80m rope warnings, descriptions, equippers, and first ascents.
- **Local-First Persistence (`IndexedDB` via `idb`):** Store personal ticks/projects/beta notes locally with schema-versioned JSON export/import backup and duplicate-safe merge.
- **Vercel Static SPA Routing:** Ship `vercel.json` with SPA rewrite (`/(.*) → /index.html`) and strict `no-cache` headers on `sw.js` / `manifest.webmanifest` plus immutable cache headers on hashed assets.

## Dependency Graph

```text
Task 1: Project Scaffold, Tooling & Vercel Config
  ├── Task 2: Data Index, Validator & Optional theCrag Sync Script
  │     ├── Task 3: Domain Engines (Grades, Filters, Seasonality) + Unit Tests
  │     └── Task 4: Local Ticklist IndexedDB Store & JSON Backup + Unit Tests
  └── Task 5: Design System Tokens, Self-Hosted Fonts & App Shell
        └── Task 6: 5 Overcast 35mm Editorial WebP Photos & Crag Visuals
              └── Task 7: Offline SVG Cebu Island Map + Home Page
                    ├── Task 8: Crag Dossier Page & Clickable Grade Distribution Chart
                    ├── Task 9: Interactive SVG Topo Engine (Cantabaco, Poog, Mansorela)
                    │     └── Task 10: Sector Workspace Page (Synchronized Topo + Route Manifest)
                    ├── Task 11: Cross-Crag Route Explorer & Multi-Filter Page
                    ├── Task 12: Personal Logbook Drawer, Grade Pyramid & Backup UI
                    └── Task 13: Field Guide Page (Emergency Dial, Safety, Anchors, AAJ Converter, CRCC Support)
                          └── Task 14: PWA Precaching, Offline E2E Playwright Verification & Build Polish
```

## Task List Summary

Detailed acceptance criteria, files, and verification commands are recorded in [tasks/todo.md](todo.md).

### Phase 1: Foundation & Domain Logic
- [ ] **Task 1:** Scaffold Vite + React + TS + Tailwind v4 + Vitest + Vercel config
- [ ] **Task 2:** Build typed dataset loader (`src/data/index.ts`), `validate-data.ts`, and optional `sync-thecrag.ts`
- [ ] **Task 3:** Implement pure domain engines (`grades.ts`, `filters.ts`, `seasonality.ts`) with full unit tests
- [ ] **Task 4:** Implement IndexedDB local ticklist store, pyramid calculator & JSON export/import with unit tests

### Checkpoint 1: Foundation Verified
- [ ] `npm run validate:data`, `npm run typecheck`, `npm run test`, and `npm run build` all green

### Phase 2: Design System, Editorial Visuals & Home/Crag Views
- [ ] **Task 5:** Implement 3-layer design tokens (`canopy-dark` / `overcast-chalk`), self-hosted fonts, 35mm grain layer & responsive App Shell
- [ ] **Task 6:** Generate & optimize 5 overcast 35mm WebP editorial photographs (`hero-cebu`, `cantabaco`, `poog`, `mansorela`, `danao`)
- [ ] **Task 7:** Build offline interactive SVG Cebu Island Map & editorial Home Page
- [ ] **Task 8:** Build Crag Dossier Page (header photo, seasonality shade strip, clickable grade chart, access/advisories, sector list)

### Checkpoint 2: Visual Identity & Navigation Verified
- [ ] Visual inspection on mobile (`390×844`) and desktop (`1280×800`) in both `canopy-dark` and `overcast-chalk` themes

### Phase 3: Interactive SVG Topos, Sector Workspace & Explorer
- [ ] **Task 9:** Author declarative SVG topo geometry for all 12 CRCC guidebook sectors (Cantabaco 0–5, Poog 1–4 + Meteor, Mansorela R→L)
- [ ] **Task 10:** Build interactive `SectorTopoCanvas` (tap/hover highlight, zoom/pan, multi-panel toggle) & Sector Workspace Page
- [ ] **Task 11:** Build island-wide Route Explorer Page (instant search + multi-filter across all 250 routes)

### Checkpoint 3: Core Crag Experience Verified
- [ ] Component tests for SVG topo & filters pass; Cantabaco Area 5, Poog Area 1, Mansorela R→L, and Danao rope warnings verified visually

### Phase 4: Ticklist UI, Field Guide & Offline PWA Verification
- [ ] **Task 12:** Build Quick-Tick Drawer, Route Detail Sheet & Logbook Page (grade pyramid, projects, JSON export/import)
- [ ] **Task 13:** Build Field Guide Page (offline Emergency quick-dial, top-anchor SVG diagrams, crag ethics, notable places, AAJ converter, CRCC donations)
- [ ] **Task 14:** Configure Workbox PWA precaching, icons, offline indicator & Playwright airplane-mode E2E verification

### Checkpoint 4: Launch Ready
- [ ] Total precache `< 3.0 MB`, zero console/network errors in offline mode, `npm run build` & `npm run test:e2e` green

## Parallelization Opportunities

- **Tasks 3 & 4** (domain engines vs. IndexedDB tick store) are independent once Task 2 lands.
- **Task 6** (generating 5 editorial WebP images via `image-generator`) can run in parallel with **Task 5** (tokens & shell).
- **Tasks 11, 12, and 13** (Explorer, Logbook UI, Field Guide) can be built in parallel after Checkpoint 2.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Dense SVG topos (Cantabaco Area 5: 30 lines, Mansorela: 20 lines) become cramped on 390px phone screens | High | Use generous `18px` invisible touch hit-targets, built-in `1x / 1.5x / 2.25x` zoom + drag pan, and full-screen topo expand modal |
| 5 editorial photos bloat PWA precache past target | Medium | Resize to 1600px max width and compress to WebP (`q=78`), keeping each image ~70–130 KB (~550 KB total) |
| iOS Safari Service Worker / IndexedDB edge cases | Medium | Use `vite-plugin-pwa` standard `registerType: 'autoUpdate'`, include `apple-touch-icon` & `apple-mobile-web-app-capable`, and always expose one-tap JSON tick backup |
| Danao 70m/80m rope warnings missed by visiting climbers | High | Render a dedicated matte clay-red `ROPE ADVISORY` spec pill directly on route rows and detail sheets for every route with `ropeWarning` |
| Over-dark matte text loses legibility in tropical midday sun | Medium | Enforce `≥ 6:1` secondary text contrast in `canopy-dark` AND place the `overcast-chalk` daylight toggle directly in the 48px top bar |
