# SugboCrags

A free, non-commercial, offline-first climbing guidebook and logbook for the Philippines, for Android and iOS. Built with React Native, Expo and TypeScript.

- **Guidebook:** full offline route guides for four Cebu crags (Cantabaco, Poog, Mansorela and Danao): 250 routes, 279 pitches and 23 sectors. Twelve CRCC sectors have zoomable schematic topos.
- **Routes tab:** those 250 routes and 322 reference routes listed on theCrag at 8 other crags, in one list by grade.
- **Nationwide directory:** the app lists 35 crags (the 4 full Cebu guides plus 31 source-backed overview listings elsewhere) and 37 gyms (3 in Cebu plus 34 elsewhere), plus 5 guidebooks, across Luzon, Visayas and Mindanao on an offline Philippines map. Overview listings are not route guides; 8 of them also show a reference route list credited to theCrag (in development, not for release until permission is given).
- **Logbook:** one journal of climbs, sessions, attempts, sends, partial sends and projects. Route ticks are derived from it. Indoor gym sessions are logged separately. Backups are JSON files shared through the system share sheet.
- **Social screens (prototype):** signed out, the Feed and Profile show only your own logs, kept on the device. With the Supabase environment variables set, there is optional email sign-in, account deletion, a profile, opt-in sharing of logs, and reading other climbers' posts with report and block (SPEC §5.11). Climbers can also be searched for and followed. Kudos, comments and photos are not available yet.

The guidebook and personal logging work with no signal.

## Status

Work in progress and not release-ready. Automated checks pass, but almost nothing has been verified on a real device or an iPhone, and live sign-in and account deletion have not been tested end to end. The honest list is in [tasks/todo.md](tasks/todo.md): every unchecked "checked on a device" box is still open.

The invented sample climbers, comments and photos have been removed; the Feed shows your own logs and, signed in, real shared posts (SPEC §5.11).

## Quick start

You need Node.js 22 (the version CI uses) and npm. The project uses Expo SDK 58.

```bash
npm ci
npx expo start
```

EAS build profiles `development`, `preview` and `production` are in `eas.json`. Local native builds are `npm run android` and `npm run ios`.

Optional email sign-in: copy `.env.example` to `.env` and set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Leave them unset to run fully offline.

## Checks

Run these before committing code:

```bash
npm run validate:data   # datasets, route IDs, topo coverage, grade indices
npm run typecheck       # tsc --noEmit
npm run lint            # eslint . --max-warnings=0
npm run test            # Jest unit and component tests
npx expo-doctor         # Expo SDK and dependency health
```

CI runs the same checks plus `npm audit`, repository guardrails and an Android bundle export. See `.github/workflows/ci.yml`. `expo-doctor` is advisory there.

## Project layout

| Path | What is in it |
|---|---|
| `app/` | Expo Router screens. Tabs: Feed, Explore, Routes, Profile. |
| `src/data/` | Bundled datasets, schema, validator, SVG topo geometry |
| `src/lib/` | Pure logic and SQLite: grades, search, journal, backup, social sync |
| `src/components/`, `src/theme/`, `src/state/` | UI, design tokens, app state |
| `supabase/` | Server schema migrations (planned social features) and the `delete-account` Edge Function |
| `scripts/` | Data validator, map and icon builders, optional theCrag sync |
| `tests/` | Jest unit and component tests |
| `docs/`, `tasks/` | Specs, design, store and privacy documents, plan and task list |

## Documentation

This is a **Docs-First** repository: docs are the source of truth, and they are updated before the code that changes them. Start here:

| Read | For |
|---|---|
| [docs/intent/sugbocrags.md](docs/intent/sugbocrags.md) | Scope and goals |
| [SPEC.md](SPEC.md) | Architecture, data and backup formats, project structure |
| [CAPABILITY-MAP.md](CAPABILITY-MAP.md) | Module boundaries |
| [docs/design-system.md](docs/design-system.md), [docs/design-plan.md](docs/design-plan.md) | Visual system and screens |
| [docs/social-schema.md](docs/social-schema.md), [docs/social-frontend-spec.md](docs/social-frontend-spec.md) | Social backend and frontend |
| [tasks/plan.md](tasks/plan.md), [tasks/todo.md](tasks/todo.md) | Plan, tasks and what is still unchecked |
| [docs/upgrade-test/README.md](docs/upgrade-test/README.md) | Testing a database upgrade on a device |
| [CLAUDE.md](CLAUDE.md), [GEMINI.md](GEMINI.md) | Contributor and agent rules (keep them in sync) |

## Data, sources and attribution

Every crag, gym, route and guidebook entry must cite a verifiable public or community source. Grades, bolts, lengths and access details are never invented.

Cebu route data comes from the CRCC Cebu Mini Guidebook 2026 (Cebu Rock Climbing Community) and the Danao Climbing route sheet. Respect their attribution and the access advisories in the app, including Danao's advance-coordination requirement. The guidebook PDF is a reference file only: it must never be bundled into the app. This is enforced in `.easignore`, `metro.config.js` and CI. Do not use Ape Bouldering's name, logo or photos for branding.

## Privacy and permissions

The app requests no Android runtime permissions and no location, camera or contacts access. A local-only build collects no data and makes no network requests. A build with Supabase configured contacts Supabase for sign-in and account deletion. Today the server receives only the account email, the sign-in credentials Supabase manages, and a placeholder profile. It does not receive logs, gym sessions, comments, kudos or photos. See [docs/privacy-policy.md](docs/privacy-policy.md), which lists the points the team still has to confirm.

## License

No license file has been added yet. The team still needs to choose one.
