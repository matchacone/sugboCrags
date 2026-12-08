# App Store listing: SugboCrags

Bundle ID: `com.sugbocrags.app` · Build: `eas build -p ios --profile production` · Minimum iOS: 16.4 (Expo SDK 58)

## Before you submit

- [ ] Apple Developer Program membership (US$99/year)
- [ ] **Written permission from CRCC** to publish the Cebu Mini Guidebook 2026 route data (App Review may ask about third-party content rights)
- [ ] Support URL and privacy policy URL live (e.g. GitHub Pages)
- [ ] Real 1024×1024 icon, no transparency (current icon is an Expo placeholder)
- [ ] TestFlight build tested on a real iPhone in airplane mode

## App Store Connect

| Field | Value | Limit |
|---|---|---|
| Name | SugboCrags | 30 |
| Subtitle | Cebu climbing guide, offline | 30 |
| Primary category | Sports | |
| Secondary category | Travel | |
| Keywords | climbing,bouldering,sport climbing,crag,topo,logbook,ticklist,Cebu,Philippines,Cantabaco,Danao | 100 |
| Support URL | TODO | |
| Privacy policy URL | TODO | |
| Copyright | 2026 SugboCrags | |
| Price | Free | |

### Promotional text (170)

```
Every bolted route in Cebu, offline. Grades, draws, topos and your ticks. No signal, no account.
```

### Description

Use the Play full description from `docs/play-store-listing.md` (same copy).

## App Privacy

**Data Not Collected.** Answer "No, we do not collect data from this app."

## Age rating

All questions "None" / "No" → **4+**. (No user-generated content, web browsing, gambling or purchases.)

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
