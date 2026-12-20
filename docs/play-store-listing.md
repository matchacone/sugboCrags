# Google Play listing: SugboCrags

Package: `com.sugbocrags.app` · Build: `eas build -p android --profile production` (AAB)

## Before you submit

- [ ] Google Play developer account (one-time US$25), identity verified
- [ ] **Written permission from CRCC** to publish the Cebu Mini Guidebook 2026 route data (Play asks about content rights)
- [ ] Support email set in `docs/privacy-policy.md` and Play Console
- [ ] Privacy policy hosted at a public URL (e.g. GitHub Pages for `docs/privacy-policy.md`)
- [ ] New personal developer accounts: closed test with 12+ testers for 14 days before production access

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
• Log onsight, flash, redpoint, pinkpoint, top rope or project
• Grade pyramid and progress per sector
• Export and import your ticks as a file

FIELD
• Emergency and barangay contacts for each crag
• Anchor setup guidance and bad-bolt reporting
• Local and nationwide Philippine climbing gyms

ALL ACROSS THE PHILIPPINES
• Source-backed directory of 23+ crags, 26+ gyms and 5+ guidebooks across Luzon, Visayas and Mindanao, expanding with full route datasets over time

Everything works offline. No account. No ads. No data collected.

Cebu route data from the CRCC Cebu Mini Guidebook 2026 (Cebu Rock Climbing Community) and the Danao Climbing route sheet. SugboCrags is non-commercial. Support local route development from the Field tab.
```

## Graphics

| Asset | Size | Status |
|---|---|---|
| App icon | 512×512 PNG, 32-bit | Done: `assets/store/play-icon-512.png` |
| Feature graphic | 1024×500 PNG/JPG | Done: `assets/store/feature-graphic.png` |
| Phone screenshots | 2–8, 9:16, min 1080px short side | TODO: Crags, Sector topo, Route sheet, Logbook, Field |

## Data safety

> Use the **Local-only MVP** answers if shipping with `EXPO_PUBLIC_SUPABASE_URL` unset. Switch to the **Cloud Social Accounts** answers below as soon as live accounts are enabled.

### Local-only MVP (no Supabase env configured)
| Question | Answer |
|---|---|
| Does your app collect or share any required user data types? | **No** |
| Is all user data encrypted in transit? | Not applicable (no data is transmitted) |
| Do you provide a way for users to request data deletion? | Not applicable (uninstall deletes local data) |

### Cloud Social Accounts (when Supabase is enabled)
| Question | Answer |
|---|---|
| Does your app collect or share data? | **Collects** (no data shared with third parties, no ads/analytics) |
| Data types collected | Personal info (email, display name, `@handle`, bio), User content (outdoor/indoor climbing logs, comments, kudos, optional photos when enabled), App activity (follows, blocks, content reports) |
| Is all user data encrypted in transit? | **Yes** (HTTPS/TLS to Supabase) |
| Account & data deletion | **Yes** — In-app **Settings → Account → Delete account** (plus web request URL matching Privacy Policy) |
| UGC moderation (Report / Block) | **Yes** — Report with reason picker & Block user on Activity Detail and Climber Profile |

## App content

| Section | Answer |
|---|---|
| Privacy policy | URL above |
| Ads | No ads |
| App access | Core guidebook & offline logging work without login; optional test account required once live auth is enabled |
| Content rating (IARC) | User-generated content (when social accounts are enabled) + climbing reference → complete UGC questionnaire |
| Target audience | 13+ (climbing is a risk sport; not designed for children) |
| News app | No |
| Government app | No |
| Financial features | None. Donation details are shown as text only; no payments in app |
| Health | No |

## Permissions

The manifest requests none at runtime. `app.json` blocks `RECORD_AUDIO`, `SYSTEM_ALERT_WINDOW`, `READ/WRITE_EXTERNAL_STORAGE`. `INTERNET` may be added by Expo libraries; the app makes no network requests itself.

## Release checklist

- [ ] `npm run validate:data && npm run typecheck && npm run lint && npm test && npx expo-doctor`
- [ ] `eas build -p android --profile preview` → install the APK on a real phone, airplane mode on, walk every tab
- [ ] `eas build -p android --profile production`
- [ ] `eas submit -p android --profile production` (uploads to the internal track as a draft)
- [ ] Promote internal → closed testing → production in Play Console
