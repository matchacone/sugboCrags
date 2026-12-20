# SugboCrags Privacy Policy

_Last updated: 2026-12-20_

SugboCrags is an offline-first climbing guidebook and optional social logbook for the Philippines. You can browse all crags, routes, topos, and log personal climbs offline without creating an account.

## What stays on your phone (always)

- Guidebook datasets (routes, crags, gyms, SVG topos, offline maps)
- Your personal outdoor ticks, sessions, project marks, ratings, and notes
- Your indoor gym sessions and settings (grade system, theme)
- When offline or signed out, all logs stay solely on your device in SQLite.

## Optional cloud account & social features

If you explicitly create an account and sign in (Email + Password or Email Magic Link), we store the following on our hosted Supabase backend (`ap-southeast-1`, Singapore) to power following, kudos, comments, and cross-device sync:

- **Account info:** Email address (used only for authentication)
- **Profile info:** Display name, `@handle`, optional bio, home region/gym
- **User-generated content:** Outdoor sessions/sends and indoor gym sessions you choose to keep as `Public` or `Followers` (plus `Private` logs if synced to your account), kudos, and comments
- **Safety & moderation records:** User blocks and content reports you submit (used to enforce community guidelines)
- **Activity photos (when live uploads are enabled):** Photos you explicitly attach, resized client-side with EXIF/GPS metadata stripped before upload

We do **not** run ads, sell personal data, or include third-party analytics/tracking SDKs.

## Backups

If you tap **Export**, the app creates a JSON file with your outdoor journal records and indoor gym sessions, including notes, and opens your phone's share sheet. The app does not upload that file anywhere. **Import** reads only the file you select.

## Deleting your account and data

You can permanently delete your cloud account and all associated server-side data (profile, follows, activities, comments, kudos, reports, and uploaded photos) at any time inside the app from **Profile → Settings → Account → Delete account**. Deleting your account does not erase backups you previously exported. Uninstalling the app deletes all local on-device data.

## Links that leave the app

Some buttons open other apps: phone calls to emergency contacts, Google Maps / Apple Maps directions, and websites or Instagram pages for crags, gyms, and local Philippine climbing communities. Those apps and sites have their own privacy policies.

## Permissions

During the current release, SugboCrags requests no runtime Android permissions (no GPS/location, camera, microphone, or contacts). Photo uploads will be evaluated separately with the system photo picker before launch.

## Children

SugboCrags is intended for users 13+. We do not knowingly collect personal data from children under 13.

## Changes

If this policy changes, the updated version will be published at this address with a new date.

## Contact

TODO: support email before submitting to the stores.
