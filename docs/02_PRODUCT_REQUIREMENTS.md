# 02 — Product Requirements

## Requirement language

- **MUST** — required for V1.
- **SHOULD** — strongly preferred unless evidence justifies another implementation.
- **MAY** — optional.

## Primary invariant

Recording progress MUST feel immediate. Persistent storage MUST eventually agree with visible state. Secondary work must not block the critical Add path.

## Counter creation

### Title

- MUST be required.
- MUST be trimmed.
- MUST reject empty/whitespace-only values.
- Production creation MUST NOT generate unnamed Counters.

### Mode

User MUST choose `Tap` or `Amount`.

### Target

- Optional.
- When present: positive finite numeric value.
- Empty means no target.

### Unit

Optional user-defined text.

### Period

User MUST choose `Daily`, `Weekly`, `Monthly`, or `Lifetime`.

### Reward/reminder

Not required during creation. Configure after creation.

## Mode semantics

### Tap

Every normal Add operation records `value = 1`.

### Amount

Requires a positive finite amount. The entry may also contain an optional note.

### Negative values

MUST NOT be supported. Corrections delete entries.

### Mode changes

A Counter with no entries MAY change mode. Once history exists, mode SHOULD be immutable in V1.

## Amount notes

- Optional.
- Plain text.
- 160-character V1 limit.
- Empty note normalizes to no note.
- Intended as lightweight context, not journaling.

## Retrospective amount logging

Amount entry defaults to now. Under a secondary "More Options" path, users MAY choose a historical date/time. Future-dated progress SHOULD be rejected beyond minor clock tolerance.

## Progress recording

- Successful Add MUST begin visible response immediately.
- MICRO triggers on ordinary valid progress.
- Rapid Tap input MUST remain supported.
- The UI MUST NOT wait for SQLite before beginning MICRO.
- If persistence fails, the application MUST reconcile to truthful state and provide meaningful user-facing error feedback when visible progress is affected.

## Undo and correction

### Immediate Tap Undo

- MUST delete the real entry.
- MUST update current total, target state, Dashboard, history, and statistics.
- MUST NOT block continued tapping.

### Historical Tap correction

User MUST be able to locate and delete an incorrect historical tap entry.

### Amount correction

Amount entries MUST be individually deletable. Associated note is deleted with the entry.

### Recrossing after correction

If deletion moves progress below target, a later genuine crossing MAY trigger CEREMONY again.

## Target behavior

CEREMONY occurs when:

```text
before < target && after >= target
```

- Above-target adds use MICRO.
- Targetless Counters never automatically trigger CEREMONY.
- Editing target does not itself trigger CEREMONY.
- Raising target above current progress makes a future genuine crossing eligible again.

## CEREMONY

- Built-in CEREMONY MUST work even with no custom reward.
- Existing tuned prototype behavior is a protected baseline.
- Extended celebration/reward MUST be dismissible.
- Reduce Motion MUST preserve target-reached meaning.
- Targetless Counter: no CEREMONY in V1.

## Reward media

- Belongs to one Counter.
- Optional.
- Supported types: audio or video.
- User can add, preview, replace, remove.
- Counter must remain usable if reward file is missing/corrupt.
- Selected media should be copied into app-owned durable storage.

## Periods

### Daily

Local calendar midnight → next local midnight. DST-safe.

### Weekly

Seven-calendar-day repeating blocks anchored to Counter creation date.

### Monthly

Creation-anchored monthly periods with safe short-month clamping.

### Lifetime

No repeating reset. All entries contribute.

### Rollover

Rollover changes the current window; it MUST NOT delete progress.

## Period changes

When historical entries exist:

- explicit confirmation required;
- warning must explain historical grouping/statistics may change;
- raw entries remain unchanged;
- V1 does not version historical Counter configuration;
- history/statistics may be recomputed under current period setting.

## History

- Every progress event MUST remain individually representable.
- Repeating Counters: history begins at period level and drills into entries.
- Zero-progress contiguous periods may be displayed neutrally.
- Amount entries show amount, time, unit, optional note.
- Tap entries may show lightweight `+1` rows when drilling into detailed history.
- Lifetime Counter history is chronological rather than fake repeating periods.

## Statistics

V1 SHOULD support where meaningful:

- current-period progress;
- lifetime total;
- entry count;
- distinct active days;
- tracking duration;
- historical periods;
- average across completed comparable periods;
- best period;
- target-hit count;
- target-hit rate excluding incomplete current misses.

No streak metric should become the central motivational statistic.

## Charts

- Existing main ring and mini-rings stay.
- Additional charts only when they answer a real question.
- Bar chart is the default historical-period visualization.
- Decorative analytics are discouraged.

## Lifecycle

### Active

Visible on Dashboard, accepts progress, may remind.

### Completed

Manual state. Preserves history, stops reminders, moves to Past Counters, can reopen. No new giant completion ceremony required for V1.

### Archived

Preserves history, stops reminders, moves to Past Counters, can restore.

### Deleted

Permanent relational data removal + best-effort reward-file cleanup. Strong confirmation required.

## Dashboard

- MUST be primary root.
- MUST be a designed dashboard, not merely a long list.
- Summary metrics must be semantically compatible across Counters.
- Counter cards show title, current progress, target if any, unit, period context, compact visualization.
- Active Counters can be manually reordered.
- Recent Activity is one row with the latest entry; it opens a screen with every entry of active Counters, loaded as the user scrolls (D-059).

## Onboarding

- First launch shows lightweight onboarding.
- Approximately three screens.
- No account.
- No questionnaire.
- No notification prompt during onboarding.
- Ends at Create First Counter.

## Reminders

- Per Counter, default Off.
- Permission requested only after user explicitly enables reminders.
- Default time: 8 PM local, user-adjustable.
- Eligible only if Counter is Active, reminder enabled, and no progress was recorded for that Counter that local calendar day.
- At most once per Counter/day.
- Hard max five reminder notifications/day app-wide.
- Avoid simultaneous bursts; aggregate where appropriate.
- Completed/Archived Counters never remind.
- Copy must be neutral and supportive, never streak-threatening.

## Editing configuration

Editable where safe:

- title;
- target;
- unit;
- period;
- reminder;
- reward.

Mode is locked after history exists.

Unit changes do not numerically convert existing entries; warn if history exists.

## Data truthfulness

- Raw entries are preserved until explicit deletion.
- Derived statistics are not an independent source of truth.
- Entry timestamps must support correct history/period assignment.
- Deleting old entries must invalidate/recalculate affected derived views.

## Empty/loading/error states

Production MUST distinguish:

- loading;
- empty;
- zero progress;
- error.

Meaningful failures must not be silently swallowed.

## Accessibility

V1 MUST support:

- meaningful VoiceOver labels;
- appropriate touch targets;
- non-color-only state communication;
- Reduce Motion;
- readable contrast;
- critical meaning without sound.

## Persistence

Progress must survive ordinary app close, backgrounding, device restart, and future launches. Animation state is never persistent truth.

## Debug UI

Prototype controls such as Force Ceremony and Reset Period MUST NOT appear in App Store production UI.

## Representative acceptance scenarios

1. Tap Counter target 10; 15 rapid taps → 15 persisted entries, exactly one CEREMONY, final total 15.
2. Undo last tap → actual entry deleted, total/history/stats updated.
3. Amount + note → correct history row, later deletable.
4. Daily rollover → new current total without deleting yesterday.
5. Lifetime Counter → no reset.
6. Period change → warning, raw history preserved.
7. Targetless Counter → MICRO forever, no automatic CEREMONY.
8. Reminder at 8 PM → no alert if progress already exists today.
9. Archive → history preserved, reminder stopped, restore works.
10. Broken reward media → Counter and built-in CEREMONY still work.
