# Design plan: mobile app

Figma: https://www.figma.com/design/EQfL3DWZIBddY4XriKrnFS
User flows (FigJam): https://www.figma.com/board/kEuupY3uJxBWKqjCMCnlSB

Mode: native mobile (iPhone frame 390×844). Direction: `docs/design-system.md` (black poster, one signal orange).

## Status

| Item | Where | State |
|---|---|---|
| User flows (6 journeys) | FigJam board | Done |
| Tokens: colour (dark + chalk), space, radius | Variables | Done |
| Type styles (10) | Local styles | Done |
| Components: icons (19), Button, Chip, Grade pill, Route row, Tab bar, Offline pill, Toast | Page "Design system" | Done |
| 03 Sector (proof screen) | Page "Screens" | Done |
| 01–02, 04–08 | — | Blocked: Figma Starter plan hit its MCP call limit |
| Social Backend Schema (Advance) | `docs/social-schema.md` | Done |
| Social Frontend MVP Spec | `docs/social-frontend-spec.md` | Done |

## Navigation

4-tab layout: **Feed · Explore · Routes · Profile** (Feed is the initial landing tab).
Explore → Crag → Sector → Route sheet → Log sheet → back to Sector with ✓ and an Undo toast.

## Rules every screen follows

- One orange thing per screen: the primary button, or the active topo line. The active tab is the only exception.
- Primary button at the bottom, full width, 52pt, black label.
- Secondary actions are outline "instrument labels" (1px, 3px radius, micro caps).
- Specs in mono caps on one line: `S/SE FACE · 10 MIN WALK · 11 ROUTES`.
- Grades are mono, outlined in band colour, with the grade text always shown.
- Hairline rows, no shadows, no cards inside cards.
- "Saved offline" pill on any screen whose data is on the device.
- Social Logbook MVP reuses existing `docs/design-system.md` colors, typography, hairlines, and primitives without a visual redesign.

## Screens to build

1. **Crags (home)**: map-first Philippines explorer on a high-resolution offline dot-grid regional SVG map (`ph-map.json`, 18 PSGC regions matching `src/data/regions.ts` with true-aspect proportions, plus a bundled offline Philippine highway & regional roads vector layer built from OpenStreetMap `© OpenStreetMap contributors`, ODbL `motorway`, `trunk`, `primary`, and `secondary` highways that fades in progressively as you zoom in, with visible OSM attribution). Active regions (regions with confirmed, established outdoor crags or open indoor gyms — `full`/`active` crags and `open` gyms; `coming-soon`, `unverified`, and `unknown`-status listings stay out of map pins until confirmed) are uniformly highlighted in tinted safety orange; inactive regions are muted. Tapping a muted region opens its directory listings when available. Crossing into another region by pin clears the previous type filter. Tapping a highlighted region (or quick-jump chip) smoothly zooms the camera to frame that region and opens the bottom preview panel, **without locking the user inside that region**: users can freely pinch-zoom (up to `120×`, neighborhood scale) and pan seamlessly across all neighboring regions with zero dead zones. Once zoomed in, pins across all visible regions render via `projectToPhMap()` (`SPEC §5.6`) with zoom-aware screen-space clustering: nearby pins stay clustered at their true geographic centroid at regional/metro zoom, tapping a cluster zooms into neighborhood scale, and any remaining tightly packed pins fan out along their real bearing with an exact-coordinate anchor dot and hairline leader line. Tapping any pin in any region switches the bottom panel to that pin and region; the SugboCrags logo mark floats on the top-left and a segmented `Map / List` toggle floats on the top-right in both Map and List modes (no full-width header bar; French grades stay the default). Switching to **List** mode is scoped to the picked region: if no region has been picked on the map yet, the list view shows a `"No region picked yet"` prompt with a button to open the map and pick a region; once a region is picked, **List** mode shows that region's crags (Cebu flagship poster cards + overview crags) and indoor gyms, with a `Change region` control for all selected regions.
2. **Crag**: open a full crag from a map preview or list card. Show an exact-grade chart linked to Routes, schematic approach steps for Cantabaco and Poog, name poster, spec strip, season row (best months as 12 ticks), access block (fee, parking, transit, local coordination advisory), sectors list. Primary: **Directions**. Secondary: **Saved offline**. Overview-stage Philippine crags get their own full-screen info page: plain M3 top bar (no poster, because the only photos are of Cebu), status, access notes, summary, sources, and **Walls & routes** as collapsible walls (closed by default when there are several) with route name, grade, length and bolts, credited to theCrag, or "No route list yet". Primary there: **Log visit**. Secondary: **Directions**.
3. **Sector**: open the numbered route list from the crag, with route sheets and rope advisories available offline. CRCC guidebook panels include source and page, zoom controls, a fullscreen view and a numbered selector for overlapping lines. Show a crumb + offline pill, poster title, spec strip, topo on dot grid, numbered route rows. Tapping a line or row selects both.
4. **Route sheet** (bottom sheet, ~70%): number + name, grade pill, mono spec (length, bolts, pitches), pitch table for multipitch, beta notes, sources. Primary: **Log ascent**. Secondary: **Project**.
5. **Log sheet**: style segmented (Onsight / Flash / Redpoint / TR), date (today), stars, perceived grade, note. Pitch picker for multipitch. Primary: **Save**. Returns to Sector with ✓ and the Undo toast.
   - *Planned (SPEC §5.8):* one climb form for every entry point, adding Sent/Attempted, an optional number of tries, a Project toggle and custom route names.
6. **Routes**: all 572 routes nationwide, no region first (SPEC §5.6.2). Search field, then one row of controls: **Crag** (by island group), **Grade**, **Filters**. Rows sit under grade headings (not sticky: on Android that crashed when a search was cleared), under wall headings for one crag, and in one ranked list when searching. Every row names its crag unless one is chosen. Every route opens the same style of sheet.
   - *Search everywhere (SPEC §5.10):* the same field (icon, text, clear button) in Routes, the pickers, My log and the Crags tab. The Crags tab opens it full screen from a glass search button; results are grouped Crags, Gyms, Routes. Category chips preserve the query. Gyms offers Bouldering, Top rope, Lead and On map filters. Gym details open in a scrollable sheet from results, map previews or regional lists. Closing it preserves the current view.
7. **Logbook (evolving to Profile)**: totals in mono, grade pyramid (horizontal bars, band colours), tick list by date. Outline actions: **Export**, **Import**, plus a compact **Settings** button in the header opening the **Settings & Safety** formSheet (Theme, Grade system + AAJ converter, Emergency dial (starts open), Top Anchors with anchor warnings and the bad-bolt report link, CRCC credits/donations).
   - *Upgrade recovery (SPEC §5.8):* shown only if the logbook upgrade fails. Says nothing was deleted; **Retry** and **Export backup**.
   - *Implemented (SPEC §5.8):* `Route ticks | My log` switch. Route ticks: one row per sent route, then **Projects** and **Partial sends**; deleting confirms, and several sends open the climb history. My log: **Log a climb**, **New session**, search, filters, `Activity | Climbs`, climb history, and a session screen with its climbs and **Add a climb**. Selecting Projects reveals All projects, Active and Completed chips in Activity and Climbs. The year chips in My log update the totals and expandable statistics. The heading names the selected year or shows All-time statistics. In climb history, tapping a project mark opens its date and notes editor with Save and discard protection. Backup summaries include standalone climbs. When only standalone climbs remain, Activity offers a shortcut to Climbs. Climb history shows project progress and offers confirmed matching to a guidebook route at the same crag. Each linked custom climb can be unlinked individually.
8. **00 Feed (target home tab)**: Strava-style chronological feed of outdoor sends/sessions and indoor gym sessions (`All · Following`), with optional photos, kudos, comments, Find Climbers, and a bottom-right floating `+ Log` button above the tab bar. Currently shows only your own logs; the tabs, kudos, comments, photos and Find Climbers are hidden until live (Task 25). See `docs/social-frontend-spec.md` §3.
9. **08 Indoor Gym Session Sheet & Outdoor Form Updates**: Log Type Chooser separating **Outdoor Crag** vs. **Indoor Gym**; Indoor Gym Session form records gym, date, duration, focus (`Training · Hard climbing · Projecting`), disciplines, "what you did" notes, optional photos, and visibility; Outdoor forms add optional duration, photos, and visibility. See `docs/social-frontend-spec.md` §5.
10. **09 Activity Detail & Comments**: Full outdoor climbs/pitches or indoor gym session breakdown, photo gallery, kudos, comments list + composer, and own/other overflow actions (`Edit / Visibility / Delete` or `Report / Block`). See `docs/social-frontend-spec.md` §4. Today only the owner actions are built.
11. **10 Climber Profile & Find Climbers**: Other climber profile (`/climber/[handle]`) with `Follow / Following` toggle, public stats, and past logs; Find Climbers (`/climbers`) with `SearchField` and suggested PH climbers. See `docs/social-frontend-spec.md` §7. Hidden until live (Task 25 phase 4).

States to draw for each: empty (no ticks, no results), offline (no change; the data is local), and the chalk theme for high sun.

## Research used (Refero)

- Styles: Ape Bouldering (primary), basement.studio (instrument labels, mono metadata, hairlines, dot grid), Anduril (spec strip).
- Flows: Train Fitness 7158/7159 and The Outsiders 10296/10299 (log in a sheet with defaults, one Save, return to an updated screen); komoot 8358/8386 (route detail with save offline, region search to map + list).
- Screens: komoot route details (spec row, single bottom CTA), Dropset finish sheet (dark bottom-sheet logging), Train saved toast.

## Note

**Resolved (2026-12-09):** Going native with **React Native + Expo (TypeScript)** targeting **Android / Google Play Store** first (signed `.aab` via EAS Build, iOS-ready codebase). `SPEC.md` (v2.0), `docs/design-system.md`, `tasks/plan.md`, and `tasks/todo.md` are now aligned to this stack.
