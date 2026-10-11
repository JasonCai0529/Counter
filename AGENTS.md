# AGENTS.md — Repository Instructions for Coding Agents

## 1. Mission

You are working on **Counter**, an iPhone progress-tracking application whose core product promise is:

> **Make progress feel like progress.**

The repository already contains a tuned interaction prototype. Your job is to evolve it into the specified production V1 without casually redesigning the interaction core or inventing new product requirements.

## 2. Read before changing code

For any non-trivial task, read:

1. the relevant numbered documents in `docs/`;
2. `DECISIONS.md`;
3. this file;
4. current implementation and tests in the affected area;
5. current `git status` / diff.

Do not rely on an old description of the repository when the code can be inspected directly.

For Counter animation/audio/video work, also read the existing comments/specification around hard-won native constraints before modifying anything.

## 3. Specification precedence

When implementation choices conflict, use:

`00_PRODUCT_PHILOSOPHY → 01_PRODUCT_DEFINITION → 02_PRODUCT_REQUIREMENTS → 03_UX_AND_INTERACTION_DESIGN → 04_DESIGN_SYSTEM → 05_SYSTEM_ARCHITECTURE → 06_DATA_AND_DOMAIN_MODEL → 07_RELIABILITY_TESTING_AND_PERFORMANCE → 08_PRIVACY_DATA_AND_PLATFORM → 09_IMPLEMENTATION_ROADMAP → 10_RELEASE_CRITERIA → DECISIONS.md`

If a genuine contradiction remains, stop before destructive work and report the conflict.

## 4. Protected interaction core

Treat these as behaviorally protected unless a task explicitly asks for redesign:

- large progress ring;
- animated progress number;
- Add button physical response;
- MICRO timing/semantics;
- progress color ramp;
- particles;
- progress sounds/haptics;
- target crossing rule;
- CEREMONY flow;
- reward-media transition;
- rapid-tap responsiveness.

Structural refactoring is allowed. Behavioral drift is not.

## 5. Hard-won rules

Do not regress these known lessons:

- Do not mount/unmount animation nodes per tap.
- MICRO effects restart/reuse; they do not queue into a backlog.
- Do not call ordinary JS from worklets incorrectly.
- Ensure SVG IDs are unique across component instances.
- Clamp large animation frame deltas after background/foreground.
- Do not place native video inside unsupported 3D transformed surfaces without physical-device proof.
- Preserve careful audio-session behavior around video.
- Do not let UI-sound resource teardown pause reward video.
- Do not call video playback before readiness without handling it.
- Do not reconcile an optimistic total backward while other writes remain pending.
- Never change a Counter anchor as a side effect of ordinary edits.

## 6. Architecture rules

- SQLite is persistent truth.
- Raw ProgressEntry rows are historical truth.
- SQL belongs in data/repository/query modules, never React UI or route files.
- User values must be parameterized/bound in SQL.
- TanStack Query owns asynchronous read/cache state.
- Reanimated shared values own frame-rate animation.
- Refs/specialized controller own rapid interaction bookkeeping.
- Local React state/reducers own temporary UI/form state.
- Expo Router owns navigation.
- Do not add Redux/Zustand, backend, ORM, general chart framework, or UI framework without demonstrating a real requirement and compatibility/privacy cost.

## 7. Data rules

- Progress values are positive only.
- Undo/correction deletes the actual entry.
- Period rollover never deletes history.
- Target/configuration changes never rewrite raw progress.
- Completed/Archived preserve history.
- Lifetime never resets.
- Targetless Counter has no percentage and no automatic CEREMONY.
- Crossing truth is determined transactionally by `before < target && after >= target`.
- Mode is immutable after history exists in V1.

## 8. Performance rules

The critical path is pressing Add.

Do not place on the synchronous Tap path:

- SQLite waits;
- file I/O;
- statistics computation;
- full Dashboard recomputation;
- new audio-player construction;
- broad React state cascades;
- component mount/unmount churn.

Use optimistic interaction and reconcile with authoritative persistence later.

## 9. Privacy/platform rules

Initial production V1 is genuinely local-first:

- no account/backend/cloud sync;
- no ads/tracking;
- no runtime product analytics;
- no third-party crash SDK;
- no push token/server;
- no runtime EAS Update;
- request permissions only when a user invokes the feature requiring them.

Adding a native dependency requires a privacy/network/permission review.

## 10. Task discipline

A task should be one coherent change with a clear acceptance condition. Do not perform opportunistic unrelated refactors.

Before implementation:

1. inspect relevant specs/code/tests;
2. identify current behavior;
3. identify protected behavior;
4. state a concise plan;
5. implement the smallest coherent change.

## 11. Testing requirements

At minimum after code changes:

```text
npm run typecheck
npm run lint
relevant automated tests
```

Broader architectural/data work should also run format/integration/migration suites as relevant.

Counter animation/audio/video/haptic changes require physical iPhone Release-build testing before release qualification.

Schema changes require migration tests.

Period/statistics changes require regression tests.

Reminder changes require notification reconciliation tests.

## 12. Failure handling

Do not silently swallow meaningful failures. A progress write failure, migration failure, backup restore failure, or media install failure must be handled according to consequence.

Never silently delete/reset a database to "recover" from migration/corruption.

## 13. Dependencies

A new dependency is acceptable when it materially improves correctness, maintainability, platform integration, performance, or testability.

Before adding one, verify:

- current Expo/React Native compatibility;
- iOS behavior;
- maintenance status;
- bundle/native implications;
- privacy/network behavior;
- permissions/entitlements.

Do not install a large library to avoid a small amount of straightforward product-specific code.

## 14. Completion report

Every completed task should report:

- summary;
- files changed;
- important implementation/architecture decisions;
- tests added/updated;
- validation commands run and results;
- manual/device verification performed;
- known limitations/follow-up;
- recommended next roadmap task.

Never claim completion without validation evidence.

## 15. Scope control

Do not introduce V1-out-of-scope features unless explicitly requested:

- accounts/cloud sync;
- Android release;
- Apple Health;
- AI coaching;
- social/leaderboards;
- subscriptions;
- widgets/watchOS;
- automatic activity tracking;
- shared Counters;
- complex gamification;
- full dark mode.
