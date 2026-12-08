# Capability Map: SugboCrags (Android / Expo)

Modular capability boundaries and dependency direction for SugboCrags v1 (React Native + Expo targeting Android / Google Play Store). Each module is independently testable and follows strict one-way dependencies (no cycles).

| Module ID | Responsibility | Depends On |
|---|---|---|
| `data-layer` | Typed JSON datasets (`cantabaco`, `poog`, `mansorela`, `danao`, `community`, `gyms`, `philippines`, `grade-conversion`, `cebu-map`), pure grade/filter/seasonality engines, dataset validator, and optional build-time official theCrag API sync script | — |
| `design-system` | Three-layer TypeScript token architecture (`canopy-dark` black-poster + single safety-orange default + `overcast-chalk` high-sun toggle per `docs/design-system.md` & `docs/design-plan.md`), bundled offline fonts (`Inter` + `IBM Plex Mono`), 5 dark jungle/limestone WebP poster backgrounds, subtle grain overlay, Android edge-to-edge theming, and core UI primitives | — |
| `local-ticklist` | On-device `expo-sqlite` ticklist database (`Onsight`/`Flash`/`Redpoint`/`Pinkpoint`/`Toprope`/`Project`), Undo toast helper, grade pyramid analytics, sector/crag progress calculation, and native Android JSON export/import backup (`expo-file-system`, `expo-sharing`, `expo-document-picker`) | `data-layer` |
| `svg-topos-and-maps` | Declarative `react-native-svg` sector topo renderer on a technical dot grid with native pinch-to-zoom & pan (`gesture-handler` + `reanimated`, multi-panel Lower/Upper & Left/Main support, right-to-left Mansorela order) and offline Cebu island + crag approach SVG maps with native `geo:` Google Maps intents | `data-layer`, `design-system` |
| `crag-explorer` | Expo Router hierarchical Crags → Crag → Sector → Route Sheet screens (plus Philippines Region Switcher from `philippines.json`), instant cross-crag search & multi-filter engine, interactive clickable grade distribution charts, and Danao rope-advisory & beta manifests | `data-layer`, `design-system`, `local-ticklist`, `svg-topos-and-maps` |
| `field-utilities` | Global grade system switcher (`FR`/`YDS`/`UIAA`/`AUS`), interactive AAJ grade converter, offline Emergency & Safety quick-sheet (native `tel:` dialer links, top-anchor SVG diagrams, crag ethics, bad-bolt report), Trip Logistics & Notable Places, Local Gyms directory (`gyms.json`), and CRCC attribution/one-tap copy donations | `data-layer`, `design-system` |
| `android-release` | Expo `app.json` Android Play Store config (`com.sugbocrags.app`, adaptive icon, `edgeToEdgeEnabled`), `eas.json` (dev/preview APK + production AAB), Play Console privacy policy & listing metadata, and Android device/offline verification | `crag-explorer`, `field-utilities` |

## Build Order

```text
data-layer, design-system
  └──→ local-ticklist, svg-topos-and-maps, field-utilities
         └──→ crag-explorer
                └──→ android-release
```
