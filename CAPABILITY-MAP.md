# Capability Map: SugboCrags

Modular capability boundaries and dependency direction for SugboCrags (v1). Each module is independently testable and follows strict one-way dependencies (no cycles).

| Module ID | Responsibility | Depends On |
|---|---|---|
| `data-layer` | Typed JSON datasets (`cantabaco`, `poog`, `mansorela`, `danao`, `community`, `grade-conversion`, `cebu-map`), grade conversion engine, dataset validator, and optional build-time official theCrag API sync script | — |
| `design-system` | Three-layer CSS token architecture (`canopy-dark` matte basalt/forest default + `overcast-chalk` high-sun toggle), self-hosted fonts, 35mm film grain layer, 5 bespoke overcast editorial WebP visuals, and core accessible UI primitives | — |
| `local-ticklist` | On-device ascent storage (`IndexedDB` with `localStorage` fallback), tick CRUD (`Onsight`/`Flash`/`Redpoint`/`Pinkpoint`/`Toprope`/`Project`), grade pyramid analytics, sector progress calculation, and JSON export/import | `data-layer` |
| `svg-topos-and-maps` | Declarative vector topo renderer (multi-panel Lower/Upper & Left/Main support, right-to-left ordering for Mansorela, pinch/zoom/tap route highlight) and offline Cebu island + crag approach SVG maps with GPS links | `data-layer`, `design-system` |
| `crag-explorer` | Hierarchical Crag → Sector → Route navigation, instant cross-crag search & multi-filter engine, interactive clickable grade distribution charts, and route detail drawer/sheet | `data-layer`, `design-system`, `local-ticklist`, `svg-topos-and-maps` |
| `field-utilities` | Global grade system switcher (`FR`/`YDS`/`UIAA`/`AUS`), interactive AAJ grade converter, offline Emergency & Safety quick-sheet (`tel:` dial links, top-anchor visual SVG diagrams, crag ethics, bad-bolt report), Trip Logistics, Notable Places, and CRCC attribution/donations | `data-layer`, `design-system` |
| `pwa-offline` | Vite Workbox service worker precaching manifest, install prompt/status indicator, offline verification suite, and static deployment configuration | `crag-explorer`, `field-utilities` |

## Build Order

```text
data-layer, design-system
  └──→ local-ticklist, svg-topos-and-maps, field-utilities
         └──→ crag-explorer
                └──→ pwa-offline
```
