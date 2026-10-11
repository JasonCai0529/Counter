# 09 — Implementation Roadmap

## Objective

Turn the existing Counter prototype into a trustworthy App Store V1 while preserving the interaction core that has already been tuned.

The roadmap is **risk-first**, not screen-first.

## Protected interaction core

Treat these as product assets during structural work:

- Add button physics;
- large ring;
- animated number;
- MICRO;
- particles;
- sounds/haptics;
- CEREMONY;
- reward transition/playback;
- rapid-tap behavior.

Product shell may change substantially: navigation, Dashboard, creation, Settings, History, Statistics, onboarding, Past Counters, backup, errors.

## Golden rule

Do not combine major structural refactoring with behavioral redesign unless unavoidable.

## Phase 0 — Baseline preservation

1. Track/commit the entire prototype.
2. Create a `prototype-baseline` checkpoint/tag.
3. Record physical iPhone Release-build videos of MICRO, rapid tapping, CEREMONY, audio/video rewards, background/foreground.
4. Document important tuning constants/device/iOS version.
5. Fix only small known baseline bugs that would confuse later comparisons (e.g. null target display).
6. Document repeatable smoke scenarios.

**Exit:** repository is reproducible, committed, and current behavior can be compared later.

## Phase 1 — Engineering foundation

1. Add ESLint + Expo config + Prettier.
2. Add Jest/jest-expo/RNTL; start with period tests.
3. Add logger/application error structure.
4. Create semantic theme tokens without redesigning output.
5. Introduce Expo Router and migrate existing routes first.
6. Remove custom root navigation/swipe logic after native navigation works.
7. Add TanStack Query for ordinary reads.

**Do not refactor Counter animation yet.**

**Exit:** typecheck/lint/format/tests pass; Counter/reward feel remains baseline-equivalent.

## Phase 2 — Production domain and database

1. Add domain types (`CounterMode`, `CounterPeriod`, `CounterStatus`, etc.).
2. Extend period engine with Lifetime; make Daily calendar-based; preserve anchored Week/Month.
3. Create database initialization/migration/write-queue modules.
4. Implement V3→V4 schema migration.
5. Build migration fixtures/tests before continuing.
6. Split `db.ts` into repositories and read queries.
7. Narrow serialization to ordered mutations.
8. Use exclusive transaction logic for target-crossing-critical writes.
9. Build Dashboard/Counter/History/Statistics read models.

**Exit:** existing prototype data migrates; totals/IDs/history remain correct; race test shows exactly one crossing.

## Phase 3 — Counter architecture refactor

1. Extract `CounterScreen` composition.
2. Extract `useCounterInteractionController`.
3. Preserve Reanimated components and shared values.
4. Extract MICRO orchestration.
5. Convert CEREMONY sequencing to explicit typed state model.
6. Isolate haptic service.
7. Isolate audio service, preserving voice pools and AV behavior.
8. Isolate reward media playback, preserving native-video workaround.
9. Add controller/reconciliation/double-ceremony tests.

**Exit:** physical Release build interaction parity with prototype. Do not proceed with regressions.

## Phase 4 — Full Counter product capabilities

1. Production five-step creation wizard.
2. Counter Settings.
3. Immediate Tap Undo using entry ID.
4. Historical Tap deletion.
5. Amount entry + optional note.
6. Retrospective Amount date/time.
7. Amount history/deletion.
8. Lifetime Counter throughout UI/data.
9. Per-Counter reward UI/data.
10. Safe reward replacement.
11. Archive/Complete/Restore/Reopen.
12. Manual Dashboard ordering.

**Exit:** full Counter object can be created, configured, used, corrected, rewarded, and lifecycle-managed.

## Phase 5 — Dashboard, History, Statistics

1. Optimized Dashboard read model.
2. Grouped Dashboard layout.
3. Semantic cross-Counter summary.
4. Counter cards.
5. Recent Activity.
6. Repeating History → Period Detail → Entries.
7. Lifetime chronological history.
8. Stable pagination.
9. Statistics read model.
10. Statistics screen.
11. SVG historical bar chart + optional target reference.
12. Meaningful statistics empty states.

**Exit:** Counter provides immediate interaction; Dashboard provides orientation; History provides truth; Statistics provides perspective.

## Phase 6 — Past Counters, onboarding, reminders

1. Past Counters with Completed/Archived filters.
2. Three-screen onboarding.
3. Persist onboarding completion.
4. Reminder Settings.
5. Contextual notification permission flow.
6. Rolling 7-day local scheduling horizon.
7. Reconciliation on startup/foreground/progress/settings/lifecycle/delete.
8. Same-time aggregation.
9. Notification routing.

**Exit:** reminders obey opt-in, no-progress condition, max five/day, no guilt language; inactive Counters never remind.

## Phase 7 — Backup, restore, privacy

1. Data & Backup Settings.
2. Versioned backup manifest.
3. Safe SQLite snapshot.
4. Archive reward media.
5. Export `.counterbackup` through system share/files UI.
6. Restore validation/security.
7. Safety snapshot + atomic-ish replacement/rollback.
8. Post-restore notification reconciliation.
9. Delete All Data.
10. Privacy settings + policy link.
11. Confirm no runtime analytics/tracking/backend/EAS Update.
12. Permission/privacy-manifest audit.

**Exit:** months/years of local data can be backed up and restored without an account.

## Phase 8 — Reliability, accessibility, performance

1. Finish meaningful error states.
2. Finish loading/empty states.
3. VoiceOver audit.
4. Reduce Motion audit.
5. Dynamic Type audit.
6. Contrast/non-color audit.
7. 1/5/10-year synthetic history profile.
8. 1/5/10/25/50 Counter Dashboard profile.
9. 100-write automated stress + 15–30 physical rapid taps.
10. Media regression matrix.
11. Notification regression matrix.
12. Re-run migration suite.
13. Network/privacy audit.

**Exit:** typecheck/lint/format/unit/DB/migration/integration/E2E/device/accessibility/performance/privacy gates are passed or explicitly documented as non-blocking.

## Phase 9 — App Store productionization

1. Final app name/bundle/icon/launch/version/build.
2. iOS 16.4+, iPhone-only, portrait, light appearance, required plugins/permissions.
3. Remove prototype debug UI.
4. Configure EAS development/preview/e2e/production profiles.
5. Internal TestFlight.
6. Small external beta.
7. Fix bugs by severity: P0 data loss → P1 correctness/crash/Add → P2 major UX/accessibility/reminder → P3 visual → P4 future.
8. Publish privacy policy and complete App Store privacy/manifest review.
9. Prepare metadata/screenshots/support URL.
10. Build exact release candidate and run full matrix.
11. Distributed production smoke test.
12. Submit.

## Standard agent task format

Every Claude task should contain:

```text
GOAL
WHY
RELEVANT SPECIFICATIONS
CURRENT BEHAVIOR
FILES/SYSTEMS IN SCOPE
REQUIREMENTS
CONSTRAINTS
WHAT NOT TO CHANGE
ACCEPTANCE CRITERIA
VALIDATION COMMANDS
MANUAL TESTING
EXPECTED FINAL REPORT
```

Tasks should be one coherent, independently verifiable change. Avoid "make the app production ready."

## Agent workflow

Before modifying:

1. read relevant numbered specifications;
2. read `DECISIONS.md`;
3. inspect current code/tests/git diff;
4. identify protected behavior;
5. state a concise plan.

After modifying:

1. run required validation;
2. perform required manual/device checks;
3. summarize changes/files/tests/results/limitations;
4. recommend the next roadmap task.

## Dependency policy

A dependency is allowed when it materially improves correctness, maintainability, platform integration, performance, or testability. Before adding one, verify Expo/RN/iOS compatibility, active maintenance, native/bundle cost, and privacy implications.

Do not reject a useful dependency merely because equivalent code could be handwritten; do not install a library to avoid a small amount of straightforward product-specific code.

## Explicit V1 exclusions during implementation

Do not allow scope creep into:

- accounts/cloud sync;
- Android;
- Apple Health;
- AI coaching;
- social/leaderboards;
- widgets/watchOS;
- subscriptions;
- complex gamification;
- shared Counters;
- automatic activity tracking;
- dark mode unless it becomes a release-critical design decision.

## Definition of feature complete

User can install, onboard, create/manage Counters, Tap/Amount, note, retrospective log, use all periods, use optional targets, undo/correct, inspect History/Statistics, configure rewards/reminders, reorder, archive/complete/restore, back up, restore, and delete data.

## Definition of release complete

Feature complete plus safe migration, error/loading/empty states, accessibility, performance, backup/restore validation, notification validation, privacy audit, TestFlight validation, and App Store configuration.

## Final roadmap principle

Do not optimize for maximum code produced quickly. Optimize for the shortest path to a coherent product with minimal rework and no loss of the thing that made the prototype valuable.
