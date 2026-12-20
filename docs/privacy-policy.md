# SugboCrags Privacy Policy

_Last updated: 2026-12-20_

SugboCrags is an offline-first climbing guidebook and logbook for the Philippines. You can browse all crags, routes, topos, and log personal climbs offline without creating an account.

## What stays on your phone (always)

- Guidebook datasets (routes, crags, gyms, SVG topos, offline maps)
- Your personal outdoor ticks, sessions, project marks, ratings, and notes
- Your indoor gym sessions and settings (grade system, theme)
- Your logs stay on your device in SQLite. Signing in to an account does not upload them.

## Optional cloud account

Cloud accounts are optional, and only builds configured with a Supabase project offer them. In any other build the app makes no network requests and this section does not apply.

If you create an account or sign in (email and password, or an email magic link), the app contacts our hosted Supabase backend (`ap-southeast-1`, Singapore). What we store today:

- **Account info:** your email address and your sign-in credentials, managed by Supabase Authentication.
- **A placeholder profile:** when your account is created, the server adds a profile record with a generated handle (for example `climber_ab12cd34ef56`), the display name "Climber", a default grade system and timestamps. The app does not currently let you read or edit this server profile.
- **Your sign-in session**, which stays on your phone.

What we do **not** receive today: your climbs, sessions, ticks, projects, notes, indoor gym sessions, backups, photos, comments, kudos, follows, blocks, reports or profile edits. Those stay on your device. The climbers, feed items, comments and photos shown in the app's social screens are sample content bundled with the app, and anything you add there (follows, kudos, comments, profile edits) is saved only on your phone.

**Planned, not available yet:** following climbers, sharing activity, comments and kudos between users, photo uploads, and sync across devices. None of this is active. Before any of it ships, this policy, the store disclosures and the account deletion flow will be updated.

We do **not** run ads, sell personal data, or include third-party analytics/tracking SDKs.

## Backups

If you tap **Export**, the app creates a JSON file with your outdoor journal records and indoor gym sessions, including notes, and opens your phone's share sheet. It does not include photos or the sample social content. The app does not upload that file anywhere. **Import** reads only the file you select.

## Deleting your account and data

In a build with accounts enabled, you can permanently delete your cloud account while signed in: **Profile → Settings → Account & Sync → Delete account**. This calls our delete function, which removes your sign-in account (including your email), your profile record and any files stored under your account. Deleting your account does not erase data on your device or backups you exported. Uninstalling the app deletes all local on-device data.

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

TODO (team to confirm before publishing this policy):
- Public URL for this policy, and the support email above.
- Whether Supabase keeps server or access logs (for example IP addresses), for how long, and whether this policy should say so.
- Whether the placeholder profile needs disclosing as readable by other users: the current row-level-security policy `profiles_select` lets any signed-in user read any profile unless a block exists between the two users in either direction, and new profiles default to `is_private_account = false`. The app does not read them today.
- Whether a web page for account deletion requests is needed. Check Google Play's current account deletion requirements for apps that create accounts.
- Re-check the whole policy before any social sync, photo upload or public release.
