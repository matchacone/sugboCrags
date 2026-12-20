# SugboCrags Design System Specification (React Native / Android)

**Aesthetic Reference:** Ape Bouldering Gym, Cebu — [instagram.com/ape_bouldering](https://www.instagram.com/ape_bouldering/) · basement.studio (instrument labels, hairlines, dot grid) · Anduril (spec strips)  
**Art Direction:** *"Near-black poster layouts over dark jungle foliage and close-up rock texture. Heavy white uppercase headlines, one safety-orange word for punch, tiny uppercase captions, thin white line icons. Raw, confident, local."*  
**Figma & Screen Spec:** [docs/design-plan.md](design-plan.md)

> Match the *feel* (palette, type, layout rhythm), not the brand. Never use Ape's name, gorilla mark, or photos.

---

## 1. Visual & Mobile Ergonomic Principles

1. **Black Poster Canvas:** Near-black (`#0A0A0A`, neutral with no green cast) dominates. Content sits like a gym poster: big headline top-left, supporting copy small and below, generous empty space. No gradients, glow, or Material drop-shadows (`elevation: 0`); glass only on floating chrome (section 5). Content depth comes strictly from surface steps (`#0A0A0A → #141414 → #1E1E1E`) and `1px` hairlines.
2. **One Loud Accent:** Safety orange (`#F26A1B` dark / `#A8440C` chalk) is the only saturated color. Use it on **one word or one element per view**: the key word of a headline (`GRADING **SCALE**`), the primary 52pt bottom button, or the selected topo line. The active bottom tab is the only exception. Everything else stays white/grey.
3. **Shout, Then Whisper:** Display headlines are heavy (`800`), uppercase, tightly set, and stack across lines. Body and captions are small, plain, sentence case. Micro-labels and instrument buttons are tiny uppercase with wide tracking (`1px` border, `12` control radius). Grades, draws, and coordinates stay in tabular `IBM Plex Mono`.
4. **Jungle & Rock Imagery:** 5 bundled dark, desaturated, close-cropped WebP photos (`assets/images/*.webp`, `< 700 KB` total): monstera/fern foliage, limestone texture, chalky hands, shoes on rock. Text sits directly on imagery with a dark scrim — never in boxed cards.
5. **Line Icons:** Thin white outline icons (`lucide-react-native`, `1.5px`), optionally inside a `1px` circle for rule/safety lists (code-of-conduct poster style).
6. **Dot Grid & Grain:** Sector topos sit on a subtle technical dot grid (`basement.studio` feel); subtle static film grain (`opacity: 0.035`) adds print texture.
7. **Android Crag Ergonomics:**
   - **Minimum Touch Targets:** `48×48dp` across buttons, tick toggles, and tabs; `52pt` full-width primary bottom CTA (black label on safety-orange fill); `20px` transparent touch hit-targets on SVG topo lines for chalky fingers.
   - **Edge-to-Edge System Bars:** Transparent Android status & gesture navigation bars switching icons automatically with theme state.
   - **Tactile Restraint:** Crisp subtle `expo-haptics` selection ticks on topo line tap and ascent save.
8. **Dual-Environment Utility:**
   - **Default (`canopy-dark`):** Black poster mode above.
   - **High-Sun Crag Mode (`overcast-chalk`):** Off-white limestone (`#E8E6DF`) with black ink (`#121614`) and darker safety orange (`#A8440C`) for midday sun contrast. Never pure `#FFFFFF`.

---

## 2. Three-Layer Token Architecture (`src/theme/tokens.ts`)

Implemented in strict TypeScript (`Primitive → Semantic → Component`) keeping the exact token and theme names (`canopy-dark` / `overcast-chalk`) so React Native `StyleSheet` views, Android SystemBars, and `react-native-svg` props share one type-safe source of truth.

### Layer 1: Primitive Tokens

```ts
export const primitives = {
  basalt: {
    950: '#0A0A0A', // neutral poster black (no green cast)
    900: '#141414',
    850: '#1E1E1E',
    800: '#262626',
    700: '#333333',
  },
  signal: {
    500: '#F26A1B', // safety orange on black (~6.5:1)
    700: '#A8440C', // darker safety orange on chalk (~4.8:1)
  },
  canopy: {
    900: '#131E17',
    800: '#1C2D22',
    700: '#283F30',
    500: '#466651',
    300: '#7DA188',
  },
  chalk: {
    50: '#ECEBE5',
    100: '#F2F2F0', // headline white
    200: '#C8CAC2',
    400: '#8E968F',
    600: '#5C645E',
  },
  earth: {
    ochre400: '#B8945A', // seasonality & project ring
    ochre700: '#5C492B',
    clay400: '#B56552',  // hard grade, rope warning & emergency
    clay700: '#5E3228',
    slate400: '#7C93A3', // multi-pitch & open project
    moss400: '#6F9178',  // sent / ticked indicator
  },
  radius: {
    none: 0,
    xs: 2,
    instrument: 3, // 1px outline instrument labels
    sm: 4,
    pill: 999,
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
  },
} as const;
```

### Layer 2 & 3: Semantic + Component Tokens

| Token Path | `canopy-dark` (Default) | `overcast-chalk` (Midday Sun) | Purpose |
|---|---|---|---|
| `bg.canvas` | `#0A0A0A` | `#E8E6DF` | Screen background & Android window bg |
| `bg.surface` | `#141414` | `#F0EEE8` | Route lists, bottom sheets, panels |
| `bg.surfaceRaised` | `#1E1E1E` | `#DEDCD3` | Pressed rows, drawers, filter chips |
| `bg.canopyTint` | `#131E17` | `#DDE3DC` | Subtle wet-forest panel / selected row tint |
| `bg.interactive` | `#262626` | `#D5D4CB` | Interactive surface hover/press |
| `border.hairline` | `rgba(226, 225, 218, 0.09)` | `rgba(16, 20, 18, 0.11)` | Architectural `1px` dividers |
| `border.strong` | `rgba(226, 225, 218, 0.20)` | `rgba(16, 20, 18, 0.26)` | Instrument outlines, topo contours |
| `text.primary` | `#F2F2F0` | `#121614` (`14.8:1`) | Headline white / deep basalt ink |
| `text.secondary` | `#8E968F` (`6.1:1`) | `#49524C` (`6.6:1`) | Subtitles, metadata, descriptions |
| `text.muted` | `#5C645E` | `#6D7570` | Placeholders, disabled labels |
| `accent.primary` | `#F26A1B` | `#A8440C` | Headline key word, active tab, 52pt CTA, active topo line |
| `accent.onPrimary` | `#0A0A0A` | `#F2F2F0` | Label text on safety-orange fill |
| `accent.season` | `#B8945A` | `#8C6A32` | Prime shade months, project ring |
| `accent.multipitch` | `#7C93A3` | `#3F596B` | Multi-pitch badge & pitch tags |
| `accent.alert` | `#B56552` | `#8F3F2D` | 70m/80m rope warnings, emergency dial, bad bolt |
| `accent.sent` | `#6F9178` | `#2D593C` | Logged send (`✓`) & progress fill |
| `grade.beginner` | `#6F9178` | `#2D593C` | `4` – `5c` |
| `grade.intermediate` | `#B8945A` | `#8C6A32` | `6a` – `6c+` |
| `grade.advanced` | `#B56552` | `#8F3F2D` | `7a` – `7c+` |
| `grade.elite` | `#D4CFC5` | `#121614` | `8a` – `8c` (stark monochrome contrast) |
| `grade.open` | `#7C93A3` | `#3F596B` | `Open` projects |
| `topo.rockFill` | `#1E1E1E` | `#DEDCD3` | Matte cliff silhouette over dot grid |
| `topo.foliageFill` | `#131E17` | `#D1DBD2` | Subtle wet-canopy fringe |
| `topo.lineDefault` | `rgba(226, 225, 218, 0.48)` | `rgba(18, 22, 20, 0.55)` | Unselected route line |
| `topo.lineDimmed` | `rgba(226, 225, 218, 0.16)` | `rgba(18, 22, 20, 0.16)` | Non-selected lines while inspecting one line |
| `topo.lineActive` | `#F26A1B` | `#A8440C` | Active tapped route line (safety orange!) |
| `topo.dotGrid` | `rgba(226, 225, 218, 0.12)` | `rgba(18, 22, 20, 0.12)` | Subtle technical dot-grid background |
| `topo.regionActiveFill` | `rgba(242, 106, 27, 0.24)` | `rgba(168, 68, 12, 0.20)` | Uniform highlight for Philippine regions with crags or gyms |
| `topo.regionSelectedFill` | `rgba(242, 106, 27, 0.42)` | `rgba(168, 68, 12, 0.34)` | Active zoomed region fill |
| `topo.regionStroke` | `rgba(226, 225, 218, 0.18)` | `rgba(18, 22, 20, 0.20)` | Subtle hairline outline for inactive regions |
| `topo.roadMajor` | `rgba(242, 242, 240, 0.42)` | `rgba(18, 22, 20, 0.42)` | Zoom-progressive OSM major highway vectors |
| `topo.roadSecondary` | `rgba(226, 225, 218, 0.24)` | `rgba(18, 22, 20, 0.24)` | Zoom-progressive OSM secondary road vectors |

---

## 3. Typography Scale (Bundled Offline via `expo-font`)

| Role | Font Family | Size / Line-Height | Tracking | Usage |
|---|---|---|---|---|
| **Display Hero** | `Inter_800ExtraBold` | `36 / 34` | `-0.7` (UPPERCASE) | Poster headlines; stack 2 lines; one word in `accent.primary` (`CANTABACO / AREA 5`) |
| **Section Header** | `Inter_800ExtraBold` | `22 / 24` | `-0.2` (UPPERCASE) | Sector names (`COTTON TREE WALL`) |
| **Route Title** | `Inter_500Medium` | `15 / 20` | `-0.1` | Route rows & sheets |
| **Body Editorial** | `Inter_400Regular` | `14 / 22` | `0` | Crag summaries, Danao route beta, ethics |
| **Micro-Label** | `Inter_600SemiBold` | `11 / 14` | `+0.9` (UPPERCASE) | Poster-top captions, instrument button labels |
| **Spec / Metric** | `IBMPlexMono_500Medium` | `12–14 / 16–18` | `0` (`tabular-nums`) | Spec strip (`S/SE FACE · 10 MIN WALK · 11 ROUTES`), grades, draws, GPS |

---

## 4. Screen Grammar & Component State Matrix (Aligned to `docs/design-plan.md`)

- **Always-Visible 4 Tabs:** `Feed · Explore · Routes · Profile` in a floating `60dp` glass pill, `16dp` from the sides, above the bottom safe-area inset (`Feed` opens first). Screens scroll under it and pad their content with `tabBarSpace()`.
- **Single Orange Rule:** One safety-orange focal point per screen (primary 52pt bottom CTA OR active topo line; active tab icon is the sole exception).
- **Saved Offline Pill:** Compact hairline pill (`SAVED OFFLINE`) on screens whose dataset is bundled on-device.
- **Zero Card Soup:** Hairline `56dp` rows, no shadows, no cards inside cards; secondary actions rendered as `1px` outlined instrument labels (`12` control radius, micro caps).

| Component | Default | Pressed / Active | Selected | Offline-Dependent Link |
|---|---|---|---|---|
| **Primary Bottom CTA (52pt)** | Full-width `accent.primary` fill, `accent.onPrimary` uppercase label | Opacity `0.88` + haptic | — | — |
| **Instrument Button** | `1px` `border.strong`, `12` control radius, micro caps | `bg.surfaceRaised` | `border.strong` + `text.primary` | Subtle `SIGNAL REQ.` note |
| **Route Row (`56dp`)** | `bg.surface`, `1px` bottom hairline | `bg.surfaceRaised` | `bg.canopyTint` + `2px` left `accent.primary` bar | — |
| **SVG Topo Line** | `2px` dashed `topo.lineDefault` on dot grid | `3px` solid `topo.lineActive` (safety orange) + haptic | Active line orange, others dim to `0.16` | — |
| **Grade Pill** | `1px` band-color outline, `IBMPlexMono` grade always shown | Slight opacity `0.85` | Subtle band tint | — |
| **Tick Button (`48×48dp`)** | Hollow `1px` box | `bg.surfaceRaised` + haptic | Filled `accent.sent` (`✓`) or `accent.season` (`○` Project) | — |
| **Emergency Dial Row** | `bg.surfaceRaised`, `2px` left `accent.alert` bar | Opens native phone dialer (`tel:`) — works without data! | — | Blank Barangay slots show `VERIFY LOCALLY` |

---

## 5. Glass and curvature

Code: `src/components/ui/Glass.tsx` (`GlassSurface`), `src/theme/glass.ts`, `src/theme/shape.ts`, `src/theme/layout.ts`.

### Where glass is allowed

Floating chrome only. Content stays flat.

| Glass | Not glass |
|---|---|
| Tab bar pill | List rows, route rows, tick rows |
| Sheet headers (route, log, settings) | Cards, emergency rows, gym blocks |
| Filter sheet (the whole sheet; its header stays plain) | Grade badges, chips, buttons, inputs |
| Undo toast | Poster header and screen titles |
| Routes search + grade-chip bar | Sheet footers with the primary button |
| Home floating top bar (`BrandMark` badge in List mode + `Map / List` toggle) | Zoomed region preview panel (`bg.surface`, `1px` `border.strong`, `shape.card`) |

- Never glass on glass. A glass sheet gets a plain header.
- Content scrolls under glass. Pad the scroll content: `tabBarSpace(insets.bottom)` at the bottom of tab screens, `SHEET_HEADER_HEIGHT` at the top of sheets.
- Still one orange per screen. Glass takes its tint from `bg.surface`, never from the accent.

### Material by platform

| Mode | When | How |
|---|---|---|
| `liquid` | iOS 26+ | `expo-glass-effect` `GlassView`, `regular` style, `bg.surface` tint, colour scheme from the app theme |
| `blur` | iOS below 26 | `expo-blur` `BlurView` under a `bg.surface` tint (0.80 dark, 0.90 chalk), `1px` `border.strong` edge |
| `tint` | Android | No blur. `bg.surface` at 0.94 dark, 0.95 chalk, `1px` `border.strong` edge |
| `solid` | Reduce Transparency on | Opaque `bg.surface`, same edge |

- `thick` (whole sheets) adds 0.04 tint so the form on top stays clean.
- The fallback opacities keep `text.secondary` and `accent.primary` at 4.5:1 or better over the busiest backdrop, in both themes. `tests/unit/glass.test.ts` checks this; change the numbers there first.
- Android has no blur by choice: `expo-blur` on Android needs a `BlurTargetView` around everything behind the bar and costs frames on older phones.

### Radius scale

One set, in `shape.ts`. Use the `shape.*` presets, not raw numbers.

| Preset | Radius | Use |
|---|---|---|
| `hairline` | 2 | Sheet handle, colour swatch |
| `tag` | 6 | Grade badges, `ROPE` / `VERIFY LOCALLY` tags, offline pill |
| `control` | 12 | Chips, buttons, inputs, date row, link chips |
| `card` | 16 | Undo toast |
| `sheetTop` | 28 | Top corners of bottom sheets |
| `pill` | 999 | Tab bar |

- Every preset sets `borderCurve: 'continuous'`: squircle corners on iOS. Android ignores it and draws plain rounded corners; no squircle library.
- Nested corners are concentric: inner radius = outer radius − gap. Use `concentric(outer, gap)`. Examples: Undo button in the toast `16 − 8 = 8`; clear button in the search field `12 − 1 = 11`; sheet close button `28 − 4 = 24`.
- Full-bleed rows, emergency rows with the `2px` alert bar, and the progress track stay square. Circles (icon rings) stay circular.
- `primitives.radius.instrument` (3) and `sm` (4) in `tokens.ts` are no longer used by components.
