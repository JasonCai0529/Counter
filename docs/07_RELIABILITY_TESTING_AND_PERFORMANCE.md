# 07 — Reliability, Testing, and Performance

## Quality promise

Every successful Add is effectively a statement from Counter:

> **This counted. I will remember it.**

The release-quality standard is that this statement must be true.

## Reliability priority

1. historical data integrity;
2. correct totals;
3. correct target crossing;
4. successful recording;
5. interaction responsiveness;
6. recoverability;
7. statistics accuracy;
8. reward/media experience;
9. secondary polish.

## Critical invariants

- Every confirmed progress event has a persisted ProgressEntry.
- Settled visible totals equal the sum of relevant persisted entries.
- Rapid input never silently loses successful entries.
- Exactly one CEREMONY occurs for one crossing.
- Rollover never deletes history.
- Undo changes historical truth.
- Configuration edits do not rewrite raw progress.
- Archive/Complete preserve history.
- Reward failure cannot break progress recording.
- Statistics are reproducible from raw entries + current configuration.

## Verification layers

```text
Unit/domain tests
→ SQLite/data integration tests
→ UI/router/E2E tests
→ physical iPhone Release-build QA
```

No layer replaces another.

## Domain tests

Heavy coverage for:

- daily calendar boundaries;
- DST spring/fall transitions;
- weekly anchoring;
- monthly anchors 1/28/29/30/31;
- leap-year February;
- year boundaries;
- Lifetime semantics;
- target crossing;
- target changes;
- validation;
- reminder eligibility;
- statistic semantics.

Target examples:

```text
18→19 target20 = no ceremony
19→20 target20 = ceremony
19→24 target20 = ceremony
20→21 target20 = no ceremony
```

Test correction: reach target → delete entry → below target → cross again → ceremony again.

## Database integration tests

Use a real temporary SQLite database. Verify SQL, constraints, transactions, foreign-key cascades, aggregation, and migration behavior.

### Rapid write stress

Issue many concurrent mutation calls (e.g. 100 taps). After settle: entry count and total must equal accepted writes.

### Crossing race

Current=18, target=20, two rapid +1 requests. Serialization must produce 18→19 and 19→20, with exactly one `ceremony=true` result.

### Deletion

Deleting one entry updates current/lifetime totals, active days, historical period totals, target state, and statistics.

### Lifecycle/order

Archive/Complete/Restore/Reopen preserve history and update Dashboard/reminder eligibility. Reordering persists across restart.

## Time tests

Store/test `logged_at`, `local_date`, offset.

Test:

- entries around midnight;
- user travels between time zones;
- retrospective entry affects historical date, not today;
- historical local-day grouping remains stable after travel.

## Migration tests

Maintain V3 fixtures:

- empty;
- Tap;
- Amount;
- targetless;
- blank title;
- many periods;
- global reward;
- orphan NULL task ID.

For each: run migration and verify IDs, totals, entries, titles, anchors, rewards, and version. Simulate failure before version advancement and verify no false success. Re-running initialization must not duplicate data.

## Read model/query tests

Test Dashboard, Counter, History, Statistics, Past Counters. Verify semantics, not only row counts. History pagination must have no gaps/duplicates, including equal timestamps.

## Component tests

Use React Native Testing Library for:

- onboarding;
- creation wizard;
- amount sheet;
- settings warnings;
- history rows;
- Dashboard empty/data states;
- archive/complete/delete confirmation;
- reminder settings;
- accessibility labels/roles where practical.

Avoid relying on giant snapshots as primary coverage.

## Router tests

Cover Dashboard → Counter, Counter → History/Statistics, Past Counters, and missing/deleted Counter IDs. Missing route data must fail safely, not crash.

## E2E

Critical Maestro journeys:

1. first launch → onboarding → create Tap Counter → add → restart → persists;
2. create Amount Counter → amount + note → History → delete → total updates;
3. Lifetime Counter → date change → does not reset;
4. Archive → Past → Restore;
5. Complete → Reopen;
6. target crossing state;
7. period change warning → confirm → history preserved.

## Physical iPhone QA

Mandatory for:

- haptics;
- sound/silent mode;
- rapid tapping;
- Reanimated smoothness;
- video/audio reward;
- background/foreground;
- touch ergonomics.

Performance decisions must be made on Release builds, not only development mode.

Test at least an older supported iPhone, a representative modern iPhone, and a high-refresh device if available.

## Rapid-tap manual standard

Create target 10, rapidly tap 15–30 times. Verify:

- intended taps register;
- Add stays responsive;
- number responds immediately;
- ring chases smoothly;
- particles restart rather than queue;
- audio remains reasonable;
- one CEREMONY at crossing;
- later taps return to MICRO;
- persisted total equals actual accepted input.

## Performance guidance

60 Hz frame budget is ~16.7 ms. Sustained visible hitching or repeated ~32 ms+ frames during ordinary Add interaction is a release problem.

Do not hard-code animation to 60 Hz; frame integrators use elapsed time and clamp large deltas after background/foreground.

The Add path must avoid synchronous SQLite, file I/O, statistics queries, broad cache updates, player construction, and component mount/unmount churn.

## Optimistic reconciliation regression

When Tap A and Tap B are both pending and A's DB response returns first, the optimistic number must not visibly step backward. Only reconcile the optimistic mirror when it is safe relative to pending writes.

## App lifecycle

Test tap→immediate background, force termination around a write, cold/warm launch, launch after migration, launch with missing reward. Transaction atomicity must produce complete row or no row—never partial state.

## Database failure/corruption

Migration/init failure must not show a fake empty Dashboard. Do not automatically delete a damaged database and silently start over. Preserve data for diagnosis/recovery when possible.

## Media matrix

Test:

- valid audio/video;
- missing/zero-byte/corrupt file;
- replacement copy failure;
- immediate skip;
- natural end;
- background during playback;
- external music;
- silent/ringer.

Reward failure never blocks Counter.

## Notification matrix

Test:

- permission accepted/denied/changed later;
- no progress vs progress before reminder;
- archived/completed;
- max five/day;
- same-time aggregation;
- cancellation after progress;
- timezone change;
- DST;
- tapping notification when app terminated/background/foreground.

## Scale

Populate 1/5/10/25/50 Counters and 1/5/10 years of synthetic history. Profile Dashboard query count, list performance, history pagination, and Statistics aggregation.

## Accessibility QA

Manual VoiceOver flow must support Dashboard → Counter → understand progress → Add → Undo → History → Statistics.

Test Reduce Motion, large Dynamic Type, no sound, and non-color interpretation.

## Offline

Core app should work in airplane mode: create, record, history, stats, rewards, lifecycle, local reminders.

## Standard commands

Provide:

```text
npm run typecheck
npm run lint
npm run format:check
npm test
npm run test:integration
```

Optionally `npm run verify` for the standard non-E2E suite.

## Claude completion requirement

Every implementation report must include:

- what changed;
- why;
- files/modules affected;
- tests added/updated;
- commands run;
- results;
- manual validation;
- known limitations/follow-up.

"Done, should work" is not evidence.

## Hard-won prototype regression rules

Protect against regression of:

- mounting animation nodes per tap;
- queued particle effects;
- illegal plain-JS calls from worklets;
- SVG ID collisions;
- huge frame delta after foregrounding;
- native video within transformed surfaces;
- audio mode not restored after video;
- UI sounds interfering with video;
- video `play()` before readiness;
- optimistic total moving backward with pending writes;
- Counter anchor changing on edit.

## Release blockers

Automatic blockers include:

- lost/duplicated progress;
- wrong totals;
- corrupt migration;
- repeated ceremony from one crossing;
- crash during ordinary Add;
- inaccessible history;
- deletion affecting wrong Counter;
- reward failure blocking Counter;
- reminders exceeding hard limits;
- app fails after upgrade;
- supported accessibility mode makes core flow unusable.
