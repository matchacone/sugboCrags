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
Offline Philippine climbing guide & logbook. Full Cebu routes, grades, draws, topos, nationwide crags and your ticks. No signal, no account.
```

### Description

Use the Play full description from `docs/play-store-listing.md` (same copy).

## App Privacy

> Use **Data Not Collected** if shipping local-only (with `EXPO_PUBLIC_SUPABASE_URL` unset). Use **Data Linked to You** below once live accounts are enabled.

| Category | Data Type | Purpose | Linked to User | Tracking |
|---|---|---|---|---|
| Contact Info | Email Address | App Functionality (Auth) | Yes | No |
| Identifiers | User ID (`auth.users.id`) | App Functionality | Yes | No |
| User Content | Photos or Videos (when uploads enabled), Other User Content (climbing logs, comments, bio) | App Functionality | Yes | No |
| Diagnostics | None | — | — | — |

## App Review Compliance Gates (Live Social Accounts)

- **Sign in with Apple (Guideline 4.8):** Exempt — authentication uses Email + Password / Email Magic Link only (no third-party OAuth such as Google).
- **Account Deletion (Guideline 5.1.1(v)):** In-app **Settings → Account → Delete account** invokes the `delete-account` Edge Function to permanently delete `auth.users` and cascade-remove all cloud data.
- **UGC Moderation (Guideline 1.2):** Report content with reason picker (`content_reports`) and Block user (`user_blocks`) on Activity Detail and Climber Profile.

## Age rating

- Local-only build: All questions "None" / "No" → **4+** (or 13+ guidance for outdoor climbing risk).
- Live social accounts build: User-Generated Content enabled → complete App Store Connect UGC rating questionnaire.

## Export compliance

`ios.config.usesNonExemptEncryption: false` is set in `app.json`, so no questions at upload.

## Screenshots

| Display | Size | Required |
|---|---|---|
| iPhone 6.9" | 1320×2868 | Yes |
| iPhone 6.5" | 1284×2778 | Only if 6.9" is missing |

Suggested set: Crags, Sector topo, Route sheet, Logbook pyramid, Field.

## Review notes

```
SugboCrags is a fully offline climbing guidebook and logbook for Cebu, Philippines.
No login or account is needed; every feature is available on first launch.
All data is bundled in the app. Ticks are stored only on the device.
Route data is used with permission from the Cebu Rock Climbing Community (CRCC).
Donation details in the Field tab are informational text only; the app takes no payments.
```

## Release checklist

- [ ] `eas build -p ios --profile production`
- [ ] `eas submit -p ios --profile production` (needs an App Store Connect API key; never commit the `.p8`)
- [ ] TestFlight internal testing on a real iPhone
- [ ] Submit for review
