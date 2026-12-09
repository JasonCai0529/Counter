# CLAUDE.md — Claude Code Operating Guide

## Project

Counter is an iPhone progress-tracking application built with Expo/React Native/TypeScript. The prototype already has a highly tuned progress interaction. The production project is an evolution, not a rewrite.

The product promise is:

> **Make progress feel like progress.**

Read `docs/HANDOFF.md` (the specification handoff; the root `README.md` is the public product overview), `DECISIONS.md`, `AGENTS.md`, and the relevant numbered `docs/` before making substantial changes.

## Default working procedure

For every task:

### 1. Understand

Read the task and identify:

- product requirement being implemented;
- relevant specification sections;
- existing implementation;
- tests;
- protected behavior;
- files likely in scope.

Use the codebase as current truth. Specifications define desired behavior; do not assume old file names or architecture still exist.

### 2. Inspect repository state

Check:

```text
git status
git diff
```

Do not overwrite unrelated user work. If existing changes overlap the task, understand and preserve them.

### 3. Plan

Before editing, state a concise implementation plan. The plan should identify:

- modules to change;
- data/schema implications;
- validation strategy;
- any protected Counter behavior that must remain unchanged.

Do not produce a grand rewrite plan for a small task.

### 4. Implement narrowly

Make the smallest coherent change that satisfies the task.

Do not opportunistically:

- redesign the Counter interaction;
- change unrelated architecture;
- add a framework/dependency without need;
- reformat unrelated files;
- introduce out-of-scope features.

### 5. Validate

Always run appropriate checks.

Baseline:

```bash
npm run typecheck
npm run lint
```

Then relevant tests.

For broad changes:

```bash
npm run format:check
npm test
npm run test:integration
```

Run migration tests for schema changes.

Run rapid-tap/controller tests for Counter mutation/refactor changes.

Run notification tests for reminder/date/lifecycle changes.

### 6. Report

Return:

```text
Summary
Files changed
Key decisions
Tests added/updated
Commands run + results
Manual/device validation
Known limitations
Recommended next task
```

Do not say "should work" when you can test it.

## Product rules you must remember

- Counter is progress-first, not streak-first.
- The user defines what counts as progress.
- Targets are optional.
- No earned progress is removed as punishment for inconsistency.
- MICRO acknowledges ordinary progress.
- CEREMONY occurs only on a genuine target crossing.
- Targetless Counter has no automatic CEREMONY.
- Daily = standard local calendar day.
- Weekly/Monthly = creation-anchored.
- Lifetime never resets.
- Amount entry can include optional note and retrospective timestamp.
- Immediate Tap Undo + historical deletion are both required.
- Rewards are per Counter.
- Main screen is a designed Dashboard, not a long list.
- Statistics are separate but visibly accessible from Counter.
- Active Counters are manually reorderable.
- Completed/Archived preserve history.
- Reminder default is Off; when enabled default time is 8 PM local, max five notifications/day app-wide.
- V1 is iPhone-only, local-only, no account/backend/cloud sync.
- V1 includes explicit backup/restore.

## Architecture rules

### Persistent truth

SQLite.

### Screen read state

TanStack Query.

### Animation

Reanimated shared values/worklets.

### Rapid interaction state

Refs / `useCounterInteractionController`.

### Forms

Local React state/reducers.

### Navigation

Expo Router.

Never duplicate persistent truth into another authoritative state system.

## Counter mutation model

Normal interaction is optimistic:

```text
press
→ optimistic total
→ MICRO
→ serialized DB transaction
→ authoritative result
→ safe reconciliation
```

The DB transaction owns true target crossing. Do not make MICRO wait for persistence.

## Counter protected behavior

During refactors preserve:

- physical Add response;
- immediate number response;
- continuous ring chase;
- pre-mounted/reused particles;
- restart-not-queue effects;
- progress sound/haptic coordination;
- exactly-one crossing CEREMONY;
- reward playback behavior;
- native video transform workaround;
- audio-session behavior;
- pending-write reconciliation.

If a task requires changing one of these, compare against the prototype baseline and test on a physical iPhone Release build.

## SQL/data rules

- Always parameterize user input.
- Every production entry has non-null Counter ownership.
- `value > 0`.
- Notes max 160.
- Do not persist current total/lifetime total/target reached/streak as authoritative columns.
- Periods are derived.
- Undo deletes entry.
- Config changes do not rewrite entries.
- Migration version advances only after success.

## Error rules

Meaningful errors must not disappear into `console.warn`.

Especially protect:

- progress write;
- DB init/migration;
- backup/restore;
- reward install;
- notification permission/scheduling.

Never auto-delete the DB because initialization failed.

## Privacy rules

Do not add runtime networking/telemetry casually. Initial V1 has:

- no analytics;
- no tracking;
- no backend;
- no push token;
- no third-party crash SDK;
- no runtime EAS Update.

Native dependency additions must be checked for network, permission, privacy-manifest, and required-reason implications.

## When to stop and ask/report conflict

Stop before destructive work if:

- numbered specs materially conflict;
- a migration would discard valid user data not addressed by spec;
- a requested dependency/platform API is incompatible with the current Expo SDK;
- preserving a protected interaction and satisfying the requested feature are mutually incompatible.

When ordinary implementation details are ambiguous, make the most conservative decision consistent with the specs and record it in the completion report; do not block on trivial preferences.

## Roadmap discipline

Use `docs/09_IMPLEMENTATION_ROADMAP.md` to choose the next task. Respect phase exit gates. In particular:

- do not build extensive new product UI before data/domain foundation is stable;
- do not continue past the Counter architecture phase if physical interaction parity has regressed;
- do not call feature-complete "release-ready" until the Release Criteria are met.
