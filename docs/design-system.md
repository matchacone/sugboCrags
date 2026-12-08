# SugboCrags Design System Specification

**Aesthetic Reference:** Arc'teryx Veilance · Salomon Advanced · ROA Hiking · norda  
**Art Direction:** *"A minimalist matte black technical form nestled in dense, wet tropical foliage — heavily underexposed, deep dark forest green tones, low-key overcast natural lighting, raw 35mm film grain, candid urban outdoor editorial aesthetic, quiet and atmospheric, matte shadows, no harsh highlights."*

---

## 1. Visual Principles

1. **Matte Over Gloss:** Zero neon glows, zero glassmorphism blur, zero shiny gradients, zero heavy drop shadows. Depth is created purely through subtle tonal surface elevation (`#0B0D0C → #121614 → #191F1C`) and `1px` architectural hairlines.
2. **Atmospheric Restraint:** Deep volcanic basalt blacks and wet tropical forest greens dominate 90%+ of the viewport. Color is rationed strictly for functional climbing signals (grade difficulty bands, tick completion, shade seasonality, emergency alerts) — and every accent is desaturated and matte.
3. **Technical Spec Typography:** Every crag and route reads like a woven technical garment tag or Swiss topographic field sheet — crisp grotesque sans for route names and prose, paired with tight uppercase micro-labels (`0.08em` tracking) and tabular monospace (`tabular-nums`) for grades, quickdraws (`14+anchor`), aspect (`S/SE`), and GPS coordinates.
4. **35mm Overcast Texture:** A subtle, pointer-events-none SVG noise film-grain layer (`3.5%` opacity, `mix-blend-mode: overlay`) unifies matte surfaces with tactile print depth — cached inline with zero network cost.
5. **Dual-Environment Utility:**
   - **Default (`[data-theme="canopy-dark"]`):** Signature wet-canopy matte basalt & deep forest green editorial mode.
   - **High-Sun Crag Mode (`[data-theme="overcast-chalk"]`):** One-tap toggle for blazing direct tropical sunlight at Cantabaco/Mansorela — shifts to matte overcast limestone-bone (`#E8E6DF`) and deep basalt ink (`#141715`) while preserving the exact same quiet ROA/norda tonal discipline (never harsh `#FFFFFF` glare).

---

## 2. Three-Layer Token Architecture

Following `Primitive → Semantic → Component` layering so themes switch cleanly without hardcoded colors in components.

### Layer 1: Primitive Tokens (`src/styles/tokens.css`)

```css
:root {
  /* Basalt & Matte Ink Scale */
  --raw-basalt-950: #0a0c0b;
  --raw-basalt-900: #101412;
  --raw-basalt-850: #161b18;
  --raw-basalt-800: #1d2420;
  --raw-basalt-700: #2a332d;

  /* Wet Tropical Canopy Green Scale */
  --raw-canopy-900: #131e17;
  --raw-canopy-800: #1c2d22;
  --raw-canopy-700: #283f30;
  --raw-canopy-500: #466651;
  --raw-canopy-300: #7da188;

  /* Overcast Mist & Limestone Chalk Scale */
  --raw-chalk-50:  #ecebe5;
  --raw-chalk-100: #e2e1da;
  --raw-chalk-200: #c8cac2;
  --raw-chalk-400: #8e968f;
  --raw-chalk-600: #5c645e;

  /* Desaturated Earth & Utility Accents (strictly matte) */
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
/* Default Theme: Wet Canopy Dark (Arc'teryx / ROA / norda matte dark) */
:root,
[data-theme="canopy-dark"] {
  --bg-canvas:          var(--raw-basalt-950);   /* #0a0c0b — main viewport */
  --bg-surface:         var(--raw-basalt-900);   /* #101412 — cards, route lists */
  --bg-surface-raised:  var(--raw-basalt-850);   /* #161b18 — active rows, drawers */
  --bg-canopy-tint:     var(--raw-canopy-900);   /* #131e17 — subtle forest panel */
  --bg-interactive:     var(--raw-basalt-800);

  --border-hairline:    rgba(226, 225, 218, 0.09);
  --border-strong:      rgba(226, 225, 218, 0.20);
  --border-canopy:      rgba(125, 161, 136, 0.24);

  --text-primary:       var(--raw-chalk-100);    /* #e2e1da — 14.5:1 contrast on canvas */
  --text-secondary:     var(--raw-chalk-400);    /* #8e968f — 6.1:1 contrast on canvas */
  --text-muted:         var(--raw-chalk-600);

  --accent-primary:     var(--raw-canopy-300);   /* #7da188 — active filter / primary */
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
  --bg-canvas:          #e8e6df;                 /* matte overcast limestone — zero glare */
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

  --accent-primary:     #233b2c;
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
  --topo-line-active:   var(--text-primary);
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
| **Display Hero** | `Inter Variable` | `clamp(2rem, 5vw, 3.5rem)` / `1.04` | `500`, `-0.03em` | Page titles (`CANTABACO`, `SUGBOCRAGS`) |
| **Section Header** | `Inter Variable` | `1.25rem` / `1.2` | `500`, `-0.02em` | Sector names (`Area 5`, `Cotton Tree Wall`) |
| **Body Editorial** | `Inter Variable` | `0.9375rem` / `1.55` | `400`, `0` | Crag summaries, access notes, ethics |
| **Spec Micro-Label** | `IBM Plex Mono` | `0.6875rem` (11px) / `1.2` | `500`, `+0.09em`, UPPERCASE | `ASPECT · S/SE`, `APPROACH · 10 MIN`, `SECTOR 05` |
| **Technical Metric** | `IBM Plex Mono` | `0.875rem` / `1.2` | `500`, `tabular-nums` | Grades (`7a+`), quickdraws (`14+anchor`), GPS (`10.3064°N`) |

---

## 4. Layout & Signature Structural Grammar

- **Editorial Grid & Hairlines:** Inspired by ROA and norda product sheets — clean `1px` outer and internal dividers, generous asymmetric margins on desktop (`max-w-[1320px]`), edge-to-edge full-bleed matte panels on mobile.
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
| **Grade Pill** | `1px` hairline border, `IBM Plex Mono` tabular | Border shifts to `--border-strong` | Filled matte band tint + high-contrast text | — |
| **Tick Button** | Hollow `1px` square/circle (`44×44` tap area) | Subtle border brighten | Filled matte `--accent-sent` (`✓`) or `--accent-season` (`○` Project) | — |
| **External Link** | Subtle `↗` mono arrow | Underline offset `4px` | — | Offline state shows muted `SIGNAL REQ.` tag |
| **Emergency Dial (`tel:`)** | Matte `--bg-surface-raised` with `--accent-alert` left `2px` stripe | Subtle darken | Instant native phone dialer (works without internet data!) | Blank Barangay entries show muted `VERIFY LOCALLY` |
