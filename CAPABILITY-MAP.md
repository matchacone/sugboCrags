# Capability Map: SugboCrags (Android + iOS / Expo · All Philippine Crags)

Modular capability boundaries and dependency direction for SugboCrags (React Native + Expo targeting Android & iOS, covering all Philippine climbing crags with Cebu as the flagship v1 dataset). Each module is independently testable and follows strict one-way dependencies (no cycles).

| Module ID | Responsibility | Depends On |
|---|---|---|
| `data-layer` | Typed JSON datasets (`src/data/crags/*.json` starting with Cebu's `cantabaco`, `poog`, `mansorela`, `danao` and extensible to all Philippine crags; `community`, `gyms`, `philippines`, `grade-conversion`, `cebu-map`, `ph-map`), pure grade/filter/seasonality engines, dataset validator, and optional build-time official theCrag API sync script; published route IDs are permanent (SPEC §5.9) | — |
| `design-system` | Three-layer TypeScript token architecture (`canopy-dark` black-poster + single safety-orange default + `overcast-chalk` high-sun toggle per `docs/design-system.md` & `docs/design-plan.md`), bundled offline fonts (`Inter` + `IBM Plex Mono`), dark jungle/limestone WebP poster backgrounds, Liquid Glass floating chrome, continuous corners, and core UI primitives | — |
| `local-ticklist` | On-device `expo-sqlite` ticklist database (`Onsight`/`Flash`/`Redpoint`/`Pinkpoint`/`Toprope`/`Project`), Undo toast helper, grade pyramid analytics, sector/crag progress calculation, nationwide visit and personal-climb storage (one journal with derived route ticks, sessions and climb history, SPEC §5.8, project statistics and reversible guidebook matching), separate indoor gym session storage (`gym_sessions`), outdoor session duration & visibility, future offline sync outbox readiness, and native JSON export/import backup of ticks and log entries (versioned file format, one-transaction import; `expo-file-system`, `expo-sharing`, `expo-document-picker`) | `data-layer` |
| `svg-topos-and-maps` | Declarative `react-native-svg` sector topo renderer on a technical dot grid with native pinch-to-zoom & pan (`gesture-handler` + `reanimated`, multi-panel Lower/Upper & Left/Main support, right-to-left Mansorela order) and offline Philippines (`ph-map.json`), Cebu island (`cebu-map.json`), and crag approach SVG maps with native maps intents | `data-layer`, `design-system` |
| `crag-explorer` | Expo Router hierarchical Crags → Crag → Sector → Route Sheet screens with nationwide Philippines Region Switcher (Luzon, Visayas, Mindanao — Cebu flagship + all Philippine crags), instant cross-crag search & multi-filter engine, interactive clickable grade distribution charts, and rope-advisory & beta manifests | `data-layer`, `design-system`, `local-ticklist`, `svg-topos-and-maps` |
| `field-utilities` | Global grade system switcher (`FR`/`YDS`/`UIAA`/`AUS`), interactive AAJ grade converter, offline Emergency & Safety quick-sheet (native `tel:` dialer links, top-anchor SVG diagrams, crag ethics, bad-bolt report), Trip Logistics & Notable Places, Local & Nationwide Gyms directory (`gyms.json`, `philippines.json`), and local climbing community attribution/one-tap copy donations | `data-layer`, `design-system` |
| `social-feed-and-profile` | Strava-style chronological social Feed (`Following` / `All` / `Outdoor` / `Indoor`), personal & other climber Profiles (stats, past outdoor + indoor logs, followers/following), kudos, comments, optional activity photos, moderation actions (report/block), and a clean repository contract (`docs/social-schema.md`) backed by local/mock social fixtures in the frontend MVP ahead of live backend sync | `data-layer`, `design-system`, `local-ticklist` |
| `mobile-release` | Expo `app.json` Android + iOS store config (`com.sugbocrags.app`, adaptive/monochrome icons), `eas.json` (dev/preview + production AAB/iOS), Play Console & App Store privacy policy, Data Safety / Privacy Labels, account deletion & UGC moderation readiness before enabling live accounts, and offline device verification | `crag-explorer`, `field-utilities`, `social-feed-and-profile` |

## Build Order

```text
data-layer, design-system
  └──→ local-ticklist, svg-topos-and-maps, field-utilities
         └──→ crag-explorer, social-feed-and-profile
                └──→ mobile-release
```
