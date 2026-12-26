# SugboCrags screen guide

Pixel 8 · Android · offline Expo Go · 20 December 2026 · 6d7578a

Open [App Map](app-map.html) for flows, test links and suggested priorities. Search [map.json](map.json) by screen ID or source path. The local screenshot gallery uses the same IDs. Captures are kept outside version control. The floating gear belongs to Expo Go.

## Original findings at 6d7578a

The screenshots predate the Profile and Feed changes. Backup now lives under Profile → Settings → Logbook backup. The outdoor session chooser now opens the crag form. Use map.json for current navigation.

1. **CHOOSE → VISIT**. Tap New outdoor session from the Log sheet. It opens the individual climb form. Pass kind=visit and test the real destination through the chooser. An outdoor session should ask for a crag first.
2. **PROFILE → GYMLOG**. Keep the name, one line of social counts and a single tab row. Use one add action when empty. Move backup to Settings and remove filters that have nothing to filter.
3. **FEED → POST**. Treat the name and climb as the story. Keep place and date on one readable line, then show a photo or a result. Label sample activity. Keep duration, extra grades and full metadata in the detail sheet.

## Visual decisions

- **Explore** sets the direction. Keep charcoal surfaces, one orange point of emphasis and quiet secondary controls. In the gym pane, the orange action should have room around it.
- **Refero typography and anti-slop guides** inform the type hierarchy. Use the bundled Inter at 16 for body, 14 for supporting text and 18–22 semibold for names and screen headings. Keep mono for short aligned data. Use sentence case for people, places and actions. Verify text scaling on a narrow phone.
- **Public product references** inform the navigation. [Strava](https://support.strava.com/en-us/articles/15402056-how-do-i-follow-athletes-on-strava) supports opening relationships from a profile. [AllTrails](https://support.alltrails.com/hc/en-us/articles/360034969432-How-to-use-map-view-to-search-for-trails) uses map and list discovery. [theCrag](https://www.thecrag.com/en/article/loggingascents) supports starting a log from the route. Live Refero examples were unavailable.
- **Coverage** includes representative routes and states on one device. Some screens were opened directly. No records were created or imported. Data-dependent edits, legacy marks, matching, signed-in sync, destructive confirmations and database recovery remain unverified. Test links and name-based state matches are leads. The coverage ratings are manual and priorities are suggestions.

## Screen index

### Profile · Route ticks · PROFILE

The page says Profile, You and @you before showing a single climb. Lead with the name and Edit, then one row of counts. Keep zero progress collapsed until the first tick.

`profile.png` · app/(tabs)/logbook.tsx · src/components/social/ProfileHeader.tsx

### Profile · Gym · GYMLOG

Four filters for zero sessions, two log buttons and a backup section compete. Use one “Log gym session” action below “No gym sessions yet”. Show filters once they can narrow the list.

`indoor.png` · src/components/social/GymSessionsView.tsx

### Profile · Activity · ACTIVITY

Hide the second row of filters until a post exists. Move Export and Import together into Settings → Backup, reachable from every profile view.

`activity.png` · src/components/social/ProfileActivityView.tsx

### Profile · My log · LOG

The header and body repeat lifetime totals. Keep the summary once and show statistics after the first entry. Distinguish a single climb from a day at a crag.

`journal.png` · src/components/logbook/MyLogView.tsx · src/components/logbook/LogRows.tsx

### Edit profile · EDIT

The region chips fill the sheet. Show the selected region in a single row that opens a searchable picker.

`edit.png` · src/components/social/EditProfileModal.tsx

### Feed · Following · FEED

The place, region, date and duration squeeze into one tiny mono line. Lead with the name, place and short date. Keep a result or photo. Put the handle, full date, discipline and duration in detail.

`feed.png` · app/(tabs)/index.tsx · app/feed.tsx · src/components/social/FeedScreen.tsx · src/components/social/ActivityCard.tsx

### Feed · Secondary route · FEED

The extra back arrow further crowds the header. Keep navigation and one log action, use a compact demo label for sample posts.

`feed-back.png` · app/(tabs)/index.tsx · app/feed.tsx · src/components/social/FeedScreen.tsx · src/components/social/ActivityCard.tsx

### Find climbers · PEOPLE

Long regions wrap under small handles. Keep a readable handle under the name and move region to the profile.

`people.png` · app/climbers.tsx

### Climber profile · PERSON

The handle appears twice and Report and Block take priority over climbing history. Use a labeled overflow menu. Fix singular “1 days”.

`person.png` · app/climber/[handle].tsx · src/components/social/ProfileHeader.tsx

### Explore · Map · MAP

Keep the map, orange active areas, dark canvas and Map/List switch. The map is the focus and the next action sits near the thumb. Borrow that hierarchy for Profile.

`explore.png` · app/(tabs)/explore.tsx · src/components/map/PhilippinesMapCanvas.tsx · src/components/map/MapMarkers.tsx

### Cantabaco · CRAG

Strong place photo and clean sector rows. Shorten the introduction to two lines with an option to read the rest.

`crag.png` · app/crag/[cragId].tsx · src/components/map/ApproachSketch.tsx · src/components/routes/GradeDistributionChart.tsx

### Grades and season · CRAG

Keep the visual distributions. Make the tappable grades clear and allow a larger label size for season notes.

`crag-more.png` · app/crag/[cragId].tsx · src/components/map/ApproachSketch.tsx · src/components/routes/GradeDistributionChart.tsx

### Area 5 topo · SECTOR

The thirty pale lines look alike. Keep the orange selection. Clarify that Expand opens a full screen while Zoom in changes the scale.

`sector.png` · app/crag/[cragId]/[sectorId].tsx

### Gym details · GYM

Keep Maps and the gym contact near the name. Move duplicate web links to a Sources disclosure. Preserve the hours caveat.

`gym.png` · app/gym.tsx

### Routes · ROUTES

Keep grades aligned. Replace the tiny all-caps location line with readable mixed case. Make long sector names fit before showing bolt counts.

`routes.png` · app/(tabs)/routes.tsx · src/components/routes/RouteFilterBar.tsx

### Route filters · FILTER

Keep the result count on the action. Make selected filters easier to distinguish and show the total filters applied at the top.

`filters.png` · src/components/routes/RouteFilterOptions.tsx

### Route details · ROUTE

Keep Log ascent pinned. Surface the long-rope note next to the grade and bolts, with the original wording and source still available.

`route.png` · app/route/[routeId].tsx · src/components/ticks/RouteSheet.tsx

### Log climbing · CHOOSE

Two cards repeat the actions in paragraphs. Offer three directly tappable rows for one climb, an outdoor session and a gym session.

`chooser.png` · app/entry/choose.tsx · src/components/social/LogTypeChooserSheet.tsx

### New outdoor session · wrong destination · CLIMB

Confirmed on Pixel 8. New outdoor session opens Log a climb. LogTypeChooserSheet sends type=visit while entry/new reads kind. Use kind=visit and assert that the crag picker appears.

`session-choice.png` · app/log/[routeId].tsx · app/entry/new.tsx · app/entry/[entryId].tsx · src/components/logbook/EntrySheetScreen.tsx · src/components/logbook/ClimbForm.tsx · src/components/logbook/DateField.tsx

### New outdoor session · intended form · VISIT

Direct navigation with kind=visit shows the correct crag and duration fields. Keep Save and add climbs primary and allow saving without climbs.

`visit.png` · app/entry/new.tsx · app/entry/[entryId].tsx · src/components/logbook/VisitForm.tsx

### Log from a route · CLIMB

Keep the selected route and result at the top. Fold optional project, stars and notes into Details. Keep the date visible.

`log-route.png` · app/log/[routeId].tsx · app/entry/new.tsx · app/entry/[entryId].tsx · src/components/logbook/EntrySheetScreen.tsx · src/components/logbook/ClimbForm.tsx · src/components/logbook/DateField.tsx

### Indoor session · GYMFORM

The preset and manual duration field repeat the same value. Offer a Custom duration option that reveals the numeric field.

`gym-form.png` · app/entry/gym-session.tsx · src/components/social/GymSessionForm.tsx · src/components/social/VisibilityPicker.tsx

### Indoor session · extras · GYMFORM

The gym form offers outdoor demo cliff photos. Hide these in the gym flow. Clarify that visibility is stored locally while offline.

`gym-options.png` · app/entry/gym-session.tsx · src/components/social/GymSessionForm.tsx · src/components/social/VisibilityPicker.tsx

### Climb history · HISTORY

The empty sheet omits the climb name. Add the route and a direct log action when the route is known.

`history.png` · app/history.tsx · src/components/logbook/ClimbHistory.tsx

### Settings and safety · SETTINGS

Separate grade tools from appearance. Only offer account sync when configured or describe this build as local up front.

`settings.png` · app/settings.tsx

### Emergency contacts · SETTINGS

Keep place headings, direct call controls and verification labels. Add a top jump to Emergency so contacts are easy to reach.

`safety.png` · app/settings.tsx

### Account · offline · ACCOUNT

The previous sheet promises sign-in. Here it is unavailable. Keep one plain explanation and move pending outbox counts into diagnostics.

`account.png` · app/account.tsx · Supabase

### Outdoor activity · POST

Keep the large climbing photo and aligned grade rows. Separate social reactions from moderation. Report and Block can share a visible More menu.

`post.png` · app/activity/[activityId].tsx · src/components/social/VisibilityPicker.tsx · src/components/social/SamplePhotoPicker.tsx

### Comments · POST

Keep the pinned comment field. Remove the repeated handle from each comment and keep the name tappable.

`comments.png` · app/activity/[activityId].tsx · src/components/social/VisibilityPicker.tsx · src/components/social/SamplePhotoPicker.tsx

### Indoor activity · POST

“Gym session” and “Indoor” repeat the same fact. Keep the gym, duration and notes at reading size.

`post-indoor.png` · app/activity/[activityId].tsx · src/components/social/VisibilityPicker.tsx · src/components/social/SamplePhotoPicker.tsx

### Explore · No region · LIST

A list user has to return to the map. Offer the regions here as a list, with a secondary map option.

`list.png` · src/components/map/CragsListView.tsx · src/components/crags/CragCard.tsx

### Explore · Central Visayas · REGION

Keep Open guide prominent. The place carousel, filter counts and region totals compete in the bottom panel. Keep counts in one place.

`region.png` · src/components/map/RegionPinPanel.tsx · src/components/map/GymDetailsButton.tsx

### Explore · Cebu · LIST

The photography helps distinguish crags. Keep approach time, season and grades, then move clipped descriptions into the guide.

`places.png` · src/components/map/CragsListView.tsx · src/components/crags/CragCard.tsx

### Place search · SEARCH

Search, scopes and simple rows work. Increase the location subtitle and preserve space between the last result and the floating navigation.

`search.png` · src/components/map/PlaceSearch.tsx · src/components/map/HomeSearchButton.tsx

### Choose a climb · PICKROUTE

Keep Add your own climb visible. Raise the grade and location subtitle to reading size and preserve mixed case.

`pick-route.png` · src/components/logbook/RoutePicker.tsx

### Choose a crag · PICKCRAG

Keep geographic grouping. Distinguish unverified status from the province with a short, readable label.

`pick-crag.png` · src/components/logbook/CragPicker.tsx

### Choose a gym · PICKGYM

A second text input competes with search. Replace it with Add unlisted gym and prefill the typed query.

`pick-gym.png` · src/components/social/GymPicker.tsx

### Topo · Selected climb · SECTOR

The orange line, number and route name work together. Remove the temporary message repeating the route name.

`selected.png` · app/crag/[cragId]/[sectorId].tsx

### Topo · Expanded · SECTOR

The extra vertical space below the route can support a larger plot. Keep the selected number in view as the plot grows.

`expanded.png` · app/crag/[cragId]/[sectorId].tsx
