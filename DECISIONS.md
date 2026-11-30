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

**Status:** Accepted (schema v6).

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
