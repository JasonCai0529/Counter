# 10 — Release Criteria

## Purpose

This document defines the final gates for calling Counter V1 shippable. A feature-complete build is not automatically a release candidate.

The release question is:

> **Can a real user trust Counter with something they care about for months or years?**

## Release categories

A release candidate must pass six gates:

1. Product completeness.
2. Data integrity and migration.
3. Interaction quality and performance.
4. Reliability and accessibility.
5. Privacy and platform compliance.
6. Distribution/beta readiness.

A failure in a release-blocking item means do not ship.

## 1. Product completeness gate

The shipped application MUST support:

### Onboarding

- lightweight first-launch onboarding;
- no account;
- first Counter creation.

### Dashboard

- meaningful overall summary;
- active Counter cards;
- recent activity;
- manual ordering;
- create/open Counter;
- secondary access to Past Counters and Settings.

### Counter

- Tap and Amount modes;
- required title;
- optional target;
- optional unit;
- Daily, Weekly, Monthly, Lifetime;
- MICRO;
- CEREMONY on target crossing;
- immediate Tap Undo;
- historical correction;
- Amount note;
- retrospective Amount logging;
- current-period context;
- recent mini-rings where applicable;
- visible History and Statistics access.

### Rewards

- optional audio/video reward per Counter;
- safe add/replace/remove;
- built-in CEREMONY works without reward;
- broken reward never blocks Counter.

### History / statistics

- repeating period history and period detail;
- Lifetime chronological history;
- lifetime total;
- entry count;
- active days;
- tracking duration;
- historical comparison;
- meaningful chart(s);
- target performance where meaningful.

### Lifecycle

- Active;
- Completed;
- Archived;
- Reopen/Restore;
- Delete with confirmation.

### Reminders

- per-Counter opt-in;
- configurable time, default 8 PM;
- no-progress condition;
- max five/day;
- no reminders for inactive Counters.

### Data safety

- create backup;
- restore backup;
- Delete All Data;
- privacy-policy access.

## 2. Data integrity gate

Automatic release blockers:

- a successful Add can be lost;
- a progress entry can be duplicated without user action;
- visible settled total can disagree with persisted truth;
- deleting one Counter/entry can affect another;
- period rollover deletes history;
- archive/complete deletes history;
- migration loses valid historical entries;
- backup/restore can silently replace data with invalid/partial state.

Required evidence:

- unit/domain suite passes;
- database integration suite passes;
- rapid-write stress passes;
- target-crossing race passes;
- V3→V4 migration fixtures pass;
- restore validation/rollback tests pass;
- cold restart after normal progress shows correct data.

## 3. Migration gate

Before release candidate:

- test fresh V4 install;
- test every maintained V3 migration fixture;
- verify legacy blank-title repair;
- verify legacy totals/history unchanged;
- verify orphan legacy rows do not contaminate Counters;
- verify global reward migration failure cannot destroy progress;
- verify repeated initialization is idempotent;
- verify migration version does not advance on failure.

The app must never silently show a new empty database after a failed upgrade while user data still exists.

## 4. Interaction-quality gate

The tuned Counter interaction must remain recognizably as good as the prototype baseline.

Physical iPhone Release-build checks:

### Tap

- immediate response;
- button physics intact;
- number responds immediately;
- ring remains smooth;
- particles restart, do not queue;
- sound/haptic are synchronized;
- rapid taps register correctly.

### CEREMONY

- one ceremony per genuine crossing;
- target moment synchronized;
- no stale timers/reactivation after dismissal;
- Reduce Motion path works;
- subsequent above-target progress returns to MICRO.

### Media

- audio/video reward loads and dismisses;
- skip works;
- background/foreground does not leave broken state;
- external music/silent-mode behavior remains acceptable;
- missing/corrupt media degrades safely.

## 5. Performance gate

Release build on supported older and representative modern iPhones.

Block release for:

- sustained visible hitching during ordinary Add;
- long JS stalls caused by progress mutation;
- UI waiting on SQLite before MICRO;
- runaway memory after repeated ceremony/reward playback;
- Dashboard N+1 query behavior that becomes visibly slow at realistic scale;
- History loading all lifetime entries into memory;
- Statistics recalculating huge histories on every tap.

Required stress scenarios:

- 15–30 rapid physical taps;
- 100 queued mutation test;
- 25–50 Counter synthetic Dashboard;
- 5–10 year synthetic history;
- repeated ceremony/media cycles.

## 6. Reliability gate

Must handle intentionally:

- loading vs zero vs empty;
- SQLite write failure;
- migration failure;
- reward-copy failure;
- missing reward file;
- notification permission denial;
- malformed backup;
- unsupported future backup version;
- invalid/missing Counter route;
- background/foreground during pending writes/media.

No meaningful production path should rely only on `console.warn` and continue as though success occurred.

## 7. Notification gate

Required matrix:

- authorized;
- denied;
- permission later changed in Settings;
- no progress today;
- progress before reminder;
- progress after scheduling cancels today's reminder;
- multiple same-time Counters aggregate correctly;
- max five/day enforced;
- Completed/Archived never remind;
- timezone change;
- DST transition;
- tap routing when app terminated/background/foreground.

Reminder wording must be neutral and non-punitive.

## 8. Backup/restore gate

Before App Store submission:

### Create backup

- consistent SQLite snapshot;
- manifest correct;
- reward files included;
- partial backup not produced after failure;
- exported file can be selected later.

### Restore

- archive path traversal rejected;
- malformed manifest rejected;
- unsupported format rejected;
- corrupt DB rejected;
- integrity/foreign-key checks run;
- safety backup created;
- failed restore does not destroy current data;
- successful restore reproduces Counters/history/rewards/reminders;
- notifications are freshly reconciled afterward.

### Large backup

Test with multiple reward clips and substantial history without loading the entire archive into JS memory.

## 9. Accessibility gate

Manual testing required with:

- VoiceOver;
- Reduce Motion;
- large Dynamic Type;
- sound unavailable/off;
- normal and increased contrast conditions where relevant.

Core flows must remain usable:

```text
Dashboard → Counter → understand progress → Add → Undo → History → Statistics
```

Block release for inaccessible primary controls, clipped essential text, color-only critical state, or target achievement that becomes incomprehensible with reduced motion/sound.

## 10. Visual/design gate

Verify consistency with Design System:

- semantic colors/tokens;
- black/neutral primary copy;
- progress carries color;
- cards/spacing/radii coherent;
- Dashboard is grouped, not an unstructured list;
- Counter remains visually dominant and uncluttered;
- Statistics are informative, not decorative;
- destructive actions are clearly separated;
- no prototype/debug controls in production.

Minor visual polish defects may be non-blocking only if they do not impair clarity/accessibility/interaction.

## 11. Privacy gate

Before submission:

- production runtime network traffic audited;
- no unexpected analytics/tracking/backend/EAS Update traffic;
- no push token registration;
- only necessary permissions/entitlements exist;
- notification permission requested contextually;
- media permission requested only if technically required at selection time;
- privacy manifest/required-reason APIs reviewed;
- all native third-party SDK privacy behavior reviewed;
- aggregate archived privacy report inspected;
- App Store Connect privacy answers match shipped binary;
- public privacy policy matches real behavior;
- privacy policy accessible inside app.

If actual final behavior differs from "Data Not Collected," disclosures must be updated rather than forcing the implementation to fit an old label.

## 12. Platform gate

Production configuration:

- iPhone target;
- iOS 16.4+ baseline for selected Expo SDK;
- `supportsTablet=false`;
- portrait;
- intentional light appearance;
- no unnecessary background modes;
- no HealthKit/location/contacts/camera/microphone/tracking capabilities unless a shipped feature actually requires them.

Test safe areas on notched/Dynamic Island/home-indicator devices and smaller supported screens.

## 13. Automated validation gate

Release candidate must pass at minimum:

```text
npm run typecheck
npm run lint
npm run format:check
npm test
npm run test:integration
critical E2E suite
```

Schema/data changes additionally require migration tests. Counter interaction changes require rapid-tap/controller regression. Platform sensory changes require physical device testing.

## 14. TestFlight gate

Before public App Store release:

- internal TestFlight distribution successful;
- fresh install tested;
- upgrade/migration tested;
- representative external beta used where possible;
- no unresolved P0/P1 bugs;
- P2 issues reviewed explicitly rather than ignored.

Beta feedback priorities:

1. lost/incorrect progress;
2. crashes/unresponsive Add;
3. confusing periods/history;
4. reminder annoyance;
5. reward/media failure;
6. accessibility blockers;
7. onboarding/statistics comprehension;
8. cosmetic preference.

## 15. Production smoke test

Install the exact distributed candidate and perform:

```text
launch
create Counter
record progress
restart
verify persisted progress
reach target
verify CEREMONY
open History
open Statistics
create backup
```

If this fails, CI status is irrelevant: do not release.

## 16. Severity policy

### P0 — Never ship

Data loss/corruption, destructive migration, wrong-user/wrong-Counter deletion, unrecoverable restore damage.

### P1 — Never ship

Incorrect total/crossing, ordinary Add crash, startup failure, core history inaccessible, core interaction seriously broken.

### P2 — Usually block until reviewed

Major reminder/UX/accessibility/reward malfunction that materially harms normal use.

### P3

Minor visual/transitional issue with no correctness/accessibility impact.

### P4

Future enhancement/idea.

## 17. Final sign-off checklist

Product owner / engineer should explicitly confirm:

- [ ] V1 scope is complete.
- [ ] No known P0/P1 issues.
- [ ] Data/migration suite passes.
- [ ] Rapid-tap and ceremony parity passes on physical iPhone.
- [ ] Backup/restore passes.
- [ ] Notifications pass required matrix.
- [ ] VoiceOver / Reduce Motion / Dynamic Type smoke tests pass.
- [ ] Privacy/network/manifest audit complete.
- [ ] TestFlight candidate tested.
- [ ] App Store metadata/privacy/support links ready.
- [ ] Exact production build smoke-tested.

## Definition of shippable

Counter V1 is shippable when a real user can trust it to accurately record something meaningful today, preserve that history over time, survive ordinary mistakes and upgrades, respect their privacy, and still deliver the tactile progress experience that motivated the product in the first place.
