# SugboCrags Design System Specification

**Aesthetic Reference:** Ape Bouldering Gym, Cebu — [instagram.com/ape_bouldering](https://www.instagram.com/ape_bouldering/)  
**Art Direction:** *"Near-black poster layouts over dark jungle foliage and close-up rock texture. Heavy white uppercase headlines, one safety-orange word for punch, tiny uppercase captions, thin white line icons. Raw, confident, local."*

> Match the *feel* (palette, type, layout rhythm), not the brand. Never use Ape's name, gorilla mark, or photos.

---

## 1. Visual Principles

1. **Black Poster Canvas:** Near-black (`#0A0A0A`) dominates. Content sits like a gym poster: big headline top-left, supporting copy small and below, generous empty space. No gradients, glass, or glow; depth comes from surface steps (`#0A0A0A → #141414 → #1E1E1E`) and `1px` hairlines.
2. **One Loud Accent:** Safety orange (`--raw-signal-500`) is the only saturated color. Use it on **one word or one element per view**: the key word of a headline (`GRADING **SCALE**`, `DON'T BE A **CRUX.**`), the active tab, the primary action, the selected topo line. Everything else stays white/grey.
3. **Shout, Then Whisper:** Display headlines are heavy, uppercase, tightly set, and can break across lines (`MEET THE / APE TRIBE`-style stacking). Body and captions are small, plain, sentence case. Micro-labels are tiny uppercase with wide tracking. Grades, draws, and coordinates stay in tabular mono.
4. **Jungle & Rock Imagery:** Photos are dark, desaturated, close-cropped: monstera/fern foliage, limestone texture, chalky hands, shoes on rock. Text sits directly on imagery with a dark scrim, never in boxed cards.
5. **Line Icons:** Thin white outline icons (Lucide, `1.5px`), optionally inside a `1px` circle for rule/safety lists (as in a code-of-conduct poster).
6. **Grain:** Keep the subtle noise layer (`3.5%`, `mix-blend-mode: overlay`) for print texture.
7. **Dual-Environment Utility:**
   - **Default (`[data-theme="canopy-dark"]`):** Black poster mode above.
   - **High-Sun Crag Mode (`[data-theme="overcast-chalk"]`):** Off-white limestone (`#E8E6DF`) with black ink and a darker orange for contrast. Never pure `#FFFFFF`.

---

## 2. Three-Layer Token Architecture

Following `Primitive → Semantic → Component` layering so themes switch cleanly without hardcoded colors in components.

### Layer 1: Primitive Tokens (`src/styles/tokens.css`)

```css
:root {
  /* Poster Black Scale (neutral, no green cast) */
  --raw-basalt-950: #0a0a0a;
  --raw-basalt-900: #141414;
  --raw-basalt-850: #1e1e1e;
  --raw-basalt-800: #262626;
  --raw-basalt-700: #333333;

  /* Safety Orange Signal (the one loud accent) */
  --raw-signal-500: #f26a1b;    /* on black: ~6.5:1 */
  --raw-signal-700: #a8440c;    /* on chalk: ~4.8:1 */

  /* Wet Tropical Canopy Green Scale */
  --raw-canopy-900: #131e17;
  --raw-canopy-800: #1c2d22;
  --raw-canopy-700: #283f30;
  --raw-canopy-500: #466651;
  --raw-canopy-300: #7da188;

  /* Overcast Mist & Limestone Chalk Scale */
  --raw-chalk-50:  #ecebe5;
  --raw-chalk-100: #f2f2f0;
  --raw-chalk-200: #c8cac2;
  --raw-chalk-400: #8e968f;
  --raw-chalk-600: #5c645e;

  /* Muted Utility Accents (grade bands, status; never compete with orange) */
  --raw-ochre-400: #b8945a;     /* Sun/seasonality & project ring */
  --raw-ochre-700: #5c492b;
  --raw-clay-400:  #b56552;     /* Hard/elite grade & bad-bolt warning */
  --raw-clay-700:  #5e3228;
  --raw-slate-400: #7c93a3;     /* Multi-pitch & Mansorela highland tag */
  --raw-moss-400:  #6f9178;     /* Sent / ticked indicator */

  /* Typography */
  --font-sans: 'Inter Variable', -apple-system, BlinkMacSystemFont, sans-serif;
  --font-mono: 'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace;

  /* Spacing & Geometry (sharp architectural restraint) */
  --radius-none: 0px;
  --radius-xs: 2px;
  --radius-sm: 4px;
  --radius-pill: 999px;
}
```

### Layer 2: Semantic Tokens (Theme-Aware)

```css
/* Default Theme: Black Poster (Ape Bouldering-style) */
:root,
[data-theme="canopy-dark"] {
  --bg-canvas:          var(--raw-basalt-950);   /* #0a0a0a — main viewport */
  --bg-surface:         var(--raw-basalt-900);   /* #141414 — route lists, sheets */
  --bg-surface-raised:  var(--raw-basalt-850);   /* #1e1e1e — active rows, drawers */
  --bg-canopy-tint:     var(--raw-canopy-900);   /* #131e17 — subtle forest panel */
  --bg-interactive:     var(--raw-basalt-800);

  --border-hairline:    rgba(226, 225, 218, 0.09);
  --border-strong:      rgba(226, 225, 218, 0.20);
  --border-canopy:      rgba(125, 161, 136, 0.24);

  --text-primary:       var(--raw-chalk-100);    /* #f2f2f0 — headline white */
  --text-secondary:     var(--raw-chalk-400);    /* #8e968f — 6.1:1 contrast on canvas */
  --text-muted:         var(--raw-chalk-600);

  --accent-primary:     var(--raw-signal-500);   /* #f26a1b — headline key word, active tab, primary action */
  --on-accent:          var(--raw-basalt-950);   /* black text on orange fills */
  --accent-season:      var(--raw-ochre-400);    /* #b8945a — prime months / project */
  --accent-multipitch:  var(--raw-slate-400);    /* #7c93a3 — multi-pitch badge */
  --accent-alert:       var(--raw-clay-400);     /* #b56552 — emergency / bad bolt / 8a+ */
  --accent-sent:        var(--raw-moss-400);     /* #6f9178 — logged send */

  /* Grade Band Matte Indicators (muted, readable, never neon) */
  --grade-beginner:     #6f9178;                 /* 4 – 5c */
  --grade-intermediate: #b8945a;                 /* 6a – 6c+ */
  --grade-advanced:     #b56552;                 /* 7a – 7c+ */
  --grade-elite:        #d4cfc5;                 /* 8a+ (stark bone monochrome badge) */
  --grade-open:         #7c93a3;                 /* Open project */
}

/* Optional High-Sun Crag Theme: Overcast Chalk Light */
[data-theme="overcast-chalk"] {
  --bg-canvas:          #e8e6df;                 /* off-white limestone — no glare */
  --bg-surface:         #f0eee8;
  --bg-surface-raised:  #dedcd3;
  --bg-canopy-tint:     #dde3dc;
  --bg-interactive:     #d5d4cb;

  --border-hairline:    rgba(16, 20, 18, 0.11);
  --border-strong:      rgba(16, 20, 18, 0.26);
  --border-canopy:      rgba(40, 63, 48, 0.28);

  --text-primary:       #121614;                 /* 14.8:1 contrast */
  --text-secondary:     #49524c;                 /* 6.6:1 contrast */
  --text-muted:         #6d7570;

  --accent-primary:     var(--raw-signal-700);
  --on-accent:          #f2f2f0;
  --accent-season:      #8c6a32;
  --accent-multipitch:  #3f596b;
  --accent-alert:       #8f3f2d;
  --accent-sent:        #2d593c;

  --grade-beginner:     #2d593c;
  --grade-intermediate: #8c6a32;
  --grade-advanced:     #8f3f2d;
  --grade-elite:        #121614;
  --grade-open:         #3f596b;
}
```

### Layer 3: Component Tokens

```css
:root {
  /* Interactive SVG Topo Canvas */
  --topo-bg:            var(--bg-surface);
  --topo-rock-fill:     var(--bg-surface-raised);
  --topo-rock-stroke:   var(--border-strong);
  --topo-foliage-fill:  var(--bg-canopy-tint);
  --topo-line-default:  rgba(226, 225, 218, 0.48);
  --topo-line-dimmed:   rgba(226, 225, 218, 0.16);
  --topo-line-active:   var(--accent-primary);
  --topo-line-sent:     var(--accent-sent);
  --topo-anchor-stroke: var(--text-secondary);

  /* Spec Table & Route Rows */
  --row-height-mobile:  56px;
  --row-border:         var(--border-hairline);
  --row-hover-bg:       var(--bg-surface-raised);
  --row-selected-bg:    var(--bg-canopy-tint);

  /* Film Grain Overlay */
  --grain-opacity:      0.035;
}

[data-theme="overcast-chalk"] {
  --topo-line-default:  rgba(18, 22, 20, 0.55);
  --topo-line-dimmed:   rgba(18, 22, 20, 0.16);
  --grain-opacity:      0.025;
}
```

---

## 3. Typography & Spec-Tag Scale

| Role | Font | Size / Line-Height | Weight & Tracking | Usage |
|---|---|---|---|---|
| **Display Hero** | `Inter Variable` | `clamp(2.5rem, 8vw, 4.5rem)` / `0.95` | `800`, `-0.02em`, UPPERCASE | Poster headlines, may stack over 2 lines; one key word in `--accent-primary` (`CANTABACO / AREA 5`) |
| **Section Header** | `Inter Variable` | `1.5rem` / `1.05` | `800`, `-0.01em`, UPPERCASE | Sector names (`COTTON TREE WALL`) |
| **Body Editorial** | `Inter Variable` | `0.9375rem` / `1.55` | `400`, `0` | Crag summaries, access notes, ethics |
| **Micro-Label** | `Inter Variable` | `0.6875rem` (11px) / `1.2` | `600`, `+0.08em`, UPPERCASE | Poster-top captions & spec labels (`ASPECT · S/SE`, `APPROACH · 10 MIN`) |
| **Technical Metric** | `IBM Plex Mono` | `0.875rem` / `1.2` | `500`, `tabular-nums` | Grades (`7a+`), quickdraws (`14+anchor`), GPS (`10.3064°N`) |

---

## 4. Layout & Signature Structural Grammar

- **Poster Grid & Hairlines:** Headline top-left, small copy beneath, lots of black space; clean `1px` dividers, generous asymmetric margins on desktop (`max-w-[1320px]`), edge-to-edge full-bleed matte panels on mobile.
- **Zero Card Soup:** Never nest cards inside cards inside cards. Route lists are crisp tabular hairline rows (like a precision field manifest); metadata strips sit in unified horizontal spec bands separated by `1px` vertical dividers.
- **Mobile-First Crag Navigation:**
  - **Top Bar (`48px`):** Minimal wordmark `SUGBOCRAGS` + subtle `OFFLINE READY` dot + global `FR / YDS` switcher + quiet theme toggle.
  - **Bottom Tab Bar (Mobile, `56px` + safe area):** 4 focused tabs — `Crags`, `Routes`, `Logbook`, `Field` (Emergency / Safety / Logistics / Converter).
- **Split Topo Workspace (Desktop `≥ 1024px`):** Sticky interactive SVG topo canvas on the left (`58%`) paired with synchronized scrollable route manifest on the right (`42%`). On mobile, collapsible sticky SVG topo above the route list with a single-tap fullscreen expand button.

---

## 5. Component State Matrix

| Component | Default | Hover / Focus | Active / Selected | Disabled / Offline-Only |
|---|---|---|---|---|
| **Route Row** | `bg-surface`, `1px` bottom hairline | `bg-surface-raised`, subtle left `2px` accent bar | `bg-canopy-tint`, synchronized SVG topo highlight | — |
| **SVG Topo Line** | `2px` dashed `--topo-line-default` | `2.5px` solid `--text-primary` | `3px` solid `--topo-line-active`, anchor pulse off (static crisp ring), others dim to `0.16` | — |
| **Grade Pill** | `1px` hairline border, `IBM Plex Mono` tabular | Border shifts to `--border-strong` | Filled band tint + high-contrast text | — |
| **Tick Button** | Hollow `1px` square/circle (`44×44` tap area) | Subtle border brighten | Filled matte `--accent-sent` (`✓`) or `--accent-season` (`○` Project) | — |
| **External Link** | Subtle `↗` mono arrow | Underline offset `4px` | — | Offline state shows muted `SIGNAL REQ.` tag |
| **Emergency Dial (`tel:`)** | Matte `--bg-surface-raised` with `--accent-alert` left `2px` stripe | Subtle darken | Instant native phone dialer (works without internet data!) | Blank Barangay entries show muted `VERIFY LOCALLY` |
