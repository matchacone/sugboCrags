# Social Logbook & Profile — Frontend MVP Specification

**Status:** Approved Scope (Frontend-First MVP)  
**Related Docs:** [docs/intent/sugbocrags.md](intent/sugbocrags.md) · [docs/social-schema.md](social-schema.md) · [docs/design-plan.md](design-plan.md) · [docs/design-system.md](design-system.md)

---

> **Current build (Task 25 phase 4b):** there is no sample content. Signed out, the Feed and Profile show only your own logs; signed in, the Feed has All and Following tabs with other climbers' posts, climber pages show follower counts, and `/climbers` searches by name or handle, with follow requests, report and block. Not built from the text below: follower counters on your own Profile, search by home region, the `/climber/[handle]` route (it is `/climber/[climberId]`), the Following tab's extra buttons, kudos, comments and photo pickers (`docs/social-schema.md` §1.1). Section 8 is historical.
>
> **Account screens (phase 2):** `/setup` is a full screen with the Edit profile fields plus Public/Private, a link to `/legal` and an accept toggle; **Finish setup** stays on the screen with a message if a field is invalid, the handle is taken or there is no connection. Account & Sync shows the handle, or **Finish profile setup**. Edit profile, when signed in, also has Public/Private and saves to the server.

## 1. MVP Scope & Design Token Reuse

- **No visual redesign:** Reuse existing `useTheme().tokens` (`canopy-dark` `#0A0A0A` + safety-orange `#F26A1B` and `overcast-chalk` `#E8E6DF` + `#A8440C`), `typography`, `shape`, hairline borders, and existing UI primitives (`BrandMark`, `InstrumentButton`, `Chip`, `GradeBadge`, `SearchField`, `SheetHeader`, `OfflinePill`, `UndoToast`).
- **One orange focal point per screen:** Follow `docs/design-plan.md` — reserve safety orange for the primary CTA, active tab, or active filter/kudo state.
- **Offline-first guarantee:** Guidebook screens and personal outdoor/indoor logging work 100% offline in Airplane Mode. Social screens read local SQLite logs merged with isolated mock social fixtures (`src/data/mock-social.ts`) through `SocialRepository` (`docs/social-schema.md` §7).

---

## 2. Navigation & Tab Phasing

### 4-Tab Bottom Bar (Live — Task 21)
| Order | Tab Title | Screen | Role |
|---|---|---|---|
| 1 (Landing) | `Feed` | Social Feed (`app/(tabs)/index.tsx`) | Followed climbers' outdoor & indoor logs, photos, kudos, comments |
| 2 | `Explore` | PH Crags & Gyms Map/List (`app/(tabs)/explore.tsx`) | Offline Philippines explorer & Cebu flagship crags |
| 3 | `Routes` | Cross-Crag Route Explorer (`app/(tabs)/routes.tsx`) | Search & filter all 572 routes nationwide (SPEC §5.6.2) |
| 4 | `Profile` | Personal Profile & Logbook (`app/(tabs)/logbook.tsx`) | Unified Activity, Route ticks, My log, Gym, and Backup V4 |

`app/feed.tsx` stays as a compatibility route rendering `FeedScreen` with a back button if navigated to directly.

---

## 3. Screen A — Social Feed (`Feed`)

- **Header:** `BrandMark` and `Feed` title (with breathing room between mark and title) on left; Find Climbers icon button (`/climbers`) on right. Floating `+ Log` pill button sits bottom-right directly above the bottom tab bar (opens Log Type Chooser).
- **Filter Tabs:** `All` (default) · `Following`.
- **Outdoor Activity Card:**
  - Author row: avatar/initials circle, display name, `@handle` (tapping opens `/climber/[handle]`), `OUTDOOR` micro-label, and visibility badge on viewer's own posts.
  - Location & time line: `{cragName} · {region} · {dateIso}` + optional `{duration}` (e.g., `2h 15m`).
  - Optional title + sends summary list (route name, `GradeBadge`, style/tries tag; shows up to 3 lines with `+N more` if longer).
  - Optional notes snippet.
  - Optional horizontal photo strip (up to 5 photos; tapping opens Activity Detail).
  - Footer row: Kudos toggle button + count, Comment button + count (opens `/activity/[activityId]`).
- **Indoor Gym Session Card:**
  - Author row: avatar/initials, display name, `@handle`, `INDOOR` micro-label + focus pill (`TRAINING` | `HARD CLIMBING` | `PROJECTING`).
  - Location & time line: `{gymName} · {city} · {dateIso} · {duration}` (e.g., `1h 30m`).
  - Optional discipline chips (`Bouldering`, `Top rope`, `Lead`).
  - "What they did" notes snippet + optional photo strip + Kudos & Comment footer.
- **Empty & Offline States:**
  - `Following` with 0 followed climbers: clean empty state with **Show all** reset chip and **Find climbers** outline button.
  - `All` with 0 logs: clean empty state (`"No logs yet."`) with **Find climbers** outline button.
  - Offline banner: subtle mono notice when offline (`"Offline — showing local & cached logs"`).

---

## 4. Screen B — Activity Detail & Comments (`/activity/[activityId]`)

- Header via `SheetHeader` with author summary and overflow menu (`...`):
  - **Own activity:** `Edit`, `Change visibility`, `Delete` (with confirmation + Undo where applicable).
  - **Other climber's activity:** `Report` (`content_reports`), `Block user` (`user_blocks`).
- Full breakdown:
  - **Outdoor:** full list of climbs/pitches, grades, styles, tries, stars, notes.
  - **Indoor:** gym, date, duration, focus, disciplines, full "what you did" notes.
- Full-width swipeable/vertical photo gallery (when photos exist).
- Kudos toggle + count.
- Chronological comments list (`author`, relative/ISO timestamp, body) + sticky bottom comment input with **Post** button.

---

## 5. Screen C — Separate Logging Flows

### Log Type Chooser Sheet
Triggered from `+ Log` on Feed or Profile. Presents two clear, separate options:
1. **Outdoor Crag** — Crag, duration, routes & grades sent, style, notes, photos.
2. **Indoor Gym** — Gym, duration, focus (`Training` / `Hard climbing` / `Projecting`), what you did, photos.

### Indoor Gym Session Form (`/entry/gym-session`)
1. **Gym Picker:** Reuses `src/lib/search.ts` across `gyms.json` + `philippines.json` gyms, plus a **Custom gym** text fallback.
2. **Date:** `DateField` (defaults to today).
3. **Duration (required):** Quick chips (`45m`, `1h`, `1.5h`, `2h`, `3h`) + custom hours/minutes inputs (`durationMinutes > 0`).
4. **Focus (required):** Segmented control: `Training` | `Hard climbing` | `Projecting`.
5. **Disciplines (optional):** Multi-select chips: `Bouldering`, `Top rope`, `Lead`.
6. **What did you do? (optional):** Multi-line notes input.
7. **Photos (optional):** MVP local/mock sample photo picker slot (zero camera/gallery permissions required until live photo upload task).
8. **Visibility:** Segmented chips: `Public` | `Followers` (default) | `Private`.
9. **Save:** 52pt primary button (`Save session`) → persists to `gym_sessions` in SQLite, returns to previous screen with `UndoToast`.

### Outdoor Session & Send Form Updates
Extends existing `EntrySheetScreen` / `ClimbForm` / `VisitForm` non-destructively:
- Optional **Duration** field on outdoor sessions (`durationMinutes`).
- Optional **Photos** slot (MVP local/mock sample selector).
- **Visibility** selector (`Public` | `Followers` | `Private`) on sessions and standalone climb logs.
- Preserves all Logbook v3 (`SPEC §5.8`) rules: quick log, sessions, multi-pitch, custom climbs, project marks, and Undo.

---

## 6. Screen D — Personal Profile (`Profile`, evolving `Logbook`)

- **Profile Header:** Avatar/initials, display name, `@handle`, home region, optional home gym / home crag, short bio, tappable `Followers` / `Following` counters, `Edit` button (opens Edit Profile modal with searchable region dropdown/picker, plus catalog home gym and home crag pickers), and existing `Settings` button (`/settings`).
- **Mono Summary Strip:** `OUTDOOR SENDS · INDOOR SESSIONS · CLIMBING DAYS · HARDEST` (strictly separating outdoor sends from indoor sessions).
- **Segmented Sub-Views:**
  1. **Route ticks** (default): Preserves existing `RouteTicksView` (Grade Pyramid, completed official routes, Projects, Partial sends — outdoor official routes only).
  2. **Activity**: Chronological unified list of the user's own past outdoor + indoor logs with filter chips (`All · Outdoor · Indoor · Private`) and year chips, tapping any opens `/activity/[activityId]`.
  3. **My log**: Preserves full outdoor search, crag/source/project filters, and annual/all-time statistics (`MyLogView`).
  4. **Gym**: Dedicated indoor gym session list & focus filters (`GymSessionsView`).
- **Footer:** Offline JSON **Export / Import** Backup V4 controls (exports outdoor journal + `gymSessions`; imports v1, v2, v3, and v4 without duplicates).

---

## 7. Screen E — Climber Profile (`/climber/[handle]`) & Find Climbers (`/climbers`)

- **Climber Profile (`/climber/[handle]`):**
  - Header with avatar/initials, display name, `@handle`, home region/gym, bio, `Followers` / `Following` counts, `Follow` / `Following` toggle button, and overflow menu (`Report`, `Block`).
  - Mono stats strip (`OUTDOOR SENDS · INDOOR SESSIONS · HARDEST`).
  - Chronological list of their visible (`Public` / `Followers`) outdoor and indoor logs; tapping any opens `/activity/[activityId]`.
- **Find Climbers (`/climbers`):**
  - `SearchField` filtering by `@handle`, `displayName`, or `homeRegion`.
  - List of Philippine climbers with `Follow` / `Following` toggle per row; tapping a row opens `/climber/[handle]`.

---

## 8. Mock Social Data & Local Adapter (`src/data/mock-social.ts`)

- Mock climbers, follows, outdoor/indoor feed items, and comments live in `src/data/mock-social.ts` (never in `src/data/crags/*.json`, `gyms.json`, or `philippines.json`, so `npm run validate:data` remains strictly authoritative for real guidebook data).
- Mock activities reference real Philippine crag IDs (`cantabaco`, `poog`, `danao`, `wawa-montalban`), real route IDs, and real gym IDs (`rock-on-boulder-gym`, `climb-central-manila`, etc.).
- Local MVP persistence stores attached sample photos in SQLite `local_activity_photos` and viewer profile edits, follows, blocks, reports, kudos overrides, and local comments under the `preferences` key `social.mvp.state.v1` so changes survive app restarts with zero network calls.

---

## 9. Planned Component & File Map

```text
app/
├── (tabs)/
│   ├── _layout.tsx                 # Future Task 21: Feed · Explore · Routes · Profile
│   ├── feed.tsx                    # Social Feed screen
│   └── logbook.tsx                 # Evolves into Profile (keeps Route Ticks + Backup)
├── activity/[activityId].tsx       # Activity Detail & Comments
├── climber/[handle].tsx            # Other Climber Profile
├── climbers.tsx                    # Find Climbers search & directory
└── entry/gym-session.tsx           # Separate Indoor Gym Session form

src/
├── data/mock-social.ts             # Isolated MVP mock climbers, feed & comments
├── lib/
│   ├── social-types.ts             # Contracts from docs/social-schema.md §7
│   ├── social-repo.ts              # Local SQLite + mock SocialRepository adapter
│   └── gym-sessions-db.ts          # SQLite v4 CRUD for gym_sessions
└── components/social/
    ├── ActivityCard.tsx            # Outdoor & Indoor feed/profile cards
    ├── CommentList.tsx             # Comments thread + composer
    ├── LogTypeChooserSheet.tsx     # Outdoor Crag vs Indoor Gym chooser
    ├── ProfileHeader.tsx           # Avatar, bio, followers/following, mono stats
    └── VisibilityPicker.tsx        # Public / Followers / Private segmented chips
```
