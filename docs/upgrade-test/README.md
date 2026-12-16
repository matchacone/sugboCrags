# Manual Device Test: Database Version 3 Upgrade (SPEC §5.8)

## Automated check

Run `npm test -- --runInBand tests/unit/migration.test.ts` to exercise these seed files with file-backed Node SQLite. This covers conversion, restart, backup restore, duplicate import and editing a migrated mark. The native share sheet, file picker and installed-app upgrades still need the device checks below.

## Before you start

- **Use a test phone or emulator, never the phone that holds your only records.** Opening this branch upgrades the database, and older builds cannot use the upgraded data.
- **Stop any dev server that is already running for the project.** A phone that connects to it runs this branch and upgrades immediately.
- **To copy real records:** in the app you use now, tap Logbook → Export, keep that file safe, and import a copy of it on the test device (step A3 or B3). The seed files below give known results.
- **Do not go back to an old build over upgraded data.** It writes to the old tables, which are never converted again, so those records would not appear in this branch. Clear the app's data between runs.
- Clearing data: Android Settings → Apps → Expo Go (or SugboCrags) → Storage → Clear storage. In Expo Go this clears **every** project's data.

## Setup

Make copies of the two old versions outside the repository (`git archive` only reads it):

```powershell
git archive --format=zip -o "$env:USERPROFILE\sugbo-v1.zip" 5f836a2~1   # database version 1
git archive --format=zip -o "$env:USERPROFILE\sugbo-v2.zip" 3aac615     # database version 2
Expand-Archive "$env:USERPROFILE\sugbo-v1.zip" "$env:USERPROFILE\sugbo-v1"
Expand-Archive "$env:USERPROFILE\sugbo-v2.zip" "$env:USERPROFILE\sugbo-v2"
```

Run `npm ci` once in each folder. **"Run build X"** below means: stop the current dev server, run `npx expo start --clear` in that folder, and open it on the test device. "Build V3" is this repository. All builds must be opened the same way (all in Expo Go, or all as installed builds) so they share one database.

Copy `seed-v1.json` and `seed-v2.json` from this folder to the device.

## A. Version 1 → 3

1. Clear data. Run build V1.
2. Open Logbook.
3. Import `seed-v1.json`. Also set one route's log by hand, so not every record comes from a file.
4. Note every row (route, date, style, stars, notes). Export and keep the file.
5. Run build V3. **If the logbook is empty, stop:** the two builds are not sharing storage.

Expected, with only the seed: 4 rows, **2 sends, 1 project** (your hand-logged record adds to these). The row with pitch P1 is still listed, but no longer counts as a send. Dates, stars and notes match step 4. In My log, Activity shows three log lines and the Kalipay project mark. The totals show 3 climbs, 2 sent and 3 crag days.

## B. Version 2 → 3

1. Clear data. Run build V2.
2. Open Logbook.
3. Import `seed-v2.json`. The V2 screen shows ticks only; the log entries are stored but not visible.
4. Note the tick rows. Export and keep the file.
5. Run build V3.

Expected: Route ticks shows 4 rows, **2 sends, 1 project**. My log includes all four tick records from A plus **1 visit and 2 personal climbs**. The totals show 5 climbs, 3 sent and 5 crag days. Look for Seed Arete (6a+, sport, sent, Danao Crag), Seed Slab (no result) and the Poog visit, with their notes.

## C. Restart and reload

Continue from B.

1. Add one My log entry, log one send, edit an entry, and delete one tick without undoing.
2. In My log, open the Kalipay project history and tap its project mark. Change its date and notes and save.
3. Force-stop the app and open it again.

Expected: the added and edited records are there, the deleted tick stays deleted, and the project mark keeps its corrected date and notes even if you logged a send on that route.

## D. Version 3 export and import

Start from an unchanged B for the counts below. If continuing from C, expect the counts to reflect your edits.

1. Export and save the file. It should start with `"schemaVersion": 3`.
2. Import it on the same device. Expected: "Nothing new in that backup."
3. Clear data, run build V3, import the file. Expected: the same screens as before export. From an unchanged B run the message is "4 ticks and 3 log entries added".
4. Import it again. Expected: nothing new.
5. Edit the notes of Seed Slab, then import the same file. Expected: "1 log entry added. 6 already here. 1 changed record added as a copy". Both the edited and the original entry are listed.
6. Import `seed-v1.json` and `seed-v2.json` into an empty V3 install. Expected: both are accepted.

## E. Failed upgrade and recovery

1. Clear data. Run build V2 and import `seed-v2.json`.
2. In **this repository**, in `src/lib/tick-db.ts`, add this line directly after `await copyToJournal(db);`:

   ```ts
   throw new Error('simulated');
   ```

3. Run build V3. Expected: "Logbook upgrade failed", with Export backup and Retry. Check the layout and that both buttons are reachable.
4. Tap Export backup. Expected: the share sheet opens and the message reads "4 ticks and 3 log entries". Save the file; it should start with `"schemaVersion": 2`.
5. Tap Retry. Expected: "The upgrade did not finish. Your records have not changed."
6. Force-stop and reopen. Expected: the recovery screen again.
7. Run build V2. Expected: the ticks are all there, so the old database was not changed.
8. **Remove the added line.** Check with `Select-String simulated src\lib\tick-db.ts` (no result).
9. Run build V3. Expected: the upgrade succeeds with the results of B.
10. Clear data, run build V3, import the file from step 4. Expected: the same 4 ticks and 3 entries.

To test an interrupted upgrade as well, force-stop the app while it starts for the first time with a large history. It must show either a completed upgrade or all the old data on the next start, never a partial list.

## Record the results

Note the device, Android or iOS version, how the app was run, and pass or fail for A–E. Keep the exported files until the release is accepted.
