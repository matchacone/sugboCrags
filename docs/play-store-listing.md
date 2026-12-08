# Google Play listing: SugboCrags

Package: `com.sugbocrags.app` · Build: `eas build -p android --profile production` (AAB)

## Before you submit

- [ ] Google Play developer account (one-time US$25), identity verified
- [ ] **Written permission from CRCC** to publish the Cebu Mini Guidebook 2026 route data (Play asks about content rights)
- [ ] Support email set in `docs/privacy-policy.md` and Play Console
- [ ] Privacy policy hosted at a public URL (e.g. GitHub Pages for `docs/privacy-policy.md`)
- [ ] Real app icon and feature graphic (current icons are Expo placeholders)
- [ ] New personal developer accounts: closed test with 12+ testers for 14 days before production access

## Store listing

| Field | Value | Limit |
|---|---|---|
| App name | SugboCrags: Cebu Climbing | 30 |
| Short description | Offline climbing guide and logbook for Cebu: 250 routes, topos, ticks. | 80 |
| Category | Sports | |
| Tags | Climbing, Outdoors, Travel | |
| Contact email | TODO | |
| Privacy policy URL | TODO | |

### Full description

```
Every bolted route in Cebu, in your pocket. No signal needed.

SugboCrags is an offline guidebook and logbook for Cantabaco, Poog, Mansorela and Danao.

GUIDEBOOK
• 250 routes and 279 pitches across 23 sectors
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
• Cebu climbing gyms

ACROSS THE PHILIPPINES
• Overview of crags, gyms and guidebooks nationwide

Everything works offline. No account. No ads. No data collected.

Route data from the CRCC Cebu Mini Guidebook 2026 (Cebu Rock Climbing Community) and the Danao Climbing route sheet. SugboCrags is non-commercial. Support route development by donating to CRCC from the Field tab.
```

## Graphics

| Asset | Size | Status |
|---|---|---|
| App icon | 512×512 PNG, 32-bit | TODO |
| Feature graphic | 1024×500 PNG/JPG | TODO |
| Phone screenshots | 2–8, 9:16, min 1080px short side | TODO: Crags, Sector topo, Route sheet, Logbook, Field |

## Data safety

| Question | Answer |
|---|---|
| Does your app collect or share any required user data types? | **No** |
| Is all user data encrypted in transit? | Not applicable (no data is transmitted) |
| Do you provide a way for users to request data deletion? | Not applicable (no data collected; uninstall deletes local data) |

Result shown on Play: **"No data collected · No data shared"**.

## App content

| Section | Answer |
|---|---|
| Privacy policy | URL above |
| Ads | No ads |
| App access | All functionality available without login |
| Content rating (IARC) | Reference app, no violence, gambling, user content or purchases → expected **Everyone / PEGI 3** |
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
