# Task Plan: Counter production V1 (Expo / React Native / TypeScript, iPhone)

## Goal
Build the production Counter V1 app at the repository root, following docs/00–10, DECISIONS.md, AGENTS.md, CLAUDE.md.
`Counter/` is a prototype used only as reference (interaction core is ported, not built around).

## Current Phase
Phase 1

## Next Step
Read all prototype source in Counter/src, then scaffold root project (package.json, app.json, tsconfig, lint/format/jest).

## Key layout decision
- Production app lives at repo root: `app/` (Expo Router), `src/` (domain/data/features/platform/shared), `assets/`.
- `Counter/` and `reference/` are excluded from tsconfig/eslint/jest/prettier.
- Prototype debug UI (Force ceremony / Reset period) is NOT ported.

## Phases

### Phase 0: Discovery & baseline
- [x] Read all spec markdown (README, AGENTS, CLAUDE, DECISIONS, docs/00–10, prototype app_summary + reward spec)
- [ ] Read all prototype source files
- [ ] git init root, commit baseline (prototype + specs)
- **Status:** in_progress

### Phase 1: Engineering foundation
- [ ] package.json (Expo SDK 57, same versions as prototype) + expo-router, tanstack query, expo-notifications, expo-sharing, zip lib decision
- [ ] tsconfig strict, ESLint (eslint-config-expo), Prettier, Jest (jest-expo) + RNTL, integration test config
- [ ] scripts: typecheck, lint, format:check, test, test:integration, verify
- [ ] shared/theme tokens, shared/errors, platform/logging
- [ ] Expo Router skeleton + TanStack Query provider
- **Status:** pending

### Phase 2: Domain + database
- [ ] domain types, validation, crossing, period engine (Daily calendar, Weekly/Monthly anchored, Lifetime)
- [ ] DB init (WAL, FK), migrations v0..v3 (legacy) + v3→v4, write queue, user_version only after success
- [ ] repositories: counter, progress, reward, reminder
- [ ] queries: dashboard, counter, history, statistics, past
- [ ] tests: period, crossing, validation, statistics, migration fixtures, rapid-write, crossing race (node sqlite adapter)
- **Status:** pending

### Phase 3: Counter interaction (port protected core)
- [ ] ProgressRing, AnimatedNumber, AddButton, Particles, CeremonyMessage, CeremonyReel, AudioReward
- [ ] useCounterInteractionController (optimistic total, pending writes, safe reconciliation)
- [ ] ceremony typed state model, audio service (voice pools), haptics service
- [ ] controller/reconciliation tests
- **Status:** pending

### Phase 4: Full Counter capabilities
- [ ] Create wizard (5 steps), Counter Settings (warnings, mode lock), Undo bar, Amount sheet (note + More Options date/time)
- [ ] Reward UI per Counter (safe replacement), lifecycle actions, reorder mode
- **Status:** pending

### Phase 5: Dashboard / History / Statistics
- **Status:** pending

### Phase 6: Past Counters / Onboarding / Reminders
- **Status:** pending

### Phase 7: Backup / Restore / Privacy / Delete All
- **Status:** pending

### Phase 8: Reliability, a11y, validation (typecheck/lint/format/tests; simulator build run)
- **Status:** pending

### Phase 9: Productionization config (app.json, eas.json, privacy manifest) + final report
- **Status:** pending

## Decisions Made
| Decision | Rationale |
|----------|-----------|

## Errors Encountered
| Error | Attempt | Resolution |
|-------|---------|------------|
