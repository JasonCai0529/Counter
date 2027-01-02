# Counter — Product and Architecture Decisions

This file records decisions that should not be repeatedly reopened by coding agents without new evidence. It is not a replacement for the numbered specifications; it is a concise durable decision log.

## D-001 — Core object name

**Decision:** Use **Counter** for V1.

**Rationale:** Neutral across domains and does not imply every pursuit has a finish line.

**Status:** Accepted.

---

## D-002 — Product scope

**Decision:** V1 is an iPhone App Store product.

**Rationale:** Focus engineering/release quality on one platform and the intended launch channel.

**Status:** Accepted.

---

## D-003 — Local-first V1

**Decision:** No account, backend, cloud database, or multi-device sync in V1.

**Rationale:** Keeps the product private, offline-capable, simpler, and focused on validating the core experience. Cloud/sync is a separate future architecture topic.

**Status:** Accepted.

---

## D-004 — Technology foundation

**Decision:** Keep Expo + React Native + TypeScript. Do not rewrite in SwiftUI.

**Rationale:** Current implementation already solves the most difficult interaction/media/platform behaviors; a rewrite creates regression risk without solving a demonstrated blocker.

**Status:** Accepted.

---

## D-005 — Navigation

**Decision:** Replace custom `App.tsx` route state with Expo Router stable Stack.

**Rationale:** Production navigation hierarchy, native iOS back behavior, routing, and notification routing require a real navigation system.

**Status:** Accepted.

---

## D-006 — Persistent truth

**Decision:** SQLite raw progress entries are authoritative. Totals/statistics/periods are derived.

**Rationale:** Prevents drift between stored aggregates and historical truth; supports correction and future re-interpretation.

**Status:** Accepted.

---

## D-007 — No ORM by default

**Decision:** Use typed repository/query modules over direct parameterized SQLite.

**Rationale:** Schema is modest, aggregation is SQL-friendly, transaction control matters, and an ORM adds little V1 value.

**Status:** Accepted; reconsider only if complexity materially changes.

---

## D-008 — Read/cache layer

**Decision:** Use TanStack Query for asynchronous read models, not for high-frequency animation state.

**Rationale:** Standardizes loading/error/cache/invalidation across Dashboard/History/Statistics while preserving specialized Counter performance.

**Status:** Accepted.

---

## D-009 — No Redux/Zustand

**Decision:** Do not add a general global client-state library in V1.

**Rationale:** State ownership is already clear: SQLite, Query cache, Reanimated/refs, local form state, Router.

**Status:** Accepted.

---

## D-010 — Counter interaction is protected

**Decision:** MICRO, CEREMONY, ring, number, Add physics, particles, sound/haptics, and reward transition are protected behavior during architectural refactors.

**Rationale:** They are the tested differentiating asset of the prototype.

**Status:** Accepted.

---

## D-011 — Targets optional

**Decision:** Counter may have no target.

**Rationale:** Progress can be valuable without a finish line. Target is a milestone, not the definition of progress.

**Status:** Accepted.

---

## D-012 — Periods

**Decision:** V1 periods are Daily, Weekly, Monthly, Lifetime.

- Daily: standard local calendar day.
- Weekly: seven-calendar-day creation-anchored blocks.
- Monthly: creation-anchored month intervals with clamp.
- Lifetime: no reset.

**Status:** Accepted.

---

## D-013 — No historical configuration versioning in V1

**Decision:** Changing target/period does not create configuration versions. Raw entries remain; current configuration reinterprets relevant historical statistics.

**Rationale:** Full versioned semantics adds substantial complexity; V1 will warn the user before changes.

**Status:** Accepted.

---

## D-014 — Mode immutability after history

**Decision:** Tap/Amount mode cannot change once entries exist.

**Rationale:** Prevents historical semantic corruption.

**Status:** Accepted.

---

## D-015 — Corrections delete entries

**Decision:** Undo/historical correction deletes the actual entry. No negative progress records.

**Rationale:** Keeps history truthful and model simple.

**Status:** Accepted.

---

## D-016 — Amount notes

**Decision:** Amount entries may include an optional short note, max 160 characters.

**Status:** Accepted.

---

## D-017 — Retrospective Amount logging

**Decision:** Amount entries may use a historical date/time under secondary More Options.

**Rationale:** Real users forget to log immediately; progress tracker should permit accurate correction without slowing normal entry.

**Status:** Accepted.

---

## D-018 — Lifecycle

**Decision:** Counter status: Active, Completed, Archived. Delete is permanent and separate.

**Status:** Accepted.

---

## D-019 — Dashboard-first Home

**Decision:** Main screen is a dashboard with grouped content, active Counter collection, summary, and recent activity; not a plain long list.

**Status:** Accepted.

---

## D-020 — Manual Counter ordering

**Decision:** User controls active Counter order.

**Rationale:** Personal importance is not reliably inferred by recency/algorithm.

**Status:** Accepted.

---

## D-021 — Separate Statistics

**Decision:** Detailed Statistics is a separate visible destination from the Counter screen.

**Rationale:** Protects the primary recording interaction from clutter while preserving deep perspective.

**Status:** Accepted.

---

## D-022 — Reward ownership

**Decision:** Reward media is per Counter, one optional audio or video reward.

**Status:** Accepted.

---

## D-023 — Targetless Counters have no CEREMONY

**Decision:** V1 does not invent independent milestones. CEREMONY is target-driven.

**Status:** Accepted.

---

## D-024 — Reminders

**Decision:** Per-Counter opt-in inactivity reminder. Default time 8 PM local, user-adjustable. Trigger only when nothing recorded that calendar day. Max one/Counter/day and five notifications/day app-wide. Aggregate same-time reminders where possible.

**Status:** Accepted, timing subject to beta refinement.

---

## D-025 — No punitive streak model

**Decision:** Do not make streak loss a core motivational mechanic.

**Rationale:** Earned progress should not feel erased by temporary inconsistency.

**Status:** Accepted.

---

## D-026 — Visual character

**Decision:** Calm at rest, expressive in response. Neutral interface; progress carries color.

**Status:** Accepted.

---

## D-027 — Charting

**Decision:** Build focused SVG/Reanimated charts; do not add a general chart framework for V1.

**Status:** Accepted unless future visualization scope expands.

---

## D-028 — Local notifications only

**Decision:** No push token/server. Use rolling one-off local schedules rather than permanent repeating notifications.

**Status:** Accepted.

---

## D-029 — Explicit backup/restore required

**Decision:** Production V1 must support user-controlled full backup and replacement restore.

**Rationale:** Long-term progress is valuable; local-only must not mean fragile.

**Status:** Accepted.

---

## D-030 — Restore replaces, does not merge

**Decision:** V1 restore replaces current dataset after validation/safety snapshot.

**Rationale:** Merge semantics are effectively sync/conflict resolution and belong to a future architecture.

**Status:** Accepted.

---

## D-031 — No custom backup encryption in V1

**Decision:** Do not invent a bespoke encryption/key-recovery system. Rely on iOS sandbox for live data and user-selected destination security for exported backups.

**Status:** Accepted; revisit if threat model changes.

---

## D-032 — Initial privacy posture

**Decision:** No ads, tracking, product analytics, third-party crash SDK, remote backend, or runtime EAS Update in initial production V1.

**Rationale:** Maintains genuine local-first behavior and reduces privacy/security/release complexity.

**Status:** Accepted; any later addition requires privacy review.

---

## D-033 — Dark mode

**Decision:** Not required for V1. Use semantic tokens to preserve future path.

**Status:** Accepted.

---

## D-034 — Scope exclusions

**Decision:** Do not allow V1 implementation scope to expand into cloud sync/accounts, Android, Apple Health, AI coaching, social/leaderboards, subscriptions, widgets/watchOS, shared Counters, or automatic activity tracking.

**Status:** Accepted.

---

## D-035 — Daily task list

**Decision:** Add a task list for the day: a short plan (max 20) of things to do, each with a number to reach ("20 push-ups", "30 questions", "50 balls potted"). A task either counts on the list itself (+1, an amount, or "Finish") or follows an active Counter, in which case its progress is that Counter's measure on that calendar day (best attempt for in-one-go Counters). Linked progress is derived from `entries`, never copied; logging for a linked task happens on the Counter screen, where MICRO/CEREMONY live. Standalone tasks own rows in `day_task_entries` (`value > 0`, cascade on task delete). Only today's list can change; earlier lists are a read-only record. A new day starts empty, with a one-tap "Repeat <day>'s list" (fresh progress; links to inactive Counters are dropped). Finishing the whole list gets one calm acknowledgement (success haptic + banner), not a CEREMONY. Deleting a Counter keeps its tasks, unlinked.

**Rationale:** Requested by the product owner. Keeping every task numeric keeps the feature progress-first (docs/01: Counter is not primarily a to-do list) and lets the list reuse Counter progress instead of creating a second source of truth.

**Status:** Accepted (schema v6). A new day no longer always starts empty, and repeating a list can take only some tasks: see D-046.

---

## D-036 — Logging for an earlier day from the recent-periods strip

**Decision:** On the Counter screen, each earlier ring in the recent-periods strip opens a sheet that adds progress to that period. Daily Counters log to that day; weekly and monthly Counters ask which day of the period. Tap Counters choose a number of taps (1–500), stored as that many +1 entries so History and entry counts stay truthful. Amount Counters take an amount and an optional note. The entry is timestamped at local noon of the chosen day.

The past fills quietly: no MICRO and no CEREMONY. The current period is never written this way, because the Add button owns it, along with its exactly-once CEREMONY. Lifetime Counters have only a current period, so their strip is display-only. A single Undo removes the whole past-day entry. Days before the Counter's creation date remain unloggable, as in D-017.

**Rationale:** Users forget to log. The strip already shows which days are empty, so tapping one of them is the most direct way to fill it. D-017's More Options path stays available for Amount Counters that need an exact time.

**Amendment (any older day):** The sheet has a native date picker, so it reaches any day from the Counter's creation to the last day of its previous period, not only the strip's days. It is also reachable from History ("Add for an earlier day") and from an ended period's page ("Add to <day/this week/this month>"), each with the same Undo bar. The loggable range is computed once (`pastLoggableRange`) and shared by every entry point.

**Status:** Accepted.

---

## D-037 — Correcting an entry in place

**Decision:** Tapping an entry in History opens an editor. For Amount Counters, the amount, the note and the day can change. A Tap entry is always +1, so only its day can change. Deleting moves into the same sheet, behind the existing confirmation. When an entry moves to another day it keeps its clock time; moved to today, it is never put later than now. Days before the Counter's creation and days in the future are refused. Edits are quiet: no MICRO and no CEREMONY, even when the change lands in the current period and crosses the target. Totals, statistics and linked tasks follow because they are derived. As with deletion, edits are allowed for completed and archived Counters.

**Rationale:** The most common correction is a typo or the wrong day, and delete-then-re-add loses the note and the original time. Editing the row keeps the history truthful without negative records (D-015 still holds). CEREMONY stays tied to the Add button's live crossing; replaying it for a correction would celebrate bookkeeping.

**Status:** Accepted.

---

## D-038 — Drag to reorder in Edit order mode

**Decision:** Edit order mode lists the active Counters as rows. A row moves by dragging its grip, or by touching and holding anywhere on it, and the other rows make room as it passes. Dragging is only possible in this mode (docs/03). Touching and holding a Dashboard tile enters the mode directly. The order is saved when the user taps Done. VoiceOver users get "Move up" and "Move down" actions on each row instead of visible arrow buttons.

**Rationale:** The move-up/down buttons were accessible but slow and visually busy for more than a few Counters. Drag is the native iOS idiom, and the VoiceOver actions keep the accessible path.

**Status:** Accepted.


---

## D-039 — Timers: Counters measured in time

**Decision:** A fourth way to count, "Time it", creates a timer. A timer is an Amount Counter whose amounts are minutes. The counters table records this as `measure = 'time'`, the unit is fixed to `min`, and time is shown as "1h 25m". The main button starts and stops a session.

- **What is stored for a running session:** only its start instant (`counters.timer_started_at`). Elapsed time is always now − start, so a session keeps counting while the app is in the background, closed or killed. It also survives restarts and backups.
- **While running:** the Counter screen shows a stopwatch inside the ring, the ring and strip fill live, and the Dashboard tile shows a running clock.
- **Stopping is the timer's Add:** it goes through the protected interaction controller, so it gets the add animation, the transaction decides any celebration exactly once, and Undo works. Undo on a stop removes the session's time and resumes the timer from its original start.
- **Midnight:** a session that crosses midnight is split into one entry per day, so each day keeps its own time.
- **Short sessions:** a stop within a second of the start records nothing.
- **Discard:** with a confirmation, a running session can be discarded.
- **Completing or archiving:** a running session is stopped and kept, never thrown away.
- **Reminders:** a running timer counts as progress today, so the "nothing recorded" reminder holds off.

Everything else reuses the Amount machinery unchanged: time added by hand (with note and backdated date/time), earlier days (D-036), editing in History (D-037, as hours and minutes), statistics, one-go ("In one sitting": the longest session counts), targets and celebrations, rewards, reminders, tasks that follow the Counter, backup and restore.

**Rationale:** Study and practice are measured in time, and typing minutes after the fact is friction. Storing minutes in the existing entries table keeps a single source of truth, so every screen stays correct even where only the generic "min" unit is shown. Keeping only the start instant is what makes the timer immune to app suspension.

**Status:** Accepted (schema v7).


---

## D-040 — App typefaces (trial)

**Decision:** The app uses two typefaces instead of the iOS system font:

- **Bricolage Grotesque** for titles and numbers.
- **Plus Jakarta Sans** for everything else.

How it is set up:

- **Bundled with the app:** both fonts are open-licence Google Fonts, embedded at build time through the `expo-font` config plugin in `app.json`, weights 400–800. Nothing is downloaded at runtime.
- **One place to change:** every screen uses the shared `Text`/`TextInput` (`src/shared/components/Text.tsx`), so the typeface is chosen by `FONT` in `src/shared/theme/typography.ts`. Trying another pairing is a one-line change plus a rebuild.
- **The main Counter number:** it keeps React Native's own `TextInput` (protected UI-thread updates) and takes `FONT.display` through its style.
- **Tabular digits:** both families have them.

**Rationale:** The user felt the system text was flat next to the colourful progress visuals. Applying SF Pro Rounded (`ui-rounded`) was tried first, but the change was too subtle to notice. This amends docs/04 "Use the iOS system typeface".

**Status:** Trial. Kept or swapped after the user sees it on device.

---

## D-041 — Counters and tasks you just complete

**Decision:** A fifth counting style, **Just complete it**, for things that are done or not done, with no number to measure: write the paper, call home.

- **Creation:** choosing it skips the target and unit questions. The last question becomes "How often?": Every day, Every week, Every month, or Just once (the lifetime period).
- **Counter screen:**
  - A wide rectangular **Complete** key replaces the round + button. It is built like the round button (collar, base and sinking face, tones from the progress ramp) and uses the same press, sound and haptics.
  - Once the period is done, it rests at the end of the ramp as **Completed** with a check mark and takes no further presses.
  - The ring's centre reads "To do", and a check mark scales in as the ring fills.
  - Undo works as usual. After Undo has gone, **Mark as not done** (with a confirmation) deletes the period's completion.
- **Model:** a check Counter is a Tap Counter with target 1 and no unit.
  - Completing it is a genuine target crossing, so it gets exactly one CEREMONY and plays its reward.
  - Periods, history, statistics, reminders and linked tasks all reuse the existing machinery.
  - Earlier periods can be marked done from the strip or History (D-036).
- **Once per period:** the database refuses a second completion in the same period. This covers a new completion, a completion added for an earlier period, and an entry moved onto a period that is already done.
- **Display:** "Done" / "Not done yet" / "To do" replaces numbers everywhere (Dashboard tile, History, period detail, recent activity, VoiceOver). Statistics shows times completed and a completion rate, with no averages.
- **Plan today:** the task editor asks "What kind of task?": Reach a number, or Just complete it.
  - A task you just complete has no amount or unit, and its row shows a rectangular **Complete** key that turns into **Done**.
  - It can follow a check Counter. The Counter list is filtered to the same kind.
- **Schema v8 (additive):** `counters.checkoff` and `day_tasks.checkoff`, both `INTEGER 0/1`, default 0.
  - The `measure` CHECK constraint can't be widened without rebuilding `counters`, and dropping that table would cascade-delete entries. So a check Counter keeps `measure = 'count'` and the domain reads it as `measure: 'check'`.
  - Restore validation rejects a check Counter that isn't a Tap Counter with target 1.
  - Existing data is unchanged: a Tap Counter whose target happens to be 1 stays a number Counter.

**Rationale:** Some progress has no meaningful number. Forcing a target and a unit onto it made the app ask questions with no good answer. Building it on Tap with target 1 reuses the protected interaction and the CEREMONY rules instead of adding a parallel path.

**Status:** Accepted (schema v8).

---

## D-042 — Memos

> **Superseded by D-045:** Memos were removed in schema v10.

**Decision:** Memos are plain text notes in the spirit of iOS Notes, for writing things down and nothing more: no folders, formatting, attachments or links to Counters.

- **Where:**
  - A **Memos** card on the Dashboard, above Past Counters and Settings. It shows the latest three titles, or a quiet invitation when there are none.
  - `/memos` lists every memo, newest edit first, with its title, when it was edited and a one-line preview.
  - The header's + starts a new memo.
- **Editor:**
  - A full-screen page with an edit stamp at the top.
  - Like Notes, the first line is set as the title (display face).
  - It saves automatically half a second after typing pauses, and again on leaving.
  - "Done" dismisses the keyboard.
  - The trash button deletes the memo, after a confirmation.
  - A memo that is empty when left is not kept.
- **Storage (schema v9, additive):** a `memos` table (`id`, `body` ≤ 20,000 characters, `created_at`, `updated_at`). It has no foreign keys, because memos stand apart from Counters.
  - The id is chosen when the editor opens, so the first save creates exactly that memo.
  - Saves are queued in order.
  - Unchanged text keeps its place in the list.
- **Data:** memos are in the database, so backup and restore carry them. A restore must contain the table, and rejects an oversized body. "Delete all data" removes them, and its copy says so.

**Rationale:** The user wanted somewhere in the app to write things down. It lives on the Dashboard with Plan today, uses the same cards, type and tones, and adds no dependency, permission or network use.

**Status:** Accepted (schema v9).

## D-043: The memo editor is a plain native iOS text view

> **Superseded by D-045:** Memos were removed in schema v10.

**Context.** The editor set the memo's first line as a bold title by rebuilding the field's styled text on every keystroke. On iOS that resets the text view each time: selection, the edit menu, the cursor loupe, undo and keyboard suggestions all broke ("you can only type and delete").

**Decision.** The editor is an uncontrolled `TextInput` (`defaultValue`, changes read through `onChangeText`) in one body style. iOS owns the text, so double-tap/drag selection, Cut/Copy/Paste/Replace/Look Up, the loupe, shake or three-finger undo/redo, dictation, autocorrect and text replacements all behave as in any iOS app. The first line still names the memo in the list and on the Dashboard; it is no longer bold inside the editor. No dependency was added (a rich-text/WebView editor would add weight, network/privacy review and a storage format change for no requested feature).

## D-044: A running timer is pinned to the Lock Screen and Dynamic Island

**Context.** A running timer was only visible inside the app. The user wants its clock pinned above notifications while it runs, and gone when it stops.

**Decision.** Each running timer Counter gets an iOS Live Activity (ActivityKit): on the Lock Screen and in Notification Center it shows the stopwatch, the Counter's title, "Since <start time>" and the elapsed clock. The Dynamic Island shows the stopwatch and the clock, expanding to the title. The clock is `Text(timerInterval:)`, so iOS ticks it with no app updates. Tapping it opens the Counter (`counter://counter/<id>`).

- **The database is the truth.** `syncLiveTimers` reads the running timers (`timer_started_at` set, active, time measure) and makes the activities match. It ends the missing or stale ones, updates a changed start and starts the new ones. It runs after start, stop, discard, undo-stop, status change, rename, delete, delete-all and restore, and on launch and every return to the foreground. A missed sync is corrected by the next one. Syncs never overlap.
- **Local only.** `pushType: nil`: no push token, no `aps-environment` entitlement, no network. Failures are logged (`live_timer.sync_failed`, reason only, never titles) and never block a timer write.
- **No new dependency.** A local Expo module (`modules/live-timer`) talks to ActivityKit. An in-house config plugin (`plugins/withLiveTimer.js`) adds the WidgetKit extension target `LiveTimer` (iOS 16.4+) and `NSSupportsLiveActivities` at prebuild. The activity type is compiled into both targets from two identical copies, and a unit test keeps them identical.
- The user can switch Live Activities off in Settings; timers work exactly as before.

**Limits.** iOS ends a Live Activity after about 8 hours (the clock then stays on the Lock Screen, stale, for up to 4 more). The timer itself keeps running in the database, and the next launch or foreground starts a fresh activity. Free provisioning needs an App ID for the extension (`com.jason.progresscounter.LiveTimer`), which Xcode creates automatically.

## D-045: Memos removed

**Context.** Memos (D-042, D-043) duplicated what dedicated note apps already do better, and they pulled Counter away from its one job: making progress feel like progress.

**Decision.** The feature is gone: the `/memos` list and editor, the Dashboard Memos card, the Memos link on the empty Dashboard, and the code behind them (domain, repository, services, query, icon, time formatters).

- **Data (schema v10).** At the owner's request, the `memos` table and its index are dropped, memos included. A v9 database loses its memos on upgrade. A v8 database goes straight to v10, and new databases never create the table. A restored v9 backup migrates the same way, so its memos are dropped too. Nothing else changes.
- "Delete all data" and the backup description no longer mention memos.

**Status:** Accepted (schema v10).

## D-046: Tasks that repeat every day; repeat part of a list; swipe to delete

**Context.** Some tasks belong on every day's list, such as a study session or a workout. With D-035 that meant tapping "Repeat <day>'s list" each morning, which also brought back one-offs and broke the chain after a skipped day. Removing a task took three taps through the editor. Repeating a list was all or nothing.

**Decision.**

- **Repeat every day.** The task editor has a "Repeat every day" switch, for tasks that count on the list and for tasks that follow a Counter. It saves a *routine* (schema v11, `task_routines`), the standing plan for the task.
  - **Placement.** The first time a day's list is read, each routine is placed on it once, as an ordinary `day_tasks` row with `routine_id` set, with fresh progress, in routine order, after anything already there. This happens on today's list (or a later day's), never on an earlier one. `last_planned_date` records the last day a routine was placed, and a unique `(routine_id, local_date)` index refuses a second copy.
  - **Edits apply from today on.** Earlier days keep what they had.
  - **Switching off.** Removes the routine. Today's copy stays, with its progress, as a one-off.
  - **Reordering.** Reordering today's list also sets the routines' order for later days.
  - **Linked Counters.** A link to a Counter that is no longer active is left off that day's copy. Deleting the Counter unlinks the routine (`ON DELETE SET NULL`).
  - **Caps.** At most 20 routines. When the day's list is full, a routine is skipped for that day.
- **Swipe to delete.** On today's list, swiping a task left reveals Delete. VoiceOver gets the same action on the row.
  - A one-off with nothing logged goes at once. One with its own progress asks first.
  - A repeating task asks "Remove from today" or "Stop repeating". Removed from today, it doesn't come back until tomorrow.
  - The editor's "Remove task" uses the same prompt.
- **Repeat part of a list.** "Repeat <day>'s list" and "Add from <day>'s list" (shown once today has tasks) open a picker. It has every task ticked, except any already on today's list by name, plus a Select all / Deselect all toggle. The chosen tasks are copied in their original order with fresh progress. Repeating tasks are never offered or copied, since they place themselves, and the "previous day" offered is the last day with one-off tasks.

**Not done, to stay progress-first (docs/00).** No streaks, no "missed" marks, nothing carried over. A day the app wasn't opened has no list, rather than one marked as failed.

**Data.** Additive: one table plus a nullable column and a partial unique index on `day_tasks`. Backup and restore carry routines. A restore validates them. "Delete all data" removes them.

**Status:** Accepted (schema v11).

## D-047: The iOS app adopts the UIScene life cycle

**Context.** Built with the iOS 27 SDK (Xcode 27.2), the app stopped at launch on an iPhone running iOS 27.2.1, before any app code ran. The crash was `EXC_BREAKPOINT` in `UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption`: iOS 27 requires apps linked against its SDK to adopt the scene-based life cycle. Our iOS 26.5 simulator doesn't enforce this, so simulator runs passed.

**Decision.** Use Expo SDK 57's own scene support, wired up by an in-house config plugin (`plugins/withSceneLifecycle.js`) because Expo's app template doesn't do it yet. The plugin:

- adds a single-window `UIApplicationSceneManifest` to Info.plist, whose scene delegate is Expo's `EXExpoAppSceneDelegate`;
- makes `AppDelegate` conform to `ExpoReactNativeFactoryProvider` and stops it creating its own window. The scene delegate makes the window from the connecting scene and starts React Native in it with the app delegate's factory. URLs, user activities and life-cycle events are forwarded to the app delegate, so linking (including the Live Activity's `counter://` link) works as before.

The plugin is idempotent and fails loudly if the template changes shape. No new dependency.

**Validation.** Release builds on the iOS 26.5 simulator pass Maestro 01, 13, 20 and 21. On the iPhone (iOS 27.2.1) the app launches and stays running. Because the simulator can't catch iOS 27-only launch checks, device builds made with a new Xcode must be launch-checked on the iPhone.

**Status:** Accepted.

---

## D-048 — An earlier period opens as its own Counter page

**Decision:** Tapping an earlier ring in the Counter's recent-periods strip, or a period in History, opens that period's page. The page shows the Counter's ring at that period's total, an Add button, and the period's entries below, which can still be corrected as in D-037. A pale yellow banner stays at the top: "A past day. Anything you add counts for <day>, not today." 

The first add on each visit asks "Add to <day>?" and explains that the day has passed. Later adds on the same visit record straight away, each with Undo. For a daily tap Counter, +1 records one entry. For a daily done/not-done Counter, the button marks the day done. Amount, timer and weekly or monthly Counters open the D-036 sheet, which already names the day and previews the change before saving.

The past still fills quietly: no MICRO, no CEREMONY. The current period's page shows its ring and entries without the banner or an Add, because the Counter screen owns the current period. The strip no longer opens the sheet directly, and History's "Add for an earlier day" is unchanged.

**Rationale:** A day you open should look like the Counter you know. A banner and a one-time confirmation make it hard to change the past by mistake, without slowing down a run of corrections.

**Status:** Accepted.

---

## D-049 — Opening animation: the dial springs into place

**Decision:** On a cold start the app icon's dial builds itself over a plain background. The nine marks spring out from the centre into their slots, clockwise from 12 o'clock, each with a small overshoot (55 ms apart, 460 ms each), until the dial is the app icon. The icon holds briefly, then fades into the app: about 1.4 s from the first mark. The intro was picked from six previewed directions (the "Counter intro animation" canvas, option C).

The intro fades only once the last mark has landed and the app underneath is ready, meaning the database is open or its error screen is showing. A slow start therefore shows the icon rather than a blank screen, and a fast start is never cut short. Touches are held until it fades, and VoiceOver skips it. With Reduce Motion on, the finished icon shows for 0.4 s, then fades.

The launch screen is now the plain background, because the build starts from nothing. The intro view hides the native launch screen on its first layout, colour for colour. Returning from the background does not replay it.

**Rationale:** The springs share the Add button's physical feel and spell out the brand mark without words. The animation stays short, and it never delays the app beyond its own length.

**Trade-off:** For the time iOS needs to start the app's code, which was about 2 s on the simulator's Release build, the screen is now plain where it used to show the static icon.

**Status:** Accepted.


---

## D-050 — UI update: the dial look (Direction A) with today's calendar page

**Decision:** The Dashboard, Counter screen and Today's tasks take Direction A ("Dial") from the "Counter UI update" canvas. The Dashboard also takes the calendar page from Direction C, a little smaller, at the top. The user chose this combination from four previewed directions.

- **Dashboard:** today's calendar page leads the header beside the weekday and "Counter". It fills as Counters move today and gets its check once all have; VoiceOver reads the date and the day's summary sentence from it. The summary card is gone. The first Counter is a full-width tile with a larger gauge and its words beside it ("2 of 20 reps", "18 more today"); the rest sit two to a row. Tiles are white on the ground. Today's tasks is one line with a mark per task and "2 of 3 done. Next: …". Recent activity puts the time first, then a dot in the Counter's progress colour, the title and the amount.
- **Counter:** the ring sits on the screen with no pale card behind it (the card's face keeps the ground colour so the ceremony flip still has a front). Under the number: "of 20 reps". In the ring's opening: "18 more to 20", written by a worklet from the same count as the number, so it keeps pace with taps without a render. History, Statistics and Reward share one white bar with icons. The ring, number, Add button, particles, sounds and ceremony are unchanged.
- **Today's tasks:** no header title. The date and a large "2 of 3 done" lead, with a tall mark per task beneath. Marks spring when a task changes and ripple once, left to right, when the last one is done (this replaces the "Everything on today's list is done" pill). The list and "Add a task" sit on white.

**Motion:** the Dashboard's gauges sweep up from empty once per launch, starting as the intro fades; not on every return. Tiles and the tasks line sink slightly under a finger and spring back. Reduce Motion draws the gauges full and the springs settle at once.

**Status:** Accepted.

## D-051 — Planning ahead, tasks that take several days, repeats that stop

**Decision:** A task has a start day and, optionally, a finish day. Three kinds cover what the user asked for:

- **A day ahead:** a one-day task can go on tomorrow or any day up to a year out. It can be changed, moved or removed until its day, and is logged only on that day.
- **Several days:** a task with a finish day runs from its first day through its last, as one row with one number for the whole run ("Read the novel, 300 pages, Dec 27 – Jan 2"). It is on every day's list in that run, showing "day 3 of 7" and its progress so far. A standalone run sums its own entries; a linked run sums its Counter's entries across the run (best attempt for in-one-go). It doesn't repeat and isn't copied by "repeat a list". Once under way its first day is fixed and its finish can move, but not before today.
- **Every day:** a repeating task can start on a later day and, optionally, stop on a last day.

**Data (schema v12, additive):** `day_tasks.end_date` (NULL for one day; must be after `local_date`) and `task_routines.end_date` (NULL for no end). Existing rows are one-day tasks and open-ended repeats. A day's list is every task with `local_date <= day <= COALESCE(end_date, local_date)`, measured as of the end of that day; earlier days of a run stay on the record.

**Repeats ahead:** repeating tasks are still placed only when their day arrives (D-046), never stored ahead. A later day shows them as previews, which can't be logged, edited or removed by themselves.

**UI:** the task editor has a When section: Day (a date picker), "Takes several days" with "Finish by", and under Repeat every day, "Stop on a day" with "Last day". Today's tasks lists **Upcoming** above Earlier days: tomorrow always, then each later day where a task starts, as blank calendar pages. A day ahead opens a page where tasks can be added, changed and removed. Removing a run asks once and takes it off every day of the run.

**Limits:** start up to 365 days ahead; a run lasts at most 366 days; a run counts toward the 20-task limit of every day it covers.

**Status:** Accepted.

## D-052 — CEREMONY: tear off the period's page

**Decision:** At a genuine target crossing, after the count-up and the burst, the ring gives way to a calendar page for the target's period. The page tears from its top edge and falls away, revealing a Done page whose check draws itself; the message arrives as it falls. The user chose this ("Tear off the day") from six previewed directions on the "Counter ceremony directions" canvas.

**Not every Counter is daily.** The page follows the period (`ceremonyLeaf` in domain/period/format.ts):

- **Daily:** the date ("DEC / 28 / Monday"); Done reads "Mon, Dec 28".
- **Weekly:** the week's days ("DEC / 22–28", or "DEC – JAN / 29–4" across a month); Done reads "Dec 22 – 28".
- **Monthly (creation-anchored):** the year on the band and the month ("Dec"), or its first day when it starts mid-month ("Dec 5 / to Jan 4").
- **Lifetime:** no dates, so the page is the goal ("GOAL / 1,000 / All time"); Done reads "Goal reached". A done-or-not Counter's lifetime goal reads "Once".

**Timing:** the timeline gains `page` (crossing + 140 ms) and `tear` (+ 640 ms; 950 ms long, with a light selection haptic as it rips). The message moves from crossing + 500 ms to the tear + 380 ms (about crossing + 1.16 s). Everything else in the protected sequence is unchanged: exactly one ceremony per crossing; count-up from 0; haptic, chime and burst on the crossing frame; the dwell before dismissing; rewards. Before a video reward the page fades and the ring returns, so the card flips from a whole gauge as before. Under Reduce Motion the Done page simply shows, with no tear.

**Status:** Accepted. Release simulator (iOS 26.5) recordings checked for daily, weekly and a video reward; device check on the iPhone (iOS 27) pending.

**Smoothness (2026-12-29):** the user found it laggy and bumpy on the phone. Fixes: the page tilted away from the viewer and so hid behind the Done page for the first part of the tear (it now lifts toward the viewer); the tear's motion is built from smooth curves (a peel that eases in and out, then a drop that gathers speed) instead of straight segments between key poses; the page and tear are timed on the UI thread from the ceremony's start instead of by JS timers; the page is mounted ahead of time instead of at the crossing; no layer clips its children while turning in 3D; the page settles with less overshoot.

## D-053 — User-chosen colour themes

*The set of themes and the Theme screen were replaced by D-062; the architecture below still holds.*

**Decision:** Settings → Appearance → Theme offers six light themes, applied live across the whole app (like choosing a theme colour in Chrome) and kept between launches. The user asked for harmonious sets with distinct feelings; the green→indigo palette stays as the default, so nobody's app changes unless they choose.

| Theme | Feeling | Ring runs |
|---|---|---|
| Evergreen (default) | Calm and grounded | green → teal → indigo (unchanged) |
| Ocean | Clear and fresh | teal → cobalt |
| Dusk | Dreamy and quiet | periwinkle → violet → orchid |
| Blossom | Gentle and kind | coral rose → magenta |
| Ember | Warm and energetic | amber → vermilion |
| Graphite | Focused and minimal | slate grey → blue |

**How the themes were made:** each non-default theme reuses Evergreen's OKLCH lightness and chroma bands (ring, text, button face, button base, ground, tints) with its own hue path, clamped to the sRGB gamut. That keeps visual weight equal across themes and lets one set of contrast rules hold for all of them; unit tests enforce those rules.

**What changes:** every surface, tint, accent, progress ramp, chart, calendar page, ceremony scrim and page, mini gauge and sheet backdrop. **What doesn't:** black body text, the destructive red, the note banner, the Add button's label colour, confetti, the app icon, launch screen and intro dial (they match the icon), and the Live Activity.

**Architecture:** themes are immutable objects (`src/shared/theme`). `useTheme()` reads a small store; `createStyles()` builds each component's StyleSheet once per theme. Choosing a theme swaps the object, so screens re-render in place (navigation state is kept) and worklets pick up the new ramps through their closures. The choice is stored in preferences (`appearance.theme.v1`) and applied before the first frame; an unknown value falls back to Evergreen. No data or schema change.

**Protected behaviour:** the Counter interaction only changes where its colours come from; timing, physics, sound, particles and the ceremony sequence are untouched.

**Status:** Accepted. Release simulator (iOS 26.5): every theme photographed on Dashboard, Counter, History, Statistics, Today's tasks, Settings and Create; ceremony checked in Dusk and Ember; Maestro 23 (new) plus 01, 02, 07, 08, 09, 11, 13, 17, 19 pass. iPhone check pending.


## D-054 — Swipe down to close

**Decision:** every slide-up sheet (Add progress, logging an earlier day, editing a History entry, a task's sheet) closes when pulled down, like an iOS sheet, as well as with its Cancel or Done button and a tap on the dimmed backdrop. Closing this way discards what was typed, exactly as Cancel does. The reward card on the Counter screen ("Make this moment yours") also goes away when swiped down, like its close button.

**Feel:** the sheet follows the finger and the backdrop lightens with it. Released past a quarter of its height, or flicked down, it slides away; otherwise it springs back. A drag must move 12 points down before it counts, so taps on fields and buttons are unaffected; a sideways drag stays with horizontal lists (the day chips). A drag inside the sheet's scrolling body first scrolls the content to its top and only then moves the sheet (`SheetScrollView`). VoiceOver's escape gesture also closes a sheet.

**Already swipeable, left as is:** the task editor and Repeat a list (native iOS sheets: swipe down), every pushed screen including the Counter screen (swipe from the left edge), and Create Counter (swipe right goes back a question).

**Not added:** the Undo bar and notices leave on their own after a few seconds, and an early swipe on Undo could hide it by mistake; the ceremony, reward sound and video already close with a tap anywhere and are protected behaviour; Create Counter stays a full-screen page without swipe-down so a stray drag can't lose its answers.

**Status:** Accepted. Release simulator (iOS 26.5): Maestro 24 (new) and a recording of a short pull (springs back) and a long pull from the middle of the sheet (closes). iPhone check pending.

## D-055 — Drag Dashboard tiles straight into order

**Decision:** on the Dashboard, touch and hold a Counter tile (0.3 s) to lift it, drag it to a new place and let go; the order is saved at once. Before, a hold opened Edit order, where the user had to lift and drag again in a list. Edit order stays (it is also VoiceOver's reordering path), and each tile now also offers Move earlier / Move later actions to VoiceOver.

**Feel:** the lifted tile follows the finger as a floating copy with a shadow and a light haptic, leaving a soft hole where it will land; the others glide to make room, with a tick as it passes each place. A tile dragged to the front grows into the large top tile and the previous one becomes a regular tile; when the top tile is lifted, its copy shrinks a little around the finger so it handles like the others. On release the copy settles onto its new place, at that place's width, and fades as the tile appears there.

**What stays the same:** a tap opens the Counter; a swipe that moves within the hold scrolls the Dashboard (the drag only starts if the finger stays put for 0.3 s); the tiles' look and the grid's spacing; the saved order (the same `sort_order` column, no schema change).

**How:** the tiles are one wrapping row (so any tile can glide to any place, including into and out of the top spot); one gesture on the grid, which never moves, finds the tile under the finger (a tile's own view is moved as the order changes, and moving a view ends its touch); slots are hit-tested against the frames measured when the tile was lifted; the release point counts, so a quick let-go lands where the finger is. The new order shows until the Dashboard reloads with it, and reverts if saving fails.

**Status:** Accepted. Release simulator (iOS 26.5): recordings of a tile dragged into the top spot through another place, and of the top tile dragged to the bottom; Maestro 25 (new: tap opens, drag to the front and back, order kept after restart, quick swipes and a still hold change nothing). iPhone check pending. Not done: scrolling the Dashboard automatically while dragging near its edge (with many Counters, Edit order is the way to move one far).

## D-056 — Statistics that fit what a Counter measures

**Decision:** besides the period figures every Counter has (current period, chart, averages, best period, target hits), Statistics now shows what single entries say, chosen by the kind of Counter:

- **In one go** ("Attempts", or "Sessions" for a timer): this period's attempts and what they add up to ("Today, attempts: 10, 102 push-ups in all"); all attempts and their sum; the average attempt; how many single attempts reached the target; how many times a later day beat the best so far ("Beat your best 4 times, latest Dec 28, up from 12"). Before, a one-go Counter only showed its best, so a day of ten tries looked like one.
- **Amounts** ("Entries") and **timers** ("Sessions"): the average entry or session, the largest entry or longest session, the amount per active day, and the busiest day (for daily Counters, whose best day is already shown, entries or sessions a day instead).
- **Taps**: the amount per active day and, unless daily, the busiest day. No entry section: every tap is one.
- **Check**: no entry section; done or not done has nothing to average.
- **Every kind** ("Your rhythm", or "When you do it" for check Counters), after 5 active days: the weekday and the part of the day (early morning, morning, afternoon, evening, night) with the most active days, or "Any day" / "It varies" when none stands out.

**Rules:** all of it is derived from raw entries (no new columns). Rhythm counts days, not entries, so 30 taps in one sitting count once. An entry's hour is its own local hour, from the offset stored with it, so travel doesn't move old entries. Streaks are still not shown.

**How:** one extra SQL query groups a Counter's entries by local day and hour (sum, largest, count, attempts at the target); `domain/statistics/insights.ts` turns it into the figures; `features/statistics/EntryInsights.tsx` chooses the sections.

**Status:** Accepted. Unit (insights, sections for each kind), integration (attempt sums, local hours across UTC midnight) and Maestro 26 (new). Release simulator screenshots of all five kinds.

## D-057 — Longer reward sounds, and choosing the part that plays

**Decision:** reward limits rise to 50 MB for videos (still 30 seconds) and to 10 minutes and 50 MB for sounds. A sound longer than 15 seconds opens a trim screen before it is saved: play the whole sound, or choose a 15 s, 30 s, 45 s or 1 min part of it (lengths as long as the sound or longer aren't offered). The part can be changed later from Reward ("Choose the part that plays"), including back to the whole sound.

**Trim screen:** like trimming music for a story. A fixed window sits over the sound's real waveform; sliding the waveform moves the part, the time ("1:24 – 1:54") follows, a thin bar above shows where the part sits in the whole sound, and the part loops with a playhead while you look. VoiceOver moves the part 5 seconds per swipe. Nothing is saved until Save; Cancel or going back leaves the previous reward untouched.

**Celebration:** the reward plays from the part's start and leaves at its end (or when the whole sound ends), fading out over 0.4 s instead of cutting mid-song. Tap to skip still works. Videos are unchanged.

**How:** the file is never cut. `counter_rewards` gains `clip_start_ms` and `clip_ms` (schema v13; both null plays the whole sound), so re-trimming needs no new pick and backups carry the choice. A clip that no longer fits its file is fitted, not dropped. A new local Expo module (`modules/audio-waveform`) decodes the sound on the device with AVFoundation (mono, 8 kHz) into loudness values; no network, no new dependency. If it can't read a file, the timeline is drawn evenly and trimming still works.

**Protected behaviour:** reward playback changed only in where a sound starts and ends and the fade on leaving; the ceremony sequence, its timing and video playback are untouched.

**Status:** Accepted. Unit (limits, clip lengths and fitting, trim screen), integration (clip save and change, v12 → v13 migration) and Maestro 27 (new: pick a 3-minute sound, trim, save, switch to the whole sound, cancel, reward plays the part at the target). Release simulator: the reward played a 15 s part from 0:14 and left on its own (recorded). iPhone check pending.

## D-058 — Attempts by day, and current figures that look current

**Decision (extends D-056):**

- **In-one-go Counters** get "Attempts by day": attempts per active day, the amount per active day, and the last 7 active days, newest first, each with its attempts, what they added up to, its best, and a bar comparing its sum with the other days. Days without attempts aren't listed: a day off is not a miss. The section appears once there is a day other than today. All-time attempts stay below it.
- **"Today, attempts"** now always means today. Weekly and monthly Counters show it beside "This week, attempts"; lifetime Counters get it too.
- **Current figures are live, on every kind of Counter:** the current period's total or best, and today's attempts, are coloured and count up when Statistics opens (0.7 s). The colour is the one the Dashboard uses toward a target, and the accent without one. Everything about the past stays in plain text, so colour means "still moving". With nothing recorded yet the number is plain. Reduce Motion shows the number at once; VoiceOver always reads the real one.

**How:** `insights.ts` gains `today` and `recentDays` from the hourly rows already loaded (no new query or column). `LiveStatTile` and `useCountUp` are new.

**Status:** Accepted. Unit, component and integration tests; Maestro 26; Release simulator with 8 active days.

## D-059 — Recent activity: one row on the Dashboard, every entry on its own screen

**Decision:** the Dashboard no longer lists recent entries. "Recent activity" is one row with the latest entry ("Push-ups, 15 push-ups, 1:02 AM"), and opens a screen with every entry of the active Counters, newest first, back to the first one. Entries sit under a heading per day and every row shows its time. Tapping a row opens its Counter; coming back keeps the place. Entries of completed and archived Counters stay out, as before.

**Tried and dropped:** the same endless list on the Dashboard itself. It made the main page long and needed Past Counters and Settings pinned to stay in reach.

**Memory:** entries load 30 at a time as the list is scrolled, only the rows near the screen are drawn, and the loaded pages are let go when the screen closes.

**How:** `getRecentActivity` pages by keyset on (logged_at, id); `getDashboard` reads only the newest entry (`latestActivity`). The list's query key sits under the Dashboard's, so whatever refreshes the tiles refreshes it. If more can't be loaded, the list says so and offers Try again.

**Status:** Accepted. Unit (the row, day headings, loading more, retry), integration (100 entries over 4 pages without gaps or repeats) and Maestro 28 (new). Release simulator with 1,474 entries over a year.

## D-060 — Dashboard header: one button

**Decision:** the header keeps today's calendar page, the weekday and "Counter", and one button: + on a soft accent circle, a little inside the cards' right edge. "Edit order" moves to the bottom bar, before Past Counters and Settings, and shows with two or more Counters. While the order is edited, Done takes the place of +, and the Dashboard goes to the top so the list and Done are in view.

**Why:** "Edit order" and a bare + lined up with neither line of the title, looked light beside the calendar page, and made "Counter" shrink to fit. Reordering is mostly done by dragging a tile (D-055), so it doesn't need a place at the top. The user chose this from three previewed layouts and asked for the + slightly further left.

**Status:** Accepted. Unit tests; Maestro 08 and 25; Release simulator with 3 and 10 Counters.

## D-061 — The Counters scroll on their own; the rest of the Dashboard stays put

**Decision:** the Dashboard has three parts. The header stays at the top. Plan your day (or Today's tasks), Recent activity and the bar with Edit order, Past Counters and Settings stay at the bottom. Only the Counters between them scroll, fading softly where they pass under the fixed parts. The user asked for it: with more Counters, everything below them was a long scroll away.

**Details:** Today's tasks gets the same card as its neighbours. In Edit order the bottom group steps aside so the list has the room, and Done stays in the header. The empty Dashboard (no Counters yet) is unchanged and scrolls as one page.

**Limits:** fewer tiles are on screen at once, and dragging a tile still doesn't scroll the Counters (D-055), so a far move is done in steps or in Edit order.

**Status:** Accepted. Unit tests; Maestro 03, 08, 13, 19, 21, 23, 25, 28; Release simulator with 10 Counters.

## D-062 — Themes that are a change you can watch

**Decision:** the themes and Settings → Theme were redesigned (replaces the set in D-053). The old six shared one pale ground and one weight, so they read as the same app tinted. Counter is about something going from empty to full, so each theme is now a real change, and the ring runs through it.

| Theme | Ring runs | Ground | Buttons and links |
|---|---|---|---|
| Original (default) | green to indigo, unchanged | cool white | deep green |
| Patina | copper to verdigris | pale verdigris | copper brown |
| Blueprint | pale green to deep blue | pale blue | Prussian blue |
| Fig | green to purple | pale leaf green | aubergine |
| Dawn | indigo to coral | pale apricot | night indigo |
| Tea | gold to amber brown | pale yellow | tea-leaf green |
| Ink | grey to black | grey | black |

**Rules:** a theme may deepen or brighten as it fills, but not go back and forth. On the coloured grounds, progress text clears 4.5:1, rings 3:1 and placeholders 3:1 (Original keeps its own softer values). Unit tests enforce this.

**Theme screen:** the Counter's own ring, number and Add button sit at the top as a sample. Choosing a theme recolours the app and runs the dial from empty to full once; choosing it again replays it; Reduce Motion shows it full. Each choice is the dial unrolled into a straight gauge on its own ground.

**Stored choices:** `evergreen` keeps its id and is shown as "Original". Retired themes move to the closest new one when read: ocean → blueprint, dusk → fig, blossom → dawn, ember → tea, graphite → ink. No data or schema change.

**Protected behaviour:** the Counter's interaction and ceremony code is untouched; only the colours it reads change.

**Status:** Accepted. Checked on the Release simulator (iOS 26.5); iPhone check pending.
