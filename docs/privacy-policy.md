# SugboCrags Privacy Policy

_Last updated: 2026-12-27_

SugboCrags is an offline-first climbing guidebook and logbook for the Philippines. You can browse all crags, routes, topos, and log personal climbs offline without creating an account.

## What stays on your phone (always)

- Guidebook datasets (routes, crags, gyms, SVG topos, offline maps)
- Your personal outdoor ticks, sessions, project marks, ratings, and notes
- Your indoor gym sessions and settings (grade system, theme)
- Your logs stay on your device in SQLite. Signing in does not upload them; only turning on sharing does.

## Optional cloud account

Cloud accounts are optional, and only builds configured with a Supabase project offer them. In any other build the app makes no network requests and this section does not apply.

If you create an account or sign in (email and password, or an email magic link), the app contacts our hosted Supabase backend (`ap-southeast-1`, Singapore). What we store today:

- **Account info:** your email address and your sign-in credentials, managed by Supabase Authentication.
- **Your profile:** the server creates a profile record with a generated handle and the name "Climber". When you set up or edit your profile, we store your display name, handle, bio, home region, home gym and home crag (all but name and handle are optional), whether your account is private, and when you accepted the [terms](terms-of-use.md). Other signed-in climbers can read your profile, even if your account is private, unless one of you has blocked the other. Signed-in climbers can open your page from a post you share, which shows your name, handle, bio, home places and the posts they are allowed to see.
- **A copy of your profile** is kept on your phone so it shows offline. Signing out removes it.
- **Your sign-in session**, which stays on your phone.

**Sharing your logs (off unless you turn it on).** In Account & Sync you can start sharing. We then store a copy of each log marked Public or Followers that you make afterwards: date, crag or gym name (including one you typed), title, notes, duration, climbs with grades and results, or gym focus and disciplines. You can also choose to share earlier logs. Public posts can be read by other signed-in climbers (on a private account, only by approved followers); Followers posts by your followers. Anyone signed in can follow a public account without asking and then see its Followers posts; you can remove or block them. A private account approves each follower. Logs marked Private are never uploaded. Signing out pauses sharing on that phone: what you log while signed out is not uploaded unless you later choose to share earlier logs, and edits or deletions reach the server when you sign back in. Editing, making private or deleting a log updates or removes its copy, and **Stop sharing** or **Remove shared logs** deletes all copies.

**Follows.** We store who follows whom and whether a request is waiting. Signed-in climbers can find your name and handle by searching, and see who follows you and whom you follow unless your account is private, in which case only your approved followers can.

**Reports and blocks.** If you report a post or a climber, we store who reported, what was reported, the reason and any details you write; the project team reads these. If you block someone, we store that you did. Other climbers' posts are shown while you are online and are not saved on your phone. Deleting your account removes your reports and blocks.

What we do **not** receive: private logs, project marks, climb-level ratings and notes, backups or photos. Without an account, everything including your profile stays on your phone.

**Planned, not available yet:** comments and kudos between users, photo uploads, and sync across devices. None of this is active. Before any of it ships, this policy, the store disclosures and the account deletion flow will be updated.

We do **not** run ads, sell personal data, or include third-party analytics/tracking SDKs.

## Backups

If you tap **Export**, the app creates a JSON file with your outdoor journal records and indoor gym sessions, including notes, and opens your phone's share sheet. It does not include photos or your profile. The app does not upload that file anywhere. **Import** reads only the file you select.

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
- Review and approve the draft [terms of use](terms-of-use.md), and keep the in-app summary (`src/data/legal.ts`) in step with this policy.
- Whether a web page for account deletion requests is needed. Check Google Play's current account deletion requirements for apps that create accounts.
- Re-check the whole policy before any social sync, photo upload or public release.
