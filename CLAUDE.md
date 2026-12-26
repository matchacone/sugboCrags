# SugboCrags — Agent & Contributor Instructions (Docs-First)

> This file is mirrored in `GEMINI.md`. Keep `CLAUDE.md` and `GEMINI.md` synchronized whenever project rules change.

## 1. Docs-First Rule (Mandatory)

SugboCrags is a **Docs-First** repository. Documentation is the single source of truth — never treat code as ahead of docs.

1. **Auto-context & Read before writing:** A `SessionStart` hook (`.agents/hooks.json`) automatically injects live git state, open `tasks/todo.md` items, and the `app/` + `src/` file tree at the start of every session. Before starting any non-trivial task, proactively read the relevant docs and target source files without waiting to be asked:
   - Scope & goals: `docs/intent/sugbocrags.md`
   - Architecture & contracts: `SPEC.md`, `CAPABILITY-MAP.md` (inlined below), `docs/social-schema.md`
   - Visuals & screens: `docs/design-system.md`, `docs/design-plan.md`, `docs/social-frontend-spec.md`, `docs/review-notes-track-b.md`
   - Execution & ownership: `tasks/plan.md`, `tasks/todo.md`
2. **Update docs BEFORE implementing code:** Whenever you change scope, add a screen/flow, change data schemas (`src/data/schema.ts`), add a new Philippine crag dataset, or alter architecture/tokens, **update the relevant doc(s) first** (in the same commit or an earlier docs commit) before writing implementation code.
3. **Keep docs synchronized on completion:** When finishing a task, check off completed items in `tasks/todo.md` and `tasks/plan.md`, and update `SPEC.md` or `docs/design-plan.md` if any route path, component contract, or dataset count changed.
4. **No silent assumptions:** If a requirement conflicts with the docs or is underspecified, surface the conflict and update the docs with the user before coding.

---

## 2. Project Scope — All Philippine Crags

- **Product:** Free, non-commercial, offline-first **Android & iOS** climbing guidebook and Strava-style social logbook (React Native + Expo, TypeScript) covering **all Philippine climbing crags and indoor gyms** (Luzon, Visayas, Mindanao), with separate outdoor send/session and indoor gym session logging, following, photos/comments, and personal profile pages.
- **Flagship v1 Dataset (Cebu):** Complete route and topo coverage for **Cantabaco, Poog, Mansorela, and Danao Crag** (`250 routes / 279 pitches across 23 sectors`).
- **Nationwide Expansion Model:** All other Philippine crags start as source-backed entries in `src/data/philippines.json` (with public `sources` and `confidence` tags, plotted on offline `src/data/ph-map.json`) and graduate incrementally to full offline crag datasets under `src/data/crags/<crag-id>.json` with sectors, routes, logistics, and optional SVG topos as verified public or community-approved datasets are curated.
- **No source, no listing:** Every crag, gym, route, and guidebook entry must cite verifiable public/community sources. Never fabricate grades, bolts, lengths, or access info.

---

## 3. Team Split & Ownership

- **Track A (Chrislyr):** Data loader/validator (`src/data/index.ts`, `scripts/`), pure domain engines (`src/lib/`), SQLite ticklist & backup (`src/lib/tick-db.ts`, `src/state/`), Routes Explorer (`app/(tabs)/routes.tsx`), Route/Log sheets & Logbook (`app/route/`, `app/log/`, `app/(tabs)/logbook.tsx`), Field screen (`app/(tabs)/field.tsx`), store/build verification.
- **Track B (Design Lead):** Design tokens & primitives (`src/theme/`, `src/components/ui/`), poster imagery (`assets/images/`), Crags Home & cards (`app/(tabs)/index.tsx`, `src/components/crags/`), Offline Maps & Philippines switcher (`src/components/map/`, `src/components/philippines/`), Crag Dossier (`app/crag/[cragId].tsx`), SVG Topo geometry & pinch-zoom Sector screen (`src/data/topos/`, `src/components/topo/`, `app/crag/[cragId]/[sectorId].tsx`).
- **Phase 5 (Shared):** Nationwide Philippine crag onboarding (`Tasks 15–16`).

---

## 4. Verification Commands

Run these before committing code changes:

```bash
npm run validate:data   # Schema, routes, gyms, philippines.json, grade indices
npm run typecheck       # tsc --noEmit (strict TypeScript)
npm run lint            # eslint . --max-warnings=0
npm run test            # Jest unit & component suites
npx expo-doctor         # Expo SDK & native dependency health
```

Automated CI runs in GitHub Actions (`.github/workflows/ci.yml`) on every pull request and push to `main`:
- **`quality`:** `validate:data`, `typecheck`, `lint`, `test`, `audit:check` (high/critical `npm audit` with documented waivers in `scripts/check-audit.ts`), plus repo guardrails (zero Android permissions in `app.json`, PDF excluded from `.easignore` & `metro.config.js`).
- **`bundle`:** `npx expo export --platform android` to verify Metro/Hermes bundling and confirm no `.pdf` is bundled.
- **`doctor` (advisory):** `npx expo-doctor` (non-blocking so upstream Expo patch releases do not break unrelated PRs).
- **Dependabot:** `.github/dependabot.yml` checks weekly for `npm` and `github-actions` updates.

---

## 5. Non-Negotiable Guardrails

- **Offline-First Guidebook & Logging (Cloud Social Layer: Prototype):** Guidebook data and personal outdoor/indoor logging must always work 100% offline in Airplane Mode. With `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` unset the app makes no network calls. When they are set, live Supabase email sign-in, account deletion and the account profile run (`app/account.tsx`, `app/setup.tsx`); and opt-in sharing uploads a copy of public and followers logs (`src/lib/share.ts`); private logs never leave the phone. Signed in, the Feed also shows other climbers' public posts and climber pages, with report and block; signed out it shows only local logs. There is no sample content, and follows, search, comments, kudos and photos are hidden until they are live. The old sync outbox is unused (`SPEC.md` §5.11; planned design in `docs/social-schema.md`). Before shipping live social features to a store, update `docs/privacy-policy.md`, store disclosures, account deletion, and UGC report/block flows.
- **Zero Invasive Permissions:** Never add GPS/location, contacts, or `CALL_PHONE` permissions. Keep `app.json` Android permissions empty `[]` until live photo uploads are implemented (matching CI guardrails); evaluate the system photo picker only then. Use native `tel:`, `geo:` / Apple Maps URLs, Share Sheet, and document picker.
- **Design System Discipline:** Follow `docs/design-system.md` (Material Design 3 tonal hierarchy seeded from Cebu safety-orange `#F26A1B` dark / `#A8440C` high-sun `overcast-chalk` `#E8E6DF`, `m3Shape.*` / `shape.*` continuous corners, `m3Typography`, edge-to-edge M3 `NavigationBar`, `GlassSurface` reserved for floating sheet chrome, `>= 48dp` interactive touch targets, and `tabBarSpace()` bottom padding on tab screens). Never hardcode hex/rgba colors in screens/components — always read from `useTheme().colorScheme` (or `useTheme().tokens` for domain/topo colors).
- **Copyright & Attribution:** Never bundle `CRCC_Cebu_Miniguidebook_2026.pdf` (27.8 MB) into app assets. Never use Ape Bouldering's name, logo, or photos for branding. Respect CRCC, Danao Climbing, and local Philippine climbing community attribution and access advisories.
- **Low-RAM Local Android Builds:** When building locally on laptops with ≤16 GB RAM, never run Gradle and the Android emulator simultaneously; build `x86_64` with `--no-daemon --max-workers=2` first, then run the emulator with `-memory 2048 -cores 2`.

---

## 6. Capability Map (Auto-Inlined)

@[Capability Map](CAPABILITY-MAP.md)
