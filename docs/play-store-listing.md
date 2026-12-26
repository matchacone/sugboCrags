# Google Play listing: SugboCrags

Package: `com.sugbocrags.app` · Build: `eas build -p android --profile production` (AAB)

## Before you submit

- [ ] Google Play developer account (one-time US$25), identity verified
- [ ] **Written permission from CRCC** to publish the Cebu Mini Guidebook 2026 route data (Play asks about content rights)
- [ ] Support email set in `docs/privacy-policy.md` and Play Console
- [ ] Privacy policy hosted at a public URL (e.g. GitHub Pages for `docs/privacy-policy.md`)
- [ ] New personal developer accounts: closed test with 12+ testers for 14 days before production access
- [x] The invented sample climbers, comments and photos were removed (Task 25 phase 2, SPEC §5.11).
- [ ] Team confirms the Data Safety answers below, especially the items marked "confirm"

## Store listing

| Field | Value | Limit |
|---|---|---|
| App name | SugboCrags: PH Climbing | 30 |
| Short description | Offline Philippine climbing guide & logbook: Cebu routes, topos, PH crags. | 80 |
| Category | Sports | |
| Tags | Climbing, Outdoors, Travel | |
| Contact email | TODO | |
| Privacy policy URL | TODO | |

### Full description

```
Philippine climbing routes and crags, in your pocket. No signal needed.

SugboCrags is a free, offline-first climbing guidebook and logbook for the Philippines — launching with full route guides for Cebu (Cantabaco, Poog, Mansorela, and Danao) plus a growing nationwide directory of crags, gyms, and guidebooks across Luzon, Visayas, and Mindanao.

GUIDEBOOK (CEBU FLAGSHIP + EXPANDING NATIONWIDE)
• 250 routes and 279 pitches across 23 sectors in Cebu, with more Philippine crags onboarding region by region
• Grades, quickdraw counts, pitch lengths and rope warnings
• Switch between French, YDS, UIAA and Australian grades
• Season and shade notes for each crag

LOGBOOK
• Log outdoor climbs and sessions: official guidebook routes or your own climbs, with tries, onsight, flash, redpoint, pinkpoint, top rope, partial sends and projects
• Track project progress, annual and all-time stats, and the grade pyramid
• Log indoor gym sessions separately from outdoor climbing
• Export and import your whole log as a backup file

SAFETY
• Emergency contacts, anchor setup guidance and crag ethics, in Settings & Safety
• Local and nationwide Philippine climbing gyms, with offline details

ALL ACROSS THE PHILIPPINES
• Source-backed directory of 35 crags (full route guides for 4 in Cebu, sourced listings for 31 more) and 37 gyms, plus 5 guidebooks, across Luzon, Visayas and Mindanao, expanding with full route datasets over time
• One search across crags, gyms, routes and your climbs

[USE ONE CLOSING LINE]
Local-only build (EXPO_PUBLIC_SUPABASE_URL unset): Everything works offline. No account. No ads. No data collected.
Build with Supabase configured: The guidebook and your personal log work fully offline, and no account is needed. You can optionally sign in with your email; your climbs are stored online only if you turn on sharing. No ads.

Cebu route data from the CRCC Cebu Mini Guidebook 2026 (Cebu Rock Climbing Community) and the Danao Climbing route sheet. SugboCrags is non-commercial. Support local route development from Settings & Safety → Credits & Support.
```

### Copy rules for social features

Signed out, the Feed and Profile show only the logs on your device. Signed-in users can see each other's public posts, and report or block. No photos are uploaded.

- Do not put following, sharing, photo uploads, community or sync in the title, descriptions, screenshots or release notes.
- Do not use older Feed screenshots that show invented climbers.
- Planned and not available: following climbers, sharing activity, comments and kudos between users, photo uploads, and sync across devices. Add them to the copy only when they work.

## Graphics

| Asset | Size | Status |
|---|---|---|
| App icon | 512×512 PNG, 32-bit | Done: `assets/store/play-icon-512.png` |
| Feature graphic | 1024×500 PNG/JPG | Done: `assets/store/feature-graphic.png` |
| Phone screenshots | 2–8, 9:16, min 1080px short side | TODO: Explore map, Sector topo, Route sheet, Profile / My log, Settings & Safety (not older Feed screenshots with sample data) |

## Data safety

> Use the **Local-only MVP** answers if shipping with `EXPO_PUBLIC_SUPABASE_URL` unset. Use the **Build with Supabase configured** answers if it is set. Do not use the planned social answers until social sync exists.

### Local-only MVP (no Supabase env configured)
| Question | Answer |
|---|---|
| Does your app collect or share any required user data types? | **No** |
| Is all user data encrypted in transit? | Not applicable (no data is transmitted) |
| Do you provide a way for users to request data deletion? | Not applicable (uninstall deletes local data) |

### Build with Supabase configured (optional sign-in, sharing, report and block)
Reflects what reaches the server today (SPEC §5.11, `docs/privacy-policy.md`). The team must confirm each row before filling in the Play Console.

| Question | Answer |
|---|---|
| Does your app collect or share data? | **Collects**, shares nothing with third parties. No ads, no analytics |
| Data types collected | Personal info: email address. Personal info: user IDs (the account ID and the generated placeholder handle). Both are for account management and app functionality |
| App activity: climbing logs (optional sharing) | Collected and stored only when the user turns sharing on |
| Profile (optional accounts) | Name, user ID (handle), and other info the user types (bio, home region, gym and crag) are collected and stored |
| App activity: follows | Collected when a signed-in user follows someone |
| App activity: reports and blocks | Collected when a signed-in user reports or blocks someone |
| Data types **not** collected today | Comments, photos, kudos, location, contacts |
| Is collection optional? | Yes. Sign-in is optional and the app works without it |
| Is all user data encrypted in transit? | Yes, Supabase is reached over HTTPS (confirm) |
| Account & data deletion | In-app: **Profile → Settings → Account & Sync → Delete account**. A web link for deletion requests may be required (confirm against Play's account deletion requirements) |
| Server logs | Confirm whether Supabase keeps access logs such as IP addresses, and whether that changes the answers |

### Planned: when social sync ships (do not select yet)
Shared logs (user content), reports and blocks are collected when a signed-in user uses those features: declare them. Re-do this form, the privacy policy and the IARC questionnaire before release, and again before comments or photos ship.

## App content

| Section | Answer |
|---|---|
| Privacy policy | URL above |
| Ads | No ads |
| App access | Core guidebook & offline logging work without login; sign-in is optional. Provide a test account only if reviewers should test sign-in |
| Content rating (IARC) | Users' shared public logs are shown to other signed-in users, with report and block. Answer the UGC questions accordingly, and name who reviews reports |
| Target audience | 13+ (climbing is a risk sport; not designed for children) |
| News app | No |
| Government app | No |
| Financial features | None. Donation details are shown as text only; no payments in app |
| Health | No |

## Permissions

The manifest requests none at runtime. `app.json` blocks `RECORD_AUDIO`, `SYSTEM_ALERT_WINDOW`, `READ/WRITE_EXTERNAL_STORAGE`. `INTERNET` may be added by Expo libraries. A local-only build makes no network requests. A build with Supabase configured contacts that project for sign-in, sign-out and account deletion.

## Release checklist

- [ ] `npm run validate:data && npm run typecheck && npm run lint && npm test && npx expo-doctor`
- [ ] `eas build -p android --profile preview` → install the APK on a real phone, airplane mode on, walk every tab
- [ ] `eas build -p android --profile production`
- [ ] `eas submit -p android --profile production` (uploads to the internal track as a draft)
- [ ] Promote internal → closed testing → production in Play Console
