# SugboCrags Design System Specification (React Native / Material Design 3)

> **Branch Experiment (`test/m3-ui-ux-refactor`):** Adapted to **Material Design 3 (M3)** standards in React Native / Expo with branded Cebu safety-orange (`#F26A1B` dark / `#A8440C` chalk) light & dark schemes, full M3 tonal surface hierarchy (`surfaceContainerLowest`–`surfaceContainerHighest`), M3 typography scale (`display`–`label`), M3 shape scale, M3 navigation (`NavigationBar`, `TopAppBar`), M3 component variants, and `48dp` minimum touch targets—while keeping zero extra native dependencies and 100% offline compatibility.

**Aesthetic Reference:** Material Design 3 tonal surfaces paired with SugboCrags' Cebu climbing identity (basalt dark `#0A0A0A`, warm limestone chalk `#E8E6DF`, Cebu safety-orange `#F26A1B` / `#A8440C`, `Inter` + tabular `IBM Plex Mono`, bundled rock/foliage photography).
**Figma & Screen Spec:** [docs/design-plan.md](design-plan.md)

> Never use Ape Bouldering's name, gorilla mark, or photos.

---

## 1. Visual & Mobile Ergonomic Principles (Material Design 3)

1. **M3 Tonal Surface Hierarchy:** Depth and grouping come from M3's 5-step tonal surface container roles (`surfaceContainerLowest → surfaceContainerLow → surfaceContainer → surfaceContainerHigh → surfaceContainerHighest`) plus `outlineVariant` hairlines—never ad-hoc shadows or hardcoded `rgba()` literals.
2. **Branded Safety-Orange Seed (`primary`):** Cebu safety orange (`#F26A1B` in `canopy-dark`, `#A8440C` in `overcast-chalk`) drives `primary`, `primaryContainer`, active navigation pill indicators, primary `FilledButton` / `FAB` CTAs, and active topo lines. Earth-toned climbing semantics map cleanly to `secondary` (moss/canopy), `tertiary` (ochre/season), and `error` (clay/rope & emergency alerts).
3. **M3 Type Scale + Tabular Mono:** Standard M3 roles (`displayLarge/Medium/Small`, `headlineLarge/Medium/Small`, `titleLarge/Medium/Small`, `bodyLarge/Medium/Small`, `labelLarge/Medium/Small`) built on bundled `Inter`, paired with `IBM Plex Mono` (`tabular-nums`) for climbing grades, bolt counts, distances, and coordinates.
4. **Jungle & Rock Imagery:** 5 bundled dark, desaturated, close-cropped WebP photos (`assets/images/*.webp`, `< 700 KB` total) with tokenized poster scrims (`m3.scrimTop`, `m3.scrimBottom`, `m3.onPoster`, `m3.posterSurface`) so zero hex or `rgba()` literals appear in components.
5. **Line Icons:** `lucide-react-native` outline icons (`1.75px` stroke for standard M3 legibility, `20–24dp` inside `48×48dp` touch targets).
6. **Dot Grid & Topo Clarity:** Sector topos sit on a subtle technical dot grid with `20px` transparent touch hit-targets on SVG route lines.
7. **Android Crag Ergonomics & Accessibility:**
   - **Minimum Touch Targets:** Strictly `>= 48×48dp` across all interactive buttons, chips, icon actions, search clear buttons, and toggles.
   - **Edge-to-Edge & Insets:** Transparent Android status and gesture navigation bars with `useSafeAreaInsets()` / `KeyboardAvoidingView` so content never collides with system bars, display cutouts, or the IME keyboard.
   - **Accessibility Semantics:** Every interactive control sets `accessibilityRole`, `accessibilityLabel`, and `accessibilityState` (`selected`, `disabled`, `checked`).
   - **Tactile Restraint:** Subtle `expo-haptics` ticks on primary actions, topo selection, and ascent saves.
   - **Graceful UI States:** Every data-driven screen renders structured M3 loading, empty, and error states (`StateView`) rather than blank views or raw text.
8. **Dual-Environment Utility:**
   - **Dark Theme (`canopy-dark`, default):** Basalt surface (`#0A0A0A`) with elevated tonal containers (`#121212 → #292929`) and safety-orange primary (`#F26A1B`).
   - **Light / High-Sun Theme (`overcast-chalk`):** Warm limestone surface (`#E8E6DF`) with crisp tonal containers (`#F6F4EE → #D2D0C7`) and high-contrast safety-orange primary (`#A8440C`). Never harsh `#FFFFFF` canvas.

---

## 2. Three-Layer Token Architecture (`src/theme/tokens.ts` & `src/theme/m3.ts`)

Implemented in strict TypeScript (`Primitive → M3 ColorScheme & Semantic → Component`). Existing semantic paths (`bg.*`, `text.*`, `border.*`, `accent.*`, `grade.*`, `topo.*`) remain synchronized with `tokens.m3` (`M3ColorScheme`) so React Native views, Android SystemBars, and `react-native-svg` props share one type-safe source of truth.

### M3 Color Scheme Roles (`tokens.m3`)

| M3 Role | `canopy-dark` | `overcast-chalk` | Usage |
|---|---|---|---|
| `primary` | `#F26A1B` | `#A8440C` | Primary `FilledButton`, `FAB`, active topo line, key accents |
| `onPrimary` | `#0A0A0A` | `#F2F2F0` | Text/icons on `primary` fill |
| `primaryContainer` | `#40200E` | `#F7D7C2` | Active `NavigationBar` indicator, selected `FilterChip` / `TonalButton` |
| `onPrimaryContainer` | `#FFD4B8` | `#4A1B03` | Text/icons inside `primaryContainer` |
| `secondary` | `#7DA188` | `#2D593C` | Sent/ticked highlights, secondary tonal surfaces |
| `onSecondary` | `#0B1A10` | `#F2F2F0` | Text/icons on `secondary` |
| `secondaryContainer` | `#1C2D22` | `#D5E3D8` | Secondary tonal containers, selected list rows |
| `onSecondaryContainer` | `#CBE0D1` | `#122B1B` | Text/icons on `secondaryContainer` |
| `tertiary` | `#B8945A` | `#8C6A32` | Prime season, projects, star highlights |
| `onTertiary` | `#1E1609` | `#F2F2F0` | Text/icons on `tertiary` |
| `tertiaryContainer` | `#362A16` | `#EFE2CC` | Season/project tonal containers |
| `onTertiaryContainer` | `#F0DCBA` | `#38280D` | Text/icons on `tertiaryContainer` |
| `error` | `#C76D59` | `#8F3F2D` | Destructive actions, rope/emergency warnings, form errors |
| `onError` | `#1E0B07` | `#F2F2F0` | Text/icons on `error` |
| `errorContainer` | `#442019` | `#F4D5CE` | Error banners, emergency call containers |
| `onErrorContainer` | `#FAD6CE` | `#49180E` | Text/icons on `errorContainer` |
| `surface` / `background` | `#0A0A0A` | `#E8E6DF` | Screen canvas & window background |
| `surfaceContainerLowest` | `#060606` | `#F6F4EE` | Recessed/inset containers & crisp light cards |
| `surfaceContainerLow` | `#121212` | `#F0EEE8` | Elevated cards, list sections |
| `surfaceContainer` | `#171717` | `#E4E2DA` | Standard cards, `NavigationBar`, sheets |
| `surfaceContainerHigh` | `#202020` | `#DCDAD1` | Search bars, dialogs, pressed states |
| `surfaceContainerHighest` | `#2A2A2A` | `#D2D0C7` | Filter chips, highest tonal controls |
| `onSurface` | `#F2F2F0` | `#121614` | Primary ink |
| `onSurfaceVariant` | `#9CA39D` | `#49524C` | Supporting text, subtitles, inactive nav icons |
| `outline` | `#5C645E` | `#6D7570` | Outlined buttons, text fields, chip strokes |
| `outlineVariant` | `rgba(226, 225, 218, 0.12)` | `rgba(16, 20, 18, 0.14)` | Subtle `1px` dividers and card outlines |
| `inverseSurface` | `#E8E6DF` | `#1C1E1D` | M3 `Snackbar` container |
| `inverseOnSurface` | `#121614` | `#F2F2F0` | Text inside `Snackbar` |
| `inversePrimary` | `#A8440C` | `#F26A1B` | Action text (`UNDO`) inside `Snackbar` |

---

## 3. Material 3 Typography Scale (`m3Typography`)

| M3 Role | Font Family | Size / Line-Height | Tracking | Usage |
|---|---|---|---|---|
| `displaySmall` | `Inter_800ExtraBold` | `36 / 40` | `-0.5` | Hero poster titles |
| `headlineLarge` | `Inter_800ExtraBold` | `32 / 38` | `-0.4` | Major screen headers |
| `headlineMedium` | `Inter_800ExtraBold` | `26 / 32` | `-0.2` | Top-level section / crag titles |
| `headlineSmall` | `Inter_600SemiBold` | `22 / 28` | `-0.1` | TopAppBar large titles, profile names |
| `titleLarge` | `Inter_600SemiBold` | `20 / 26` | `0` | TopAppBar titles, sheet titles |
| `titleMedium` | `Inter_600SemiBold` | `16 / 24` | `+0.1` | Card titles, route names, emphasized list rows |
| `titleSmall` | `Inter_600SemiBold` | `14 / 20` | `+0.1` | Subheaders, filter group headers |
| `bodyLarge` | `Inter_400Regular` | `16 / 24` | `+0.15` | Primary reading copy, beta notes |
| `bodyMedium` | `Inter_400Regular` | `14 / 20` | `+0.2` | Descriptions, metadata copy |
| `bodySmall` | `Inter_400Regular` | `12 / 16` | `+0.3` | Helper text, timestamps, captions |
| `labelLarge` | `Inter_600SemiBold` | `14 / 20` | `+0.1` | Button labels, filter chip labels, tabs |
| `labelMedium` | `Inter_600SemiBold` | `12 / 16` | `+0.4` | NavigationBar labels, compact tags |
| `labelSmall` | `Inter_600SemiBold` | `11 / 16` | `+0.5` | Overlines, micro badges |
| `monoMedium` | `IBMPlexMono_500Medium` | `13 / 18` | `0` (`tabular-nums`) | Grades, bolt counts, specs, coordinates |

---

## 4. M3 Navigation & Component Standards

- **Bottom `NavigationBar` (`app/(tabs)/_layout.tsx`):** Edge-to-edge M3 `NavigationBar` (`surfaceContainer`, `outlineVariant` top hairline, `64dp` active indicator pill in `primaryContainer` with `onPrimaryContainer` icon, `labelMedium` labels, bottom safe-area inset handled cleanly). Tabs remain `Feed · Explore · Routes · Profile`.
- **`TopAppBar` (`src/components/ui/M3.tsx`):** Standard M3 top bar with `safe-area` top inset, `48×48dp` navigation icon, `titleLarge` / `headlineSmall` title, and trailing `48×48dp` icon actions.
- **Buttons:** `FilledButton` (`primary` / `onPrimary`, `48–52dp`), `FilledTonalButton` (`secondaryContainer` / `onSecondaryContainer`, `48dp`), `OutlinedButton` (`outline` border, `48dp`), `IconButton` (`48×48dp` circular). `PrimaryButton` and `InstrumentButton` delegate to M3 styling with guaranteed `>= 48dp` touch targets.
- **Cards:** `ElevatedCard` (`surfaceContainerLow` + subtle border) and `OutlinedCard` (`surface` + `outlineVariant`, `16dp` M3 `large` corners) on a consistent `8/12/16/24dp` spacing grid.
- **Chips & Search:** `FilterChip` (`>= 48dp` touch target height, `8dp` `small` corners, `primaryContainer` selected fill with checkmark) and `SearchField` (M3 pill/rounded `surfaceContainerHigh` `SearchBar`, `48dp` clear button).
- **FAB:** `M3Fab` (`56dp` standard or extended pill, `primaryContainer` or `primary` fill with crisp elevation/border).
- **Snackbar (`UndoToast`):** M3 `inverseSurface` / `inverseOnSurface` / `inversePrimary` floating bar anchored safely above the `NavigationBar`.
- **UI States (`StateView`):** Unified M3 loading indicator (`ActivityIndicator` + label), empty state (tonal icon container + `titleMedium` + `bodyMedium` + optional `FilledTonalButton`), and error state (`errorContainer` card + retry action).

---

## 5. Shape Scale (`src/theme/shape.ts`)

| M3 Token | Legacy Alias | Radius | Usage |
|---|---|---|---|
| `extraSmall` | `hairline` / `tag` | `4` / `6` | Drag handle, compact grade badges, tags |
| `small` | — | `8` | Filter chips, compact containers |
| `medium` | `control` | `12` | Inputs, buttons, nested cards |
| `large` | `card` | `16` | Cards, dialogs, snackbar, FAB |
| `extraLarge` | `sheetTop` | `28` | Modal bottom sheets (`topLeft`/`topRight`) |
| `full` | `pill` | `999` | NavigationBar indicator, search bar, pill buttons, avatars |

Every shape preset preserves `borderCurve: 'continuous'` and `concentric(outer, inset)` remains available for nested radii. `GlassSurface` remains available for iOS Liquid Glass / blur overlays where desired, backed by M3 `surfaceContainer` tokens with WCAG `>= 4.5:1` verified contrast (`tests/unit/glass.test.ts`).
