# Social Logbook & Backend Schema (Advance Specification)

**Status:** Advance Schema (Frontend-First MVP). The schema is applied to the Supabase project, but the app does not use it for social data yet: only Auth and `delete-account` are called, and the sync outbox is never filled (SPEC §5.11).  
**Related Docs:** [docs/intent/sugbocrags.md](intent/sugbocrags.md) · [SPEC.md](../SPEC.md) · [docs/social-frontend-spec.md](social-frontend-spec.md)

This document defines the relational backend schema, Row-Level Security (RLS) rules, photo storage layout, planned local SQLite v4 migration, and TypeScript repository contracts for SugboCrags' Strava-style social layer. It is authored **ahead of live backend wiring** so the frontend MVP (`docs/social-frontend-spec.md`) builds against exact, production-shaped contracts using local SQLite + mock social data.

---

## 1. Architecture & Offline-First Sync Model

- **Guidebook stays 100% offline:** Bundled JSON datasets (`src/data/crags/*.json`, `gyms.json`, `philippines.json`, `ph-map.json`, `topos/`) remain static in the app binary.
- **On-device SQLite is the source of truth for personal logs:** Climbers log outdoor sessions/sends and indoor gym sessions at the crag or gym with zero signal. Every record gets a client-generated UUIDv4 `id`, `created_at`, and `updated_at`.
- **Soft deletes & sync outbox:** Deletions set `deleted_at` tombstones rather than hard-deleting rows locally until synced. Pending mutations enqueue in `sync_outbox` (`table_name`, `record_id`, `op`, `payload`, `created_at`, `attempts`, `last_error`) and flush when online.
- **Strict Indoor vs. Outdoor Separation:** Indoor gym sessions live in `gym_sessions` and **never** mix into `climbs`, `climb_logs`, `Route ticks`, crag/sector progress, or the outdoor Grade Pyramid.

---

### 1.1 Live sharing model (2026-12-27, replaces the outbox plan above)

- **A copy of each shared log is published, not the logbook.** One `activities` row per shared log, with its sends as a JSON snapshot. `outdoor_sessions`, `climbs`, `climb_logs`, `project_marks` and `gym_sessions` stay on the server unused.
- **Account and profile (phase 2, 2026-12-27).** The session is app-wide. The profile (`handle`, `display_name`, `bio`, `home_region`, `home_gym_id`, `home_crag_id`, `is_private_account`, `accepted_terms_at`) is read from `profiles` and cached in `preferences` under `account.profile.v1`, so it shows offline. Sign-out (this phone only, so it works offline) and account deletion clear the cache, and so does a different user signing in. A profile with no `accepted_terms_at` opens first-time setup once per launch; it can be closed and finished later from Account & Sync. Saving a profile needs a connection. New accounts start public. Signed out, the app uses the on-device profile as before. No logs are uploaded in this phase.
- **Sharing rules (phase 3, 2026-12-27; `src/lib/share.ts`).** Turned on in Account & Sync by a signed-in climber who finished setup; the choice and the published list are per account (`account.sharing.v1.<userId>`). "After turning sharing on" means the record's `createdAt`. A shared post carries the date, place, title, notes, duration, climbs or gym focus, and visibility; never photos, stars or climb-level notes. A climb marked more private than its session is left out of that session, a single climb keeps that privacy when it leaves a session, and a climb logged before opting in is not shared. Signing out, or another account signing in, pauses sharing; it resumes when the account returns, and what was logged in between is shared only through **Share earlier logs too**. The switch is per phone; **Remove shared logs** deletes all the account's posts from any of them. Changes upload about 6 seconds after a save (after Undo expires) and when the app returns to the foreground. **Stop sharing** turns uploading off and deletes all the account's posts; offline, the deletion waits for the next connection. Until phase 4 nothing read posts back.
- **Reading others, report and block (phase 4a; `src/lib/community.ts`, `src/state/CommunityState.tsx`).** A signed-in climber who finished setup sees, in the Feed, their own local logs together with the newest 50 posts row-level security lets them read, and can open a post or its author's page (`/climber/[climberId]`). Others' posts are kept in memory only, so they need a connection; own logs never do. Everything in another climber's post is checked and clipped before it is shown. **Report** (a post or a climber, with a reason and optional details) adds an `open` row to `content_reports`; the team reads them with the service role. **Block** adds `user_blocks`, which hides each side from the other and removes follows; blocked climbers are listed, and can be unblocked, in Account & Sync. Migration `20261229000000_report_and_block.sql` adds the `blocked_climbers()` function (a blocker cannot otherwise read the names they blocked), a default report id, no future dates on posts, and length limits on fields others load. A climber who has blocked you back is listed without a name. Kudos, comments and photos are still not available.
- **Search and follow (phase 4b).** Climbers who finished setup are found by name or handle (`/climbers`). Following a public account works at once; following a private one is a request its owner approves or declines. Decided 2026-12-27: follows of public accounts are instant and removable, so **Followers** posts mean anyone who chose to follow, and the owner can remove or block them. Migration `20261230000000_follows.sql` has the server set the status from the target's privacy, and adds `follow_counts()` so counts include follows the viewer cannot list. The Following feed and the lists are not paged yet, so the Following feed suits a few hundred followed climbers, and the lists read at most 1000 rows, shared between following, followers and requests. The Feed has **All** and **Following**. A pending request stays pending if the account later turns public, and existing followers stay when it turns private.
- **Sharing is opt-in.** Only public or followers logs made after the climber turns sharing on are published; past logs need a separate action. Private logs never leave the phone.
- **Sync is by comparison.** The app compares local logs with a per-account list of what it published (in `preferences`), then uploads changes and deletes removals. It must not run unless the logbook loaded successfully. The `sync_outbox` table is no longer used.
- Migration `20261227000000_live_sharing.sql`: `activities.source_id` (unique per author), `sends`, `gym_focus` and `gym_disciplines`; a shared post cannot be `private`; the three source foreign keys are removed; `summary_text` is limited to 4000 characters; `profiles.home_crag_id` and `accepted_terms_at`; blocking removes follows in both directions. It was applied to the live project on 2026-12-27.
- Migration `20261228000000_social_privacy_gaps.sql`: a private account's followers, and who it follows, are hidden from strangers, reports must be filed as `open`, and app users lose `TRUNCATE`. It was applied to the live project on 2026-12-27.

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
  profiles ||--o{ follows : "follower / following"
  profiles ||--o{ user_blocks : "blocker / blocked"
  profiles ||--o{ content_reports : "reporter"
  profiles ||--o{ outdoor_sessions : "owns"
  profiles ||--o{ climbs : "owns"
  profiles ||--o{ gym_sessions : "owns"
  profiles ||--o{ activities : "authors"

  outdoor_sessions ||--o{ climb_logs : "contains"
  climbs ||--o{ climb_logs : "has"
  climbs ||--o{ project_marks : "tracked by"

  activities ||--o{ activity_photos : "has"
  activities ||--o{ activity_kudos : "receives"
  activities ||--o{ activity_comments : "receives"
```

---

## 3. Relational Backend Schema (Postgres / Supabase DDL)

Target backend: Supabase Postgres (`auth.users` managed by Supabase Auth). All timestamps are `timestamptz` in UTC; calendar dates are `date` (`YYYY-MM-DD`).

```sql
-- 1. Climber Profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  handle text NOT NULL UNIQUE CHECK (handle ~ '^[a-z0-9_]{3,24}$'),
  display_name text NOT NULL CHECK (char_length(trim(display_name)) BETWEEN 1 AND 50),
  bio text CHECK (bio IS NULL OR char_length(bio) <= 240),
  home_region text, -- PhRegion from src/data/regions.ts
  home_gym_id text, -- optional gym id from gyms.json / philippines.json
  home_crag_id text, -- optional crag id from CRAG_DIRECTORY (src/data/index.ts); add via migration before live sync
  avatar_url text,
  preferred_grade_system text NOT NULL DEFAULT 'FR' CHECK (preferred_grade_system IN ('FR', 'YDS', 'UIAA', 'AUS')),
  is_private_account boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Social Graph (Follows)
CREATE TABLE public.follows (
  follower_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'accepted' CHECK (status IN ('accepted', 'pending')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id),
  CHECK (follower_id <> following_id)
);

CREATE INDEX idx_follows_following ON public.follows (following_id, status);

-- 3. Moderation & Safety (App Store / Play Store UGC requirements)
CREATE TABLE public.user_blocks (
  blocker_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

CREATE TABLE public.content_reports (
  id uuid PRIMARY KEY,
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('activity', 'comment', 'profile')),
  target_id uuid NOT NULL,
  reason text NOT NULL CHECK (reason IN ('spam', 'harassment', 'inappropriate', 'misleading', 'other')),
  details text CHECK (details IS NULL OR char_length(details) <= 500),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Outdoor Sessions (1:1 compatible with Logbook v3 `sessions` + duration/title/visibility)
CREATE TABLE public.outdoor_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  crag_id text NOT NULL,
  crag_name text NOT NULL,
  region text NOT NULL,
  date_iso date NOT NULL,
  duration_minutes integer CHECK (duration_minutes IS NULL OR duration_minutes > 0),
  title text CHECK (title IS NULL OR char_length(trim(title)) <= 80),
  notes text,
  visibility text NOT NULL DEFAULT 'followers' CHECK (visibility IN ('public', 'followers', 'private')),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  deleted_at timestamptz
);

CREATE INDEX idx_outdoor_sessions_user_date ON public.outdoor_sessions (user_id, date_iso DESC) WHERE deleted_at IS NULL;

-- 5. Climbs (1:1 compatible with Logbook v3 `climbs` & permanent route_ids)
CREATE TABLE public.climbs (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  crag_id text,
  crag_name text,
  region text,
  route_id text, -- permanent guidebook route ID (SPEC §5.9) when matched/official
  name text,
  grade_text text,
  discipline text CHECK (discipline IS NULL OR discipline IN ('sport', 'multipitch', 'bouldering', 'trad', 'dws')),
  matched_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  deleted_at timestamptz
);

CREATE INDEX idx_climbs_user ON public.climbs (user_id) WHERE deleted_at IS NULL;

-- 6. Climb Logs (1:1 compatible with Logbook v3 `climb_logs`)
CREATE TABLE public.climb_logs (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  climb_id uuid NOT NULL REFERENCES public.climbs(id) ON DELETE CASCADE,
  session_id uuid REFERENCES public.outdoor_sessions(id) ON DELETE SET NULL,
  date_iso date,
  outcome text CHECK (outcome IS NULL OR outcome IN ('sent', 'attempted')),
  tries integer CHECK (tries IS NULL OR tries >= 1),
  send_style text CHECK (send_style IS NULL OR send_style IN ('onsight', 'flash', 'redpoint', 'pinkpoint', 'toprope')),
  pitch_label text,
  stars smallint CHECK (stars IS NULL OR stars BETWEEN 1 AND 5),
  perceived_grade_fr text,
  notes text,
  visibility text NOT NULL DEFAULT 'followers' CHECK (visibility IN ('public', 'followers', 'private')),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  deleted_at timestamptz,
  CHECK ((session_id IS NOT NULL) <> (date_iso IS NOT NULL))
);

CREATE INDEX idx_climb_logs_user ON public.climb_logs (user_id, created_at DESC) WHERE deleted_at IS NULL;

-- 7. Project Marks (1:1 compatible with Logbook v3 `project_marks`)
CREATE TABLE public.project_marks (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  climb_id uuid NOT NULL REFERENCES public.climbs(id) ON DELETE CASCADE,
  date_iso date NOT NULL,
  pitch_label text,
  stars smallint CHECK (stars IS NULL OR stars BETWEEN 1 AND 5),
  perceived_grade_fr text,
  notes text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  deleted_at timestamptz
);

-- 8. Indoor Gym Sessions (Strictly separate from outdoor routes/ticks)
CREATE TABLE public.gym_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  gym_id text, -- nullable for custom/unlisted gyms
  gym_name text NOT NULL CHECK (char_length(trim(gym_name)) BETWEEN 1 AND 80),
  city text,
  region text,
  date_iso date NOT NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes > 0 AND duration_minutes <= 1440),
  focus text NOT NULL CHECK (focus IN ('training', 'hard-climbing', 'projecting')),
  disciplines text[] NOT NULL DEFAULT '{}', -- subset of ('bouldering', 'top-rope', 'lead')
  notes text, -- "what they did"
  visibility text NOT NULL DEFAULT 'followers' CHECK (visibility IN ('public', 'followers', 'private')),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  deleted_at timestamptz
);

CREATE INDEX idx_gym_sessions_user_date ON public.gym_sessions (user_id, date_iso DESC) WHERE deleted_at IS NULL;

-- 9. Unified Feed & Profile Timeline Envelope
CREATE TABLE public.activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('outdoor_session', 'outdoor_send', 'gym_session')),
  source_id text NOT NULL,               -- the log's ID on the author's phone
  sends jsonb NOT NULL DEFAULT '[]',     -- snapshot of an outdoor log's sends
  gym_focus text,                        -- gym sessions only
  gym_disciplines text[] NOT NULL DEFAULT '{}',
  visibility text NOT NULL DEFAULT 'followers' CHECK (visibility IN ('public', 'followers', 'private')),
  occurred_on date NOT NULL,
  duration_minutes integer,
  place_id text, -- crag_id or gym_id
  place_name text NOT NULL,
  region text,
  title text,
  summary_text text,                     -- at most 4000 characters
  kudos_count integer NOT NULL DEFAULT 0 CHECK (kudos_count >= 0),
  comments_count integer NOT NULL DEFAULT 0 CHECK (comments_count >= 0),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  deleted_at timestamptz,
  UNIQUE (author_id, source_id)
);

CREATE INDEX idx_activities_feed ON public.activities (occurred_on DESC, created_at DESC, id DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_activities_author ON public.activities (author_id, occurred_on DESC, created_at DESC) WHERE deleted_at IS NULL;

-- 10. Activity Photos
CREATE TABLE public.activity_photos (
  id uuid PRIMARY KEY,
  activity_id uuid NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  width integer NOT NULL CHECK (width > 0),
  height integer NOT NULL CHECK (height > 0),
  caption text CHECK (caption IS NULL OR char_length(caption) <= 140),
  sort_order smallint NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN 0 AND 4),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_activity_photos_activity ON public.activity_photos (activity_id, sort_order);

-- 11. Kudos & Comments
CREATE TABLE public.activity_kudos (
  activity_id uuid NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (activity_id, user_id)
);

CREATE TABLE public.activity_comments (
  id uuid PRIMARY KEY,
  activity_id uuid NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX idx_activity_comments_activity ON public.activity_comments (activity_id, created_at ASC) WHERE deleted_at IS NULL;
```

---

## 4. Row-Level Security (RLS) Policy Matrix

All tables enable RLS (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`). RLS does not cover `TRUNCATE`, so `anon` and `authenticated` do not hold that privilege (`20261228000000_social_privacy_gaps.sql`).

| Table | `SELECT` | `INSERT` | `UPDATE` / `DELETE` |
|---|---|---|---|
| `profiles` | Anyone not mutually blocked (`user_blocks`) | `auth.uid() = id` | `UPDATE`: `auth.uid() = id`; `DELETE`: service role (`delete-account` Edge Function) only |
| `follows` | Participant (`follower_id = uid` or `following_id = uid`); otherwise accepted follows with neither side blocked, and only if each side is public or the viewer is its accepted follower | `follower_id = uid`, not blocked, and `status = 'pending'` when target `is_private_account = true` | `UPDATE (status)` only by `following_id = uid`; `DELETE` by `follower_id = uid` or `following_id = uid` |
| `user_blocks` | `blocker_id = uid` | `blocker_id = uid` | `blocker_id = uid` |
| `content_reports` | `reporter_id = uid` | `reporter_id = uid` and `status = 'open'` | Service role only |
| `outdoor_sessions`, `climbs`, `climb_logs`, `gym_sessions`, `activities` | Author always; otherwise `deleted_at IS NULL` AND not blocked AND (`visibility = 'public'` OR (`visibility = 'followers'` AND accepted follow exists)); if `profiles.is_private_account = true`, `'public'` posts also require accepted follow | `author_id / user_id = uid` (+ referenced parent FK ownership where the table has one; trigger-managed counters protected) | `author_id / user_id = uid` |
| `project_marks` | `user_id = uid` | `user_id = uid` (+ owned `climb_id`) | `user_id = uid` |
| `activity_photos` | Inherits visibility from parent `activities` row + not blocked | Activity author only (`author_id = uid` and owns parent `activity_id`) | Author of row (`uid`) and owns parent `activity_id` |
| `activity_kudos`, `activity_comments` | Inherits visibility from parent `activities` row + not blocked (comment authors can also view own soft-deleted rows for `UPDATE`) | Authenticated user who can `SELECT` parent `activities` (`author_id / user_id = uid`) | Author of row (`uid`, comment `UPDATE` restricted to `body`/`updated_at`/`deleted_at`); activity author may also delete comments on their own activity |

---

## 5. Photo Storage Contract

- **Supabase Storage bucket:** `activity-photos` (authenticated read via signed URLs or RLS-checked storage policies matching `activities` visibility).
- **Object key format:** `{author_id}/{activity_id}/{photo_id}.webp`
- **Client pre-processing (before upload):**
  - Max **5 photos** per activity.
  - Resize long edge to max `1600px`, encode WebP (`quality ~0.82`), strip all EXIF metadata (including GPS coordinates) on-device before upload.

---

## 6. Planned Local SQLite Migration (Database Version 4)

Database version 3 (`SPEC §5.8`) remains untouched in the current codebase. When Task 18 lands, version 4 performs an **additive-only** migration in one transaction:

1. **Extend `sessions`:**
   - `ALTER TABLE sessions ADD COLUMN duration_minutes INTEGER;`
   - `ALTER TABLE sessions ADD COLUMN title TEXT;`
   - `ALTER TABLE sessions ADD COLUMN visibility TEXT NOT NULL DEFAULT 'followers';`
2. **Extend `climb_logs`:**
   - `ALTER TABLE climb_logs ADD COLUMN visibility TEXT NOT NULL DEFAULT 'followers';`
3. **Add `gym_sessions`:**
   - `id TEXT PRIMARY KEY`, `gym_id TEXT`, `gym_name TEXT NOT NULL`, `city TEXT`, `region TEXT`, `date_iso TEXT NOT NULL`, `duration_minutes INTEGER NOT NULL`, `focus TEXT NOT NULL`, `disciplines_json TEXT NOT NULL DEFAULT '[]'`, `notes TEXT`, `visibility TEXT NOT NULL DEFAULT 'followers'`, `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`, `deleted_at TEXT`.
   - Index on `(date_iso DESC)`.
4. **Add `local_activity_photos`:**
   - `id TEXT PRIMARY KEY`, `activity_kind TEXT NOT NULL`, `target_id TEXT NOT NULL`, `local_uri TEXT NOT NULL`, `remote_path TEXT`, `width INTEGER NOT NULL`, `height INTEGER NOT NULL`, `caption TEXT`, `sort_order INTEGER NOT NULL DEFAULT 0`, `created_at TEXT NOT NULL`.
5. **Add `sync_outbox`:**
   - `id TEXT PRIMARY KEY`, `table_name TEXT NOT NULL`, `record_id TEXT NOT NULL`, `op TEXT NOT NULL`, `payload_json TEXT NOT NULL`, `created_at TEXT NOT NULL`, `attempts INTEGER NOT NULL DEFAULT 0`, `last_error TEXT`.
6. **Backups:** Backup V3 (`JournalBackup`) continues to import/export outdoor records cleanly; Backup V4 will add `gymSessions` alongside `sessions`, `climbs`, `logs`, and `projectMarks`.

---

## 7. Frontend TypeScript Contracts

These interfaces live in `src/data/schema.ts` (or `src/lib/social-types.ts`) and decouple the frontend MVP from the backend implementation:

```typescript
export type ActivityVisibility = 'public' | 'followers' | 'private';

export type GymSessionFocus = 'training' | 'hard-climbing' | 'projecting';

export type GymDiscipline = 'bouldering' | 'top-rope' | 'lead';

export interface ClimberProfile {
  id: string;
  handle: string;
  displayName: string;
  bio?: string;
  homeRegion?: PhRegion;
  homeGymId?: string;
  homeCragId?: string;
  avatarUrl?: string;
  followersCount: number;
  followingCount: number;
  isFollowedByViewer: boolean;
  isViewer?: boolean;
}

export interface GymSession {
  id: string;
  gymId?: string;
  gymName: string;
  city?: string;
  region?: PhRegion;
  dateIso: string; // YYYY-MM-DD
  durationMinutes: number;
  focus: GymSessionFocus;
  disciplines: GymDiscipline[];
  notes?: string;
  visibility: ActivityVisibility;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityPhoto {
  id: string;
  uri: string; // local asset/mock URI in MVP; signed URL in prod
  width: number;
  height: number;
  caption?: string;
}

export interface OutdoorSendSummary {
  routeId?: string;
  name: string;
  gradeText?: string;
  outcome: 'sent' | 'attempted';
  sendStyle?: SendStyle;
  pitchLabel?: string;
}

export type FeedActivityKind = 'outdoor_session' | 'outdoor_send' | 'gym_session';

export interface FeedActivity {
  id: string;
  kind: FeedActivityKind;
  author: ClimberProfile;
  occurredOn: string; // YYYY-MM-DD
  createdAt: string;
  visibility: ActivityVisibility;
  placeId?: string; // cragId or gymId
  placeName: string;
  region?: PhRegion;
  title?: string;
  durationMinutes?: number;
  notes?: string;
  // Outdoor payload
  sends?: OutdoorSendSummary[];
  // Indoor payload
  gymFocus?: GymSessionFocus;
  gymDisciplines?: GymDiscipline[];
  // Social payload
  photos: ActivityPhoto[];
  kudosCount: number;
  viewerHasKudoed: boolean;
  commentsCount: number;
}

export interface ActivityComment {
  id: string;
  activityId: string;
  author: ClimberProfile;
  body: string;
  createdAt: string;
}

export type FeedFilter = 'following' | 'all' | 'outdoor' | 'indoor';

export interface SocialRepository {
  getViewerProfile(): Promise<ClimberProfile>;
  getFeed(filter: FeedFilter): Promise<FeedActivity[]>;
  getActivity(activityId: string): Promise<FeedActivity | null>;
  getComments(activityId: string): Promise<ActivityComment[]>;
  toggleKudo(activityId: string): Promise<void>;
  addComment(activityId: string, body: string): Promise<ActivityComment>;
  getClimberProfile(handle: string): Promise<ClimberProfile | null>;
  getClimberActivities(handle: string): Promise<FeedActivity[]>;
  searchClimbers(query: string): Promise<ClimberProfile[]>;
  toggleFollow(climberId: string): Promise<void>;
}
```

---

## 8. Pre-Launch Store & Privacy Compliance Gates

Before enabling live accounts, cloud sync, or photo uploads in production builds:

1. Update `docs/privacy-policy.md`, `docs/play-store-listing.md` (Google Play Data Safety), and `docs/app-store-listing.md` (App Store Privacy Labels).
2. Implement in-app **Delete Account** flow calling the `delete-account` Edge Function (required by Apple App Store Guideline 5.1.1(v) and Google Play). The Edge Function verifies the caller's JWT and deletes the user via the server-side admin client; `service_role` / `sb_secret_*` keys are never bundled in the app.
3. Wire **Report** (`content_reports`) and **Block User** (`user_blocks`) actions in the UI and RLS policies (required by Apple App Store Guideline 1.2 for UGC).
4. Keep `app.json` Android permissions empty `[]` during this phase; evaluate system photo-picker permissions (`expo-image-picker` / `NSPhotoLibraryUsageDescription`) and update `.github/workflows/ci.yml` guardrails explicitly when live photo uploads are enabled.

---

## 9. Supabase Environment & Live Deployment Contract

- Client environment variables (safe for public Expo bundles when RLS is enabled on all tables):
  - `EXPO_PUBLIC_SUPABASE_URL`
  - `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (preferred over legacy `anon` key)
- When either variable is unset, the app stays in 100% offline local + mock mode with zero network requests.
- Auth methods: **Email + Password** and **Email Magic Link** (no third-party OAuth, keeping the App Store Sign-in-with-Apple exemption).
- Local session storage reuses the existing SQLite `preferences` table (`supabase.auth:*` keys) to avoid extra native dependencies.
- Database migrations live in `supabase/migrations/` (`20261220000000_social_schema.sql` + `20261220000001_social_schema_hardening.sql`); server-side account deletion Edge Function lives in `supabase/functions/delete-account/index.ts`.
- RLS helper functions (`private.is_blocked`, `private.is_accepted_follower`, `private.can_view_owner_content`, `private.can_view_activity`, `private.is_activity_author`) live in the non-exposed `private` schema with `SET search_path = ''`, explicit `auth.uid()` checks, `REVOKE EXECUTE ... FROM PUBLIC, anon`, and scoped `GRANT EXECUTE ... TO authenticated` so RLS policies can invoke them.
