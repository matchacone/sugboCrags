# App Store listing: SugboCrags

Bundle ID: `com.sugbocrags.app` · Build: `eas build -p ios --profile production` · Minimum iOS: 16.4 (Expo SDK 58)

## Before you submit

- [ ] Apple Developer Program membership (US$99/year)
- [ ] **Written permission from CRCC** to publish the Cebu Mini Guidebook 2026 route data (App Review may ask about third-party content rights)
- [ ] Support URL and privacy policy URL live (e.g. GitHub Pages)
- [ ] TestFlight build tested on a real iPhone in airplane mode

## App Store Connect

| Field | Value | Limit |
|---|---|---|
| Name | SugboCrags | 30 |
| Subtitle | PH climbing guide, offline | 30 |
| Primary category | Sports | |
| Secondary category | Travel | |
| Keywords | climbing,bouldering,sport climbing,crag,topo,logbook,ticklist,Cebu,Philippines,Cantabaco,Danao | 100 |
| Support URL | TODO | |
| Privacy policy URL | TODO | |
| Copyright | 2026 SugboCrags | |
| Price | Free | |

### Promotional text (170)

```
Offline Philippine climbing guide & logbook. Full Cebu routes, grades, draws, topos, nationwide crags and your logs. Works with no signal. No account needed.
```

### Description

Use the Play full description from `docs/play-store-listing.md` (same copy).

## App Privacy

> Use **Data Not Collected** if shipping local-only (with `EXPO_PUBLIC_SUPABASE_URL` unset). Use the table below if it is set. Sharing logs uploads user content, so declare it (Other User Content) for that build. The team must confirm each row before filling in App Store Connect.

| Category | Data Type | Purpose | Linked to User | Tracking |
|---|---|---|---|---|
| Contact Info | Email Address | App Functionality (account sign-in) | Yes | No |
| Identifiers | User ID (`auth.users.id`) and the handle | App Functionality | Yes | No |
| Contact Info | Name (the display name) | App Functionality | Yes | No |
| User Content | Profile text: bio, home region, gym and crag | App Functionality | Yes | No |
| User Content | Climbing logs and notes, only when sharing is turned on | App Functionality | Yes | No |
| User Content | Reports the user sends, whom they block, and whom they follow | App Functionality (safety) | Yes | No |
| Diagnostics | None | — | — | — |

Confirm whether Supabase server or access logs (for example IP addresses) change these answers.

## App Review Compliance Gates (Accounts and Social)

- **Sign in with Apple (Guideline 4.8):** Exempt — authentication uses Email + Password / Email Magic Link only (no third-party OAuth such as Google). Confirm with the team before submission.
- **Account Deletion (Guideline 5.1.1(v)):** In-app **Profile → Settings → Account & Sync → Delete account** invokes the `delete-account` Edge Function to permanently delete the `auth.users` record and cascade-remove the server-side rows (including the profile). Not yet verified end to end on a device.
- **UGC Moderation (Guideline 1.2):** With Supabase configured, signed-in users see other users' public posts and can report a post or user and block them. A release also needs a named person to act on reports, a published contact address, and terms accepted at setup.

## Age rating

- Local-only build: All questions "None" / "No" → **4+** (or 13+ guidance for outdoor climbing risk).
- Build with Supabase configured: public logs that users choose to share are shown to other signed-in users, with report and block. Answer the UGC questions accordingly.

## Export compliance

`ios.config.usesNonExemptEncryption: false` is set in `app.json`, so no questions at upload.

## Screenshots

| Display | Size | Required |
|---|---|---|
| iPhone 6.9" | 1320×2868 | Yes |
| iPhone 6.5" | 1284×2778 | Only if 6.9" is missing |

Suggested set: Explore map, Sector topo, Route sheet, Profile / My log, Settings & Safety. Do not use older Feed screenshots that show invented sample climbers.

## Review notes

```
SugboCrags is an offline-first climbing guidebook and logbook for the Philippines, with full route guides for Cebu.
No login or account is needed; every guidebook and logging feature is available on first launch, and logs are stored only on the device.
Local-only build: the app makes no network requests.
Build with Supabase configured: optional email sign-in (Profile → Settings → Account & Sync) contacts our backend. The account, its profile and, if the user turns sharing on, their public and followers logs are stored online; sync is not available yet. Signed-in users can search for and follow other users. Signed-in users can read public posts, open a climber's page, and report or block. Signed out, the Feed shows only the logs on the device. Provide a test account here only if reviewers should test sign-in.
All guidebook data is bundled in the app.
Route data is from the CRCC Cebu Mini Guidebook 2026 (Cebu Rock Climbing Community) and the Danao Climbing route sheet. TODO: add a permission statement only once CRCC's written permission is obtained.
Donation details in Settings & Safety → Credits & Support are informational text only; the app takes no payments.
```

## Release checklist

- [ ] `eas build -p ios --profile production`
- [ ] `eas submit -p ios --profile production` (needs an App Store Connect API key; never commit the `.p8`)
- [ ] TestFlight internal testing on a real iPhone
- [ ] Submit for review
