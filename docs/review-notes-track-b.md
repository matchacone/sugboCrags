# UI/UX review: notes for Track B

From a review run on 2026-12-09 on the Android emulator (Pixel 8), in both dark and chalk themes. Track A items from the same review are already fixed on `main`.

## Blocker

1. **Crags tab shows dev text.** "NEXT UP · TASK 7: ..." is the whole tab body. Until the map lands, a plain crag list (name, region, season, route count → `/crag/[cragId]`) is enough to unblock release. File: `app/(tabs)/index.tsx`.

## Major

2. **Token contrast in sun.**
   - `text.muted` is 3.0–3.2:1 in dark and 3.8–4.1:1 in chalk. Raise it to at least 4.5:1 in both themes.
   - `border.strong` is 1.6–1.8:1, and it outlines every chip, button and input, so unselected controls read as loose text. Raise it to about 3:1.
   - File: `src/theme/tokens.ts`.
   - Track A has already moved meaningful labels to `text.secondary`.

3. **Chalk theme on Crags.**
   - The FR and DARK buttons use theme tokens on the always-dark poster, so they measure 2.45:1 with almost no border.
   - The status bar turns black on black.
   - Fix: give `InstrumentButton` an on-poster variant, the way `OfflinePill` has one, and force light status-bar icons over the poster.
   - Files: `app/(tabs)/index.tsx`, `src/components/ui/Primitives.tsx`.
   - Track A added a Dark / Chalk switch in Field, so there is now a second way back.

## Waiting on Track B

4. **The route sheet links nowhere.** It can't open its sector or topo yet. Once `/crag/[cragId]/[sectorId]` exists, Track A will add a "View on topo" link. Tell us the route shape you settle on.

## Already shared (done by Track A, small edits in your files)

- `src/components/ui/Primitives.tsx`: the toast's bottom offset now uses the safe-area inset plus the tab bar height (it was a fixed 84).
- `app/(tabs)/_layout.tsx`: tab labels went from 10px to 11px.
- `src/theme/ThemeProvider.tsx`: theme and grade system now persist across restarts (`src/theme/persist.ts`, expo-sqlite kv-store).

## Glass and corners pass (Track A, 2026-12-09)

Liquid Glass on floating chrome and continuous corners. Rules are in `docs/design-system.md`, section 5. `src/theme/tokens.ts`, `app/(tabs)/index.tsx` and `PosterHeader.tsx` are untouched.

Edits in shared or Track B files:

- `app/(tabs)/_layout.tsx`: the tab bar is now a floating glass pill (`position: 'absolute'`, `tabBarBackground`). Same tabs, icons and labels.
- `app/_layout.tsx`: `sheetCornerRadius` 12 → 28.
- `src/components/ui/Primitives.tsx`: buttons use the 12 control radius, the offline pill 6; the toast is a glass card and sits above the floating tab bar.
- `src/components/ui/SheetHeader.tsx`: now glass and absolutely positioned. Pad sheet scroll content by `SHEET_HEADER_HEIGHT`.
- `src/theme/layout.ts`: adds `TAB_BAR_MARGIN`, `tabBarBottom()`, `tabBarSpace()`.
- `src/theme/ThemeProvider.tsx`: not touched.
- New: `src/theme/shape.ts`, `src/theme/glass.ts`, `src/components/ui/Glass.tsx`. New deps: `expo-glass-effect`, `expo-blur`.

What you need to do:

1. **Crags tab bottom padding.** Screens now run under the tab bar. In `app/(tabs)/index.tsx`, set the scroll content's `paddingBottom` to `tabBarSpace(insets.bottom) + spacing`. Same for any new tab screen.
2. **New rounded things** use `shape.*` from `src/theme/shape.ts`, not `primitives.radius.instrument`.
3. **No glass on content.** `GlassSurface` is for floating chrome only.

## Task 15: data layer is ready for the PH map and region switcher

Contract in SPEC §5.6. Everything is in `src/data`:

- `CRAG_DIRECTORY`: all 27 crags in one shape (4 Cebu `kind: 'full'` → `/crag/[cragId]`, 23 `kind: 'overview'` → summary + source links). Each has `islandGroup`, `region`, `province`, `approxLocation`, `status`.
- `cragsByIslandGroup()`: `[{ islandGroup: 'Luzon' | 'Visayas' | 'Mindanao', crags }]`, sorted by name. Use it for the switcher and the List view.
- `PH_MAP.paths`: 89 island outlines (Natural Earth 1:10m, 28 KB), viewBox `0 0 1000 1400`. Render with `react-native-svg` `<Path d=…>`; fill from tokens.
- `projectToPhMap(lat, lng)`: pin position in that viewBox. Bounds changed to lng 115.7–127.9 so the country isn't stretched sideways.
- Pins are town-level. Draw them as soft dots or areas, not precise markers.
- Regions: `src/data/regions.ts` (`REGION_ISLAND_GROUP`, `ISLAND_GROUPS`). `validate:data` now rejects unknown region names.
- Rebuild the outline with `npm run build:ph-map` (downloads to `.cache/`, git-ignored).
