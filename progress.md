# Progress Log

## Session 1 — 2026-10-11
- Read all specification markdown files (README, AGENTS, CLAUDE, DECISIONS, docs 00–10, Counter/app_summary.md, Counter/reward-prototype-spec.md).
- Created task_plan.md / findings.md / progress.md.
- Read all prototype source (CounterScreen, ProgressRing, AddButton, AnimatedNumber, Particles, sounds, CeremonyMessage, CeremonyReel, CeremonyMediaOverlay, media, db, period, task, PeriodStrip, PeriodHistory, App, Setup/Home skim).
- Verified expo-file-system FileHandle (readBytes/writeBytes/offset), expo-sqlite backupDatabaseAsync + withExclusiveTransactionAsync exist in SDK 57.
- git init at root; Counter/ is a separate git repo → excluded via .gitignore; baseline commit + tag `prototype-baseline`.
- Phase 0 complete.
- Phase 1 config + Phase 2 domain layer done: 74 domain unit tests pass; tsc clean.
- Data layer: schema/migrations/repos/queries; 32 integration tests + 74 unit tests pass.
- Theme/UI kit/platform (haptics, sounds port, rewards, notifications, prefs)/services+query hooks committed.
- Interaction core ported; Dashboard (instrument tiles) built. Fixed stale-total effect dependency bug before first run.
- All screens built (settings, history, period detail, statistics+chart, reward, reminder, past, app settings, data&backup, privacy, onboarding, wizard). Backup/restore service + restore SQL validation (5 int tests). App builds & launches on simulator. Lint+typecheck clean.
- Maestro journey 1 PASS on iPhone 17 Pro sim. Fixed: worklet capturing controller refs (Reanimated froze phaseRef), a11y labels, summary grammar, tile footer truncation.
- Maestro journey 2 PASS (amount+note, history, delete, stats). Fixed undo bar covering nav links, chart single-bar stretch, chart/stat a11y labels.
- Maestro journey 3 PASS (period change warning, archive/restore, complete/reopen). Moved Settings Save to nav bar (was below fold).
- Journeys 04 (reminder permission + 7 scheduled; backup share sheet), 05/06 (backup archive verified with unzip/sqlite3; restore after Delete All PASS). Fixed export-deleted-too-early bug.
- Journey 07: video reward CEREMONY verified (screen recording: scrim, count-up, burst, message, reel grows+plays, dismiss). Fixed Undo bar floating over ceremony.
- Journey 08: multi-counter dashboard + reorder PASS; fixed Row a11y grouping hiding move buttons.
- RNTL component tests added (17); total unit+component 101 pass; lint + prettier clean.
- eas.json, portrait-only orientation, in-app privacy policy (URL via expo.extra), IMPLEMENTATION_STATUS.md; npm run verify PASS (101 + 37). Native project inspected: empty entitlements, only photo purpose string.
- Release configuration: clean prebuild + build OK; journeys 01,02,03,04,06,07,08,09 PASS on Release binary (09 = 15 rapid taps persisted). Added keepPreviousData across midnight. Session end state: code complete; device/TestFlight gates outstanding.
- Installed signed Release build on physical iPhone 15 Pro Max (team C7986C3579, bundle com.jason.progresscounter); awaiting user to trust developer profile.
- Device feedback round 1: lightened particles, debounced per-tap bookkeeping + UndoBar dedupe, SafeArea via insets (onboarding/wizard overlapped status bar), full-screen swipe-back + wizard swipe, centered onboarding visuals. Rebuilt + installed on iPhone.
- Onboarding demos: page 1 TargetDemo (real ring climbs 38→50, mini ceremony: swell, halo, burst, 'Target reached', loops); page 2 FloatingTags (shared-clock float + entrance + rotating +1 highlight); page 3 TapDemo (ghost fingertip auto-taps until first real tap; real taps restart count at 1). Only active page animates; Reduce Motion = still. Verified on Release simulator (Maestro + video frames). Device install pending: iPhone not connected.
- Reward clip discoverability: Counter screen 'Add reward'/'Reward' pill (targeted Counters), one-time post-CEREMONY nudge per Counter (kv pref), Reward screen 'how it works' explainer + status message moved up, 'Reward clip' naming. Maestro appIds fixed to com.jason.progresscounter; new journey 10. Journeys 01, 07, 09, 10 PASS on Release sim.
- Installed Release build (commit 8783439: onboarding demos + reward discoverability) on iPhone 15 Pro Max, 2026-10-21.
- In one go (goal='single'): schema v5 adds counters.goal (default 'total'); period measure = best attempt (MAX); ring/strip/tile all-or-nothing with solid (tickless) band; wizard third count style with required target; settings/history/stats/past copy. Fixed .gitignore 'Counter/' matching src/features/counter, app/counter, src/domain/counter case-insensitively (never tracked before); anchored to /Counter/. verify PASS (107 unit, 45 int); Maestro 01,02,03,09,10,11 PASS on Release sim.
- Rapid-tap ring lag: profiled main thread during 120 rapid taps (sample on Release sim): RNSVG redrew the masked 72-slice gradient every frame of the spring chase (~1.5k of ~3.8k busy samples). Replaced the animated SVG mask with a static band revealed by rotating clip views (+ round cap windows); enabled Reanimated IOS_SYNCHRONOUSLY_UPDATE_UI_PROPS. Busy main-thread samples ~3.8k → ~1.75k; RNSVG draw 1219 → 41. Ring pixel diff vs old renderer <0.15% (edge AA only). verify PASS; Maestro 01,02,07,09,10,11 PASS. Device feel check pending.
- Reward video fit: expo-video track naturalSize ignores the rotation flag, so iPhone portrait clips were boxed landscape and 'cover' cropped them. Reel now measures shape from a decoded frame (generateThumbnailsAsync, transform-aware), fits box to the clip's exact ratio (no clamp), contentFit contain, rounded, no black backing. After the leap the card turns back to its ring face and the scrim lifts to 50%. Verified with ffmpeg rotated-portrait + landscape test clips via screen recordings; journey 07 PASS.
- Dashboard freshness: tiles went stale after leaving a Counter quickly (progress invalidation waited for a 450 ms quiet timer with refetchType none, and that timer was cleared on unmount; staleTime Infinity meant no refetch on return). Counter screen now flushes its pending bookkeeping on blur and refreshes after db.queue.drain(); Dashboard re-reads after drain whenever it regains focus. Reminder reconcile also flushed on blur. New journey 12 (fail before, pass after); verify PASS (108 unit, 45 int); Maestro 01,02,03,08,09,11,12 PASS.
- Video dim: the scrim no longer lifts to 50% during the clip; the ring card gets its own veil (same scrim colour/strength) so the whole background, ring included, sits dark behind the video. Typecheck/lint/feature tests pass; not run on simulator per user.
- Daily task list (D-035, schema v6): day_tasks + day_task_entries; tasks always numeric; standalone (+1/amount/Finish, undo) or linked to an active Counter (progress = Counter's measure that day, logged on the Counter). Today editable only; earlier days read-only history; repeat previous list; whole-list completion banner + success haptic. Dashboard 'Today's tasks' card / 'Plan today' invite. Restore checks + Delete All cover tasks. verify PASS (113 unit, 56 int); Maestro 13 (new) + 01, 08, 11, 12 PASS on Release sim.
- Installed Release build (commit 58ef2df: ring lag, video fit, dashboard freshness, video dim, daily task list) on iPhone 15 Pro Max, 2026-11-05.
- Earlier-day logging (D-036): past rings in the Counter's recent-periods strip open a sheet to add progress to that day (week/month: pick the day); tap Counters choose N taps (N +1 rows), amount Counters take amount + note; noon timestamp; never the current period, no MICRO/CEREMONY; one Undo removes it; linked tasks for that day update. verify PASS (118 unit, 64 int); Maestro 14 (new, uses scripts/backdate-counter.sh) + 01, 02, 09, 11, 13 PASS on Release sim.
- Installed Release build (commit 2bdfe2a: earlier-day logging) on iPhone 15 Pro Max, 2026-11-14.
- 2026-11-28 updates: (1) Edit entries (D-037): tapping a History entry opens an editor (amount, note, day; Tap entries day only; delete behind confirmation), quiet, allowed for inactive Counters; updateEntry repo + service. (2) Any older day (D-036 amendment): earlier-day sheet gets a native date picker reaching creation…end of previous period; entry points in History ("Add for an earlier day") and ended period pages ("Add to …") with Undo; shared usePastEntry hook (Counter screen refactored onto it, protected core untouched). (3) Drag to reorder (D-038): Edit order rows drag by grip or touch-and-hold, VoiceOver Move up/down actions, long-press a tile enters Edit order. (4) Polish: monthly sheet no longer says "the week of"; period header no longer hides its hint/button from VoiceOver and reads "85 of 120 min, 2 entries"; delete alert wording ("logged yesterday at…", button "Delete"). verify PASS (133 unit, 72 int); Maestro 01, 02, 08, 09, 11, 13, 14, 15 (new) PASS on Release sim.
- Installed Release build (commit 4403893: edit entries, any older day, drag to reorder) on iPhone 15 Pro Max, 2026-11-28.
- 2026-11-28 Timer Counters (D-039, schema v7: counters.measure + counters.timer_started_at). "Time it" in the wizard (duration target, optional "In one sitting", no unit step) and settings. Start/Stop on the protected button (play/stop glyph); stopwatch inside the ring, live ring + strip, Dashboard tile with running clock; persisted start → survives background/kill/restart. Stop = controller add (MICRO, CEREMONY decided by the transaction, Undo resumes the session); midnight-spanning sessions split per day; <1 s stops record nothing; Discard with confirm; archive/complete keeps a running session. Add time by hand, earlier-day sheet, History editor take hours/minutes; durations shown in History, stats, chart, past Counters, reward, linked tasks, Undo bar, VoiceOver labels. Reminders treat a running timer as progress today. verify PASS (144 unit, 87 int); Maestro 01, 02, 03, 08, 09, 11, 12, 13, 14, 15, 16 (new) PASS on Release sim.

## 2026-11-29: Dashboard "Today" summary card
- Replaced the plain summary sentence with TodaySummaryCard: big "N of M" Counters moved today, entries stat, "targets met" stat (shown only once one is met), one bead per Counter in tile order that fills in that Counter's progress color when it moves today (animated fill).
- The sentence stays as the card's VoiceOver label (summary.ts).
- verify: 144 unit + 87 integration pass; Maestro 08 passes on Release simulator.

## 2026-11-29: Counting-style picker polish
- MODE_OPTIONS: one short line each (what it suits); a CountStyleBadge (+1, +12, play, 10) on the progress ramp shows how each style counts and fills when chosen.
- ChoiceList: optional `leading`, tonal borderless cards, larger titles (also applies to Period and Settings choices).
- verify 144 + 87 pass; Maestro 01, 02, 11, 16 pass.

## 2026-11-29: Typeface trial (D-040)
- Shared Text/TextInput (src/shared/components/Text.tsx) used app-wide; FONT tokens in typography.ts. SF Pro Rounded tried first (too subtle). Now Bricolage Grotesque (titles, numbers) + Plus Jakarta Sans (text), embedded via expo-font plugin (weights 400–800, tabular figures). Main Counter number keeps RN TextInput, font via style.
- verify 144 + 87 pass; Maestro 01, 02, 03, 08, 09, 11, 12, 13, 16 pass on Release sim.

## 2026-11-29: Final polish pass
- Screen-by-screen simulator tour. Fixed: tap entries read "+1" (Undo bar, Recent activity) instead of "+1 sessions"; History marks a current period that reached its target as "Target reached"; statistics chart target label moved left (no longer collides with the bar value); empty averages show "—" without a unit; settings footer "Target: 3 sessions a day"; empty timer shows "0m"; targetless tile mini bars use 7 fixed rounded slots (no wide block on new Counters); Past Counters opens on the tab that has Counters; Edit order row says when a timer is running.
- Dynamic Type: shared Text caps scaling at 1.3x (checked at Accessibility Large: no overlap/clipping); Counter action-row labels cap at 1.1x.
- verify 144 + 87 pass; Maestro suite on Release sim.

## 2026-12-01: Just complete it (D-041, schema v8)
- New counting style "Just complete it": the wizard skips target and unit and goes straight to "How often?" (Every day / week / month / Just once). Counter settings hide the target and unit fields and use the same repeat options.
- Counter screen: a rectangular Complete key (same collar/base/face build and press as the round button), "To do" with a check mark that swells in at the ring's centre, one CEREMONY on completion, a "Completed" resting state, and Mark as not done (confirmed) once Undo has gone.
- Storage: check Counter = Tap, target 1, no unit, `counters.checkoff = 1`. Tasks: `day_tasks.checkoff`. Additive migration v7→v8; restore checks extended. The database refuses a second completion in a period (record, earlier day, moving an entry).
- Done/Not done wording in the tile, History, period detail, strip, recent activity, Past Counters and statistics (times completed, completion rate, no averages).
- Plan today: "What kind of task?" (Reach a number / Just complete it); a check task has no number fields, a Complete key on its row that turns into Done, and can follow a check Counter.
- verify: 146 unit + 96 integration (9 new) pass. Maestro 17 (new) passes on the Release simulator.

## 2026-12-04: Memos (D-042, schema v9)
- Notes-style memos: Dashboard card (latest three, or an invitation), /memos list (title, when, preview), full-screen editor with the first line as the title, autosave (pause or leave), Done, delete with confirm; empty memos aren't kept.
- `memos` table (additive v8→v9); restore requires it; Delete all data removes memos.
- Task editor: "What kind of task?" cards replaced by a compact two-option switch. The cards pushed the number fields under the keyboard (found by Maestro 13).
- verify: 152 unit + 103 integration pass. Maestro 01, 02, 03, 08, 09, 11, 12, 13, 16, 17, 18 (new) pass on the Release simulator.

## 2026-12-04: Empty Dashboard redesign
- Before the first Counter the Dashboard shows the user's mockup: "Make every effort count." headline and lede, full-width Create your first Counter, "Start with an idea" 2×2 cards (Reading, Exercise, Practice, Job search) that open the wizard pre-filled (title, counting style, unit; `/counter/new?idea=`), Plan your day and Memos link rows, and a Past Counters / Settings footer.
- New icons: book, dumbbell, stopwatch, briefcase, calendarCheck, archive.
- verify: 153 unit + 103 integration pass. Maestro 19 (new), 01, 03, 13, 18 pass on the Release simulator.

## 2026-12-04: Memo editor uses native text editing (D-043)
- Memo editor is an uncontrolled native text view: selection, edit menu (Cut/Copy/Paste/Replace), loupe, undo, autocorrect and dictation now work. The in-editor bold first line is gone (it was what broke editing). `splitTitle` removed.
- verify: 152 unit + 103 integration pass. Maestro 18 (now double-taps a word and cuts it) and 19 pass on the Release simulator.

## 2026-12-04: Wording
- Dashboard day-plan card: "Plan today" → "Plan your day"; "Numbers to reach, things to finish" → "Set targets. Make things happen." (same line on the empty Dashboard row). Memos, Past Counters, Create your first Counter unchanged.
- verify 152 + 103 pass; Maestro 13 and 19 pass on the Release simulator.

## 2026-12-08: Rapid-tap lag, Recent activity alignment
- Rapid-tap lag: sampled the main thread during 150 taps (Release sim). The number's colour (`color`) and the strip's live mini ring (SVG props) followed the arc's per-frame chase; neither can take Reanimated's synchronous path, so every frame was a full shadow-tree commit + layout + mount. Both now follow where the arc is headed (`headedProgress` / `ringTarget`), changing once per tap; the number colour still rides the arc during a ceremony count-up. Main-thread busy samples 1525 → 773; shadow-tree commits 301 → 33. Ring chase, number, MICRO, sound, haptics unchanged.
- Dashboard Recent activity: the time column had no width, so "9:41 PM" / "10:05 PM" / "Yesterday" shifted the title and amount columns row to row. Fixed 84 pt, right-aligned (shrinks to fit for dates with a year).
- verify: 152 unit + 103 integration pass; lint, format, typecheck clean. Maestro 01, 08, 09, 11, 14 pass on the Release simulator. Device feel check pending.

## 2026-12-08: Running timer on the Lock Screen and Dynamic Island (D-044)
- Live Activity per running timer: Lock Screen / Notification Center card (stopwatch, title, "Since 4:24 PM", ticking clock) and Dynamic Island (stopwatch + clock; expanded shows the title). Tapping opens the Counter. Stopping, discarding, archiving or deleting removes it.
- Database-driven sync (`src/platform/liveActivity/liveTimers.ts`) on every timer/status change, launch and foreground; local module `modules/live-timer`; widget extension in `targets/live-timer`, added by `plugins/withLiveTimer.js` (no new npm dependency). No push, no network.
- verify + Maestro 20 (new, passes twice in a row), 16, 09, 01 pass on the Release simulator. Device check pending.

## 2026-12-09: Memos removed (D-045)
- Deleted the Memos list/editor routes, Dashboard Memos card, empty-Dashboard Memos link, memo domain/repository/services/query key, `memo` icon, memo time formatters, their unit/integration tests and Maestro 18.
- Schema v10: drops `memos` + `idx_memos_updated` (owner chose permanent deletion). v8 skips straight to v10; fresh DBs never create it; restored v9 backups migrate the same way. Restore checks and "Delete all data" no longer touch memos.
- New `memosRemoved.int.test.ts` (v9→v10, v8→v10, fresh DB). Maestro 19 now asserts no Memos link.
- verify: typecheck, lint, format clean; 153 unit + 101 integration pass. Not yet run on the simulator/device.

## 2026-12-09: App icon without the plus
- assets/icon.png (1024, opaque), splash-icon.png (1024, transparent), favicon.png (48): the Twelve Marks dial ("Counter logo concepts" artifact, FinalClockIcon `full`) with the centre plus removed. Same geometry and colours, rendered with CoreGraphics. Takes effect on the next native build.

## 2026-12-09: Today's tasks header alignment
- Edit sat against the left edge of the header pill while the plus had ~14 pt of empty tap box on its right. When both show, the pair gets 10 pt leading padding, so both ends of the pill are even (measured on the Release simulator, iOS 26.5: 53 px vs 52 px). "Done" alone and "+" alone unchanged.
- typecheck, lint, format clean; feature tests 53 pass.

## 2026-12-09: Repeat every day, repeat part of a list, swipe to delete (D-046)
- "Repeat every day" switch in the task editor → `task_routines` (schema v11) + `day_tasks.routine_id` (partial unique index per day). Routines are placed once on the first read of today's list (`planRoutines`, guarded by `last_planned_date`); earlier days and unopened days are never filled. Removed from today = back tomorrow; "Stop repeating" ends it. Edits apply from today on; switching off keeps today as a one-off; reordering today sets routine order. Inactive/deleted Counters leave the day's copy unlinked.
- "Repeat <day>'s list" / "Add from yesterday's list" open a picker (all ticked, Select/Deselect all; ones already on today by name start unticked); routines are never offered or copied.
- Swipe left on today's tasks → Delete (VoiceOver action too). One-off with no progress goes at once; with progress asks; a repeating task asks "Remove from today" / "Stop repeating" (same prompt from the editor).
- Tests: routines.int.test.ts (13), taskLabels.test.ts; Maestro 21 (new; setup/21 + scripts/backdate-tasks.sh), 13, 19 pass on the Release simulator (iOS 26.5).
- verify: typecheck, lint, format clean; 154 unit + 114 integration pass.

## 2026-12-10: iOS 27 launch crash fixed (D-047)
- Device build with Xcode 27.2 / iOS 27.2 SDK trapped at launch on the iPhone (iOS 27.2.1): `UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption`. New `plugins/withSceneLifecycle.js` adds the scene manifest (`EXExpoAppSceneDelegate`) and makes AppDelegate an `ExpoReactNativeFactoryProvider`; applied to the current ios/ too.
- Native icon/splash assets in ios/ refreshed from assets/ (they only update at prebuild).
- Simulator (iOS 26.5) Release: Maestro 01, 20, 13, 21 pass. iPhone: installed, launched, running, no new crash log.

## 2026-12-10: Earlier period as its own Counter page (D-048)
- Strip rings and History rows open the period page: ring at that period's total, Add, entries below. Banner "A past day. Anything you add counts for <day>, not today."; the first add of a visit asks "Add to <day>?". Daily tap/check add directly (optimistic ring, Undo); others use the D-036 sheet. Current period: ring and entries, no banner or Add.
- The Counter screen no longer hosts the past-entry sheet (its Undo path removed).
- Maestro 14 rewritten, 15 adjusted; 01, 02, 14, 15 pass on the Release simulator (iOS 26.5). typecheck, lint, format clean; 154 unit + 114 integration pass.


## 2026-12-11: Statistics chart dates and press highlight
- Bar labels: daily bars show the weekday letter over the day number; weekly bars the week's first day; monthly/lifetime bars the month. A row beneath names the month (or year) at the first bar and at each change, with a hairline divider. The readout names the pressed bar in full ("Today, Fri Dec 11", "Week of Nov 24 – 30", "September 2026").
- Pressing: one touch surface maps the finger to the bar under it (the old per-bar hit boxes were misaligned with the right-aligned slots, so a press could pick a neighbour). Slide across to scrub, with a selection haptic per bar. Only the pressed bar whitens; the others stay as they are.
- Tests: chart label tests in statistics.test.ts. typecheck, lint, format clean; 158 unit + 114 integration pass. Release simulator (iOS 26.5): chart checked with 3 weeks of seeded entries across Nov/Dec, held-bar screenshot; Maestro 02 passes.

## 2026-12-11: Opening animation (D-049)
- `src/features/intro/`: IntroOverlay (Reanimated + react-native-svg; the icon geometry in introTimeline.ts, colours from RAMP/PROGRESS_TRACK), introGate (app-ready signal from the root layout, replacing HideSplash). Overlay sits above DatabaseProvider, hides the native splash on first layout, fades when built and ready.
- Launch screen: assets/splash-blank.png (transparent) in app.json; the generated ios/ SplashScreenLogo images replaced to match.
- Tests: intro.test.tsx (timeline = icon geometry, ≤1.4 s; waits for both build and ready; hidden from VoiceOver). 163 unit + 114 integration pass; typecheck, lint, format clean.
- Release simulator (iOS 26.5): cold launch recorded and checked frame by frame; Maestro 01, 02, 13, 19 pass. About 2 s of plain launch screen precedes the intro on the simulator (code start-up); not yet measured on the iPhone.


## 2026-12-26: Earlier days as calendar pages
- Today's tasks › Earlier days: each row leads with a calendar page (`src/features/tasks/PastDayRow.tsx`): month on the band, day number below, a torn-off page edge behind. The page fills from the bottom by the day's done fraction in the progress ramp; a finished day gets a check on the corner. Fixed-width pages line the dates up; the line beside reads "Yesterday" or the weekday in full, with the count on the same line (tabular figures) and task names below (two lines max).
- `calendarLeaf` in domain/period/format.ts (year on the band for an earlier year), tested in period.test.ts.
- typecheck, lint, format clean; 165 unit pass. Release simulator (iOS 26.5): seeded a week of mixed days and checked by screenshot; Maestro 13 passes.

## 2026-12-27: Calendar pages across the app; units set apart
- `CalendarLeaf` (src/shared/components) is the calendar page from Earlier days, in three sizes: xs, sm, lg. It is used in:
  - Earlier days rows (sm)
  - History period rows (sm). The page is a day, or the day a week/month started; it fills with the period's progress and gets a check when the target is hit. The current period is drawn still on the pad (accent border, no torn page). Titles: Today / Yesterday / weekday, "This week", or the range.
  - Entry-list day headings (xs)
  - The past-period banner (xs)
  - The earlier task day summary (lg)
- `periodLeaf` added in domain/period/format.ts; `calendarLeaf` now says "Today".
- Recent activity and entry rows show the amount bold with the unit lighter and set apart ("+33  balls"), via `entryParts` (shared/formatting/measure.ts).
- Tests: period.test.ts (periodLeaf) and shared/formatting/__tests__/measure.test.ts (entryParts). 170 unit pass. typecheck and lint clean. Release simulator (iOS 26.5) screenshots checked: History, past-day page, task day, dashboard.

## 2026-12-27: UI update, Direction A with today's calendar page (D-050)
- Dashboard: CalendarLeaf `xl` for today in the header (fills with Counters moved; testID today-summary only when there is a summary). TodaySummaryCard removed. CounterTile has `hero` (full width, 104 gauge) and compact layouts on white; "6 more today" / "Reached this week". TodayTasksCard is a one-line row with TaskMarks. Recent activity: time, progress dot, title, amount.
- MiniGauge `sweepIn`: fill sweeps once per launch when the intro starts to fade (`markIntroRevealed` / `useIntroRevealed` in introGate). ScalePressable (shared) for the press sink.
- Counter screen: card face in the ground colour, ring ticks to match; "of 20 reps" under the number; "18 more to 20" via AnimatedProgressNumber with a worklet format; one white bar for History / Statistics / Reward.
- Today's tasks: header title removed; date + large summary + TaskTicks (spring, ripple on all done); white Group and swipe rows.
- Tests: dashboard.test.tsx updated (summary label, hero amount, tasks line). 170 unit pass; typecheck, lint, format clean. Release simulator (iOS 26.5): screenshots of all three screens and a cold-launch recording checked; Maestro 01, 08, 09, 11, 12, 13, 16, 17, 19 pass.

## 2026-12-27: Planning ahead and tasks that take several days (D-051)
- Schema v12: `day_tasks.end_date`, `task_routines.end_date` (additive). Rules in domain/tasks/rules.ts: `validateSchedule`, `spanPosition`, `isOnDay`, `lastDayOf`, `spanDays`.
- Repository: create on any day from today to a year out; runs of several days; repeats with a start and optional last day; logging only on a day the task is on (`task_future` before it).
- Queries: a day's list includes runs that cover it, measured as of that day; later days preview repeating tasks; `getUpcomingDays`; history includes each day of a run.
- UI: editor When section (Day, Takes several days + Finish by, Stop on a day + Last day); Upcoming on Today's tasks (UpcomingDayRow, CalendarLeaf `ahead`); a day ahead is editable (TaskDayScreen PlanAheadScreen); rows show "day 3 of 7".
- Tests: domain tasks.test.ts (scheduling), data planning.int.test.ts (14, incl. v11 → v12 migration). 174 unit, 128 integration pass. Release simulator (iOS 26.5): screenshots checked; Maestro 22 (new), 13, 08, 17, 21 pass.

## 2026-12-28: CEREMONY tears off the period's page (D-052)
- `ceremonyLeaf` (domain/period/format.ts): the page per period (daily date, weekly days, monthly month, lifetime goal), tested in period.test.ts.
- ceremonyTimeline: `page` and `tear` steps; message after the tear. Controller: `pageIn`/`tearOff` shared values, reset on start and dismiss, page cleared before a video flip. `CeremonyPage` (interaction/) draws the pad, tear and check; CounterScreen fades the ring under it.
- Dashboard tiles: fixed line heights so a name in Chinese lines up with its neighbour; "Counter" heading stays on one line.
- Tests: interaction.test.ts step order updated. 178 unit pass. Release simulator recordings: daily, weekly, video reward. Maestro 01, 07, 09, 10, 11, 17 pass.
- Ceremony demo canvas: https://claude.ai/artifact/K7Srsud3WUMQz3zye81wZA

## 2026-12-28: Cleanup
- Disk: removed ios/build-sim (stale since Dec 8, 5.7 GB) and the prototype's regenerable node_modules, ios/Pods, ios/build and .expo (1.2 GB); .DS_Store files; empty e2e/. Folder 18 GB → 11 GB.
- Repo: removed unused assets favicon.png and splash-icon.png (replaced by splash-blank, D-049); duplicate bare `expo-font` plugin entry in app.json; fixed the run-together last line of .gitignore; deleted the merged local branch remove-memos-plain-icon.
- Code: removed unused exports (isAppError, liveDatabaseFile, isToday, yesterdayOf, compareDates, maxDate, COUNTER_MODES/STATUSES/GOALS, isSingleEffort, hasTarget, completedTheDay). Shared `BottomSheet` (shared/components) replaces the modal/backdrop/grip copied into the amount, past-entry, history-entry and task sheets; backdrop is `color.sheetBackdrop`. `CalendarDayRow` (features/tasks) is the one row layout for Earlier days and Upcoming.
- Checks: typecheck, lint, format clean; 178 unit, 128 integration pass; Release simulator build; Maestro 02, 09, 13, 14, 15, 21, 22 pass.

## 2026-12-29: Ceremony page made smooth (D-052)
- CeremonyPage: lifts toward the viewer (it hid behind the Done page while tilting away); peel and drop as smooth curves; band rounds its own corners (no clipping); memoised and pre-mounted on targeted Counters.
- Controller: page spring and tear timing started on the UI thread with `withDelay` at the ceremony's start; JS steps keep only the haptic and the Reduce Motion end state. Page spring damping 15 → 20.
- Checks: 178 unit pass; Release simulator recording checked at 30 fps; Maestro 01, 07, 09, 11, 17 pass.

## 2026-12-29: Colour themes (D-053)
- Theme system: `palettes.ts` (six themes' raw colours), `theme.ts` (derived tokens, `ON_PROGRESS`, `withAlpha`), `themeStore.ts` (`useTheme`, `setTheme`), `createStyles.ts`. Static `color`, `type` and ramp exports removed; 62 files moved to `useTheme`/`createStyles`; leftover hex values became tokens (accentSoft, accentSelected, tick, gauge tones, pageUnder, statusHit, backPanel, notice).
- Settings → Appearance → Theme (`ThemeScreen`): live preview, six dial swatches; stored in preferences, applied before first render. Intro veil and dial keep the launch colours.
- Tests: `shared/theme/__tests__/themes.test.ts` (48: completeness, contrast per theme, distinct accents, Evergreen unchanged, store and style cache). 226 unit, 128 integration pass. Release simulator screenshots of all six themes on seven screens and the ceremony; Maestro 23 (new), 01, 02, 07, 08, 09, 11, 13, 17, 19 pass.


## 2026-12-29: Swipe down to close (D-054)
- `BottomSheet`: pan to close (follows the finger, backdrop fades, closes past 25 % or on a flick, else springs back); `SheetScrollView` scrolls to the top before the sheet moves; VoiceOver escape closes. The four sheets use `SheetScrollView` for their bodies.
- `RewardNudge`: swipe down dismisses the card.
- Tests: gesture-handler jest setup in `test/setup.ts`; 226 unit pass. Maestro 24 (new) passes; native swipes (Counter edge-back, task editor swipe-down) checked.

## 2026-12-29: Dashboard bottom bar
- Past Counters and Settings are now an icon bar (archive and gear, small captions) styled like the Counter screen's History/Statistics bar; the number of past Counters shows as a badge on the archive icon. Replaces the plain grouped rows.
- Checks: typecheck, lint, 226 unit pass; Release simulator screenshot; Maestro 03, 04, 08, 23 pass.

## 2026-12-29: Drag tiles on the Dashboard (D-055)
- `DashboardGrid` (new): the Dashboard's tiles as one wrapping row with a hold-and-drag gesture on the grid; floating copy, hole, gliding tiles (layout transitions), hero swap, landing; preview order until the Dashboard reloads. Tiles offer Move earlier / Move later to VoiceOver. A tile's hold no longer opens Edit order.
- `reorder.ts`: `slotAt` and `moveId` (worklets).
- Tests: reorder (slot hit-testing, moves), dashboard (tile move actions; none with one Counter). 231 unit pass. Maestro 25 (new).

## 2026-12-30: Statistics for each kind of Counter (D-056)
- `domain/statistics/insights.ts` (new): attempts and their sum, attempts at the target, days that beat the best, average and largest entry, per active day, busiest day, current-period attempts, rhythm (weekday and part of day, after 5 active days, ties named as none).
- `statisticsQueries.ts`: `getHourAggregates` (entries by local day and hour, from each entry's stored offset); `StatisticsReadModel` gains `insights`.
- `features/statistics/EntryInsights.tsx` (new): "Today, attempts" tile, Attempts / Sessions / Entries section, Your rhythm / When you do it section; wired into `StatisticsScreen`.
- Tests: insights (10), sections per kind (5), integration (2). 246 unit, 130 integration pass. Maestro 26 (new); Release simulator screenshots of one-go, weekly amount, timer, tap and check Counters.

## 2026-12-31: Longer reward sounds and trimming (D-057)
- Limits: videos 50 MB (30 s); sounds 10 min and 50 MB. `clipLengthsFor`, `fitClip`, `playWindow`, `clockText` in `domain/reward/types.ts`.
- Schema v13: `counter_rewards.clip_start_ms`, `clip_ms`; `setRewardClip`; mapper and save carry the clip.
- `modules/audio-waveform` (new local Expo module, AVFoundation) and `platform/audio/waveform.ts`.
- Picking a sound over 15 s stages it (`StagedSound`) and opens `reward-trim` (`RewardTrimScreen`, `AudioTrimmer`); Reward shows "Plays 1:24 – 1:54" and "Choose the part that plays".
- `AudioReward` starts at the part, leaves at its end, fades out.
- Tests: reward domain (6), trimmer (7), clip and migration integration (6). 259 unit, 136 integration pass. Maestro 27 (new), 01, 06, 07, 09, 10 pass; 05 stops in the system share sheet before Save (backup itself is made; backup code unchanged).

## 2026-12-31: Attempts by day and live current figures (D-058)
- `insights.ts`: `today`, `recentDays` (last 7 active days). `EntryInsights.tsx`: `AttemptsByDaySection`; `CurrentAttemptsTiles` shows today for every period.
- `LiveStatTile`, `useCountUp`: coloured, counting numbers for the current period and today only. `StatTile` gains `tint` and `spokenValue`.
- Tests: insights (2 new), statistics components (4 new), one-go integration extended. 265 unit, 136 integration pass.

## 2026-12-31: Recent activity on its own screen (D-059)
- `getRecentActivity` (30 per page), `useRecentActivity` (pages dropped on close); `DashboardReadModel.recentActivity` became `latestActivity`.
- `features/activity/` (new): `ActivityScreen`, `ActivityRows`; route `/activity`. `ActivityCard` on the Dashboard replaces the list.
- 270 unit, 137 integration pass. Maestro 28 (new), 03, 04, 08, 09, 12, 13, 19, 25 pass.

## 2027-01-01: Dashboard header with one button (D-060)
- `DashboardScreen`: + on a soft circle (`IconButton soft`), 8 pt inside the cards' edge; "Edit order" (icon `order`) in the bottom bar with two or more Counters; Done replaces + while editing, and the page goes to the top.
- 271 unit, 137 integration pass. Maestro 08 and 25 (now through `subflows/edit_order.yaml`), 03, 28 pass.

## 2027-01-01: Fixed header and bottom group on the Dashboard (D-061)
- `DashboardScreen`: only the Counters scroll (`counters-scroll`); header on top, `dashboard-dock` (tasks, activity, bar) at the bottom, hidden in Edit order. `EdgeFade` (new) softens both edges. `TodayTasksCard` with tasks gets a card.
- 272 unit, 137 integration pass. Maestro 03, 04, 08, 13, 19, 21, 23, 25 pass. 28 failed once (back on the Dashboard after tapping an entry; not reproduced, cause unknown), then passed on reruns.

## 2027-01-01: Themes redesigned (D-062)
- `palettes.ts`: Original kept; Patina, Blueprint, Fig, Dawn, Tea, Ink replace the other five, each on its own coloured ground. `storedThemeId` maps retired choices.
- `ThemeScreen`: fixed sample (the Counter's ring, number, Add button) that runs empty to full on a choice; one row per theme with its dial unrolled.
- 290 unit, 137 integration pass. Maestro 01, 08, 13, 19, 23 pass. Release simulator photographed in every theme; celebration seen in Fig. iPhone not checked.

## 2027-01-01: Codebase and design review
- Fixed: the Dashboard gauges never swept in at launch (the Reduce Motion hook's object was tested instead of its value). They now sweep once per launch.
- Shared by more than one screen, so now in `shared/components`: `BottomBar`/`BarLink` (was built twice), `UndoBar`, `Toast`, `EdgeFade`, `MiniGauge`. `DockCard` draws all the Dashboard's fixed rows.
- 292 unit, 137 integration pass. All 27 Maestro journeys run on the Release simulator: 26 pass; 05 stops in the simulator’s share sheet, as before. iPhone not checked.
- No import cycles: `countStyles.ts`, `loadCounter.ts`, and the palette types moved. Merged duplicate buttons, task-removal prompts, duration formatters and confetti colours. Removed unused tokens, icons, a type and 30 needless exports.
- README images retaken; docs 05, status and README brought up to date.
