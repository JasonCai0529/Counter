# Task Plan: Counter production V1 (Expo / React Native / TypeScript, iPhone)

## Goal
Build the production Counter V1 app at the repository root, following docs/00–10, DECISIONS.md, AGENTS.md, CLAUDE.md.
`Counter/` is a prototype used only as reference (interaction core is ported, not built around).

## Current Phase
Phase 9 — V1 feature-complete, with later features logged in progress.md and decided in DECISIONS.md; device and TestFlight gates outstanding

## Next Step
Remaining work needs a physical iPhone and an Apple account: device Release parity (haptics/audio/rapid taps), VoiceOver/Dynamic Type pass, notification DST/timezone/terminated-tap matrix, Save-to-Files on device, TestFlight. See IMPLEMENTATION_STATUS.md.

## Key layout decision
- Production app lives at repo root: `app/` (Expo Router), `src/` (domain/data/features/platform/shared), `assets/`.
- `Counter/` and `reference/` are excluded from tsconfig/eslint/jest/prettier.
- Prototype debug UI (Force ceremony / Reset period) is NOT ported.

## Phases

### Phase 0: Discovery & baseline
- [x] Read all spec markdown (README, AGENTS, CLAUDE, DECISIONS, docs/00–10, prototype app_summary + reward spec)
- [x] Read all prototype source files
- [x] git init root, commit baseline (tag prototype-baseline). Counter/ is its own git repo → ignored, untouched.
- **Status:** complete

### Phase 1: Engineering foundation
- [x] package.json (SDK 57 pins) + router, query, notifications, sharing, datetimepicker; npm install OK; `expo install --check` clean
- [x] app.json (iPhone only, portrait, light, no mic/camera, no push entitlement via plugins/withLocalNotificationsOnly.js — verified with `expo config --type introspect`)
- [x] tsconfig strict, ESLint flat (expo+prettier), Prettier, jest.config.js (jest-expo/ios), jest.integration.config.js (node + better-sqlite3)
- [x] scripts: typecheck, lint, format:check, test, test:integration, verify
- [x] shared/theme tokens, shared/errors, platform/logging
- [x] Expo Router skeleton + TanStack Query provider
- **Status:** complete

### Phase 2: Domain + database
- [x] domain: counter types/validation, progress rules (crossing, notes, amount, loggedAt window), ids, reward rules, period engine + format, statistics, reminder planner, backup crc32/zip/manifest — 74 unit tests passing
- [x] schema v4, migrations v0..v3 legacy + v3→v4 (validated, transactional), write queue + BEGIN IMMEDIATE
- [x] repositories: counter, progress, reward, reminder
- [x] queries: dashboard (fixed 5 queries), counter detail, history (periods + keyset entries), statistics, past
- [x] integration tests (better-sqlite3): 32 passing — fixtures, failure rollback, idempotent, too-new, stress, race, TZ
- [x] expo-sqlite adapter + app DB bootstrap (legacy file import via backup API → temp → rename)
- **Status:** complete (legacy reward copy step lives in platform/media)

### Phase 3: Counter interaction (port protected core)
- [x] ProgressRing, AnimatedNumber, AddButton, Particles, CeremonyMessage, CeremonyReel, AudioReward ported
- [x] useCounterInteractionController + InteractionLedger (safe reconciliation) + useCeremonyController
- [x] ceremonyTimeline typed plan, audio service (voice pools), haptics service
- [x] ledger/timeline unit tests (9)
- [ ] physical-device parity check — NOT POSSIBLE in this environment (record in report)
- **Status:** complete (code), device validation pending

### Phase 4: Full Counter capabilities (code complete)
- [ ] Create wizard (5 steps), Counter Settings (warnings, mode lock), Undo bar, Amount sheet (note + More Options date/time)
- [ ] Reward UI per Counter (safe replacement), lifecycle actions, reorder mode
- **Status:** complete (simulator-validated via Maestro; device validation pending)

### Phase 5: Dashboard / History / Statistics
- **Status:** complete (simulator-validated via Maestro; device validation pending)

### Phase 6: Past Counters / Onboarding / Reminders
- **Status:** complete (simulator-validated via Maestro; device validation pending)

### Phase 7: Backup / Restore / Privacy / Delete All
- **Status:** complete (simulator-validated via Maestro; device validation pending)

### Phase 8: Reliability, a11y, validation (typecheck/lint/format/tests; simulator build run)
- **Status:** in_progress (automated + simulator done; VoiceOver/Dynamic Type/device/perf profiling pending)

### Phase 9: Productionization config (app.json, eas.json, privacy manifest) + final report
- **Status:** in_progress

## Decisions Made
| Decision | Rationale |
|----------|-----------|
| DB access via small `SqlDatabase` interface; expo-sqlite adapter in app, better-sqlite3 (dev only) adapter in integration tests | 07 requires real-SQLite integration tests; expo-sqlite can't run under Node |
| Backup archive = standard ZIP, *stored* (no compression), written/read in chunks via expo-file-system FileHandle, CRC32 in JS | No native zip dependency/privacy review; streaming avoids loading media into memory; sizes explicit → bomb-proof |
| DB snapshot via expo-sqlite `backupDatabaseAsync` | 08: use SQLite backup API, never copy open WAL file |
| Retrospective date/time + reminder time: @react-native-community/datetimepicker 9.1.0 (SDK-bundled) | Native iOS picker, no network, Expo-supported |
| Reorder: explicit Reorder mode with accessible move up/down + drag | 03 explicit reorder mode; drag not permanently active |
| All writes go through one serialized write queue; reads don't wait | 05 write queue |
| expo-sqlite/kv-store for onboarding flag | 05 preferences |
| Period membership by entry `local_date` (calendar date strings, UTC arithmetic), not logged_at ms ranges | DST-proof; history grouping stable after travel (07) |
| Two SQLite connections: read + dedicated write connection; writes serialized in queue using BEGIN IMMEDIATE | withExclusiveTransactionAsync opens a separate connection where foreign_keys is OFF (cascade would silently fail); reads never see uncommitted state |
| Retrospective entries limited to [anchor date, now+5min] | Pre-anchor entries would sit before period #0 of anchored periods |
| Retrospective entry in a past period never triggers CEREMONY (only current-period crossings do) | Celebration belongs to the present; past period totals still update |
| Legacy (prototype) entries with value <= 0 are dropped during v3→v4 with diagnostic log | v4 CHECK value>0; spec gap — recorded |
| DB file `counter.db`; if absent and prototype `reward-proto.db` exists, copy via SQLite backup API then migrate (legacy file untouched) | Preserves prototype data if bundle id kept; never mutates original |
| Restore swap uses SQLite backup API from validated staged DB into live write connection + safety snapshot rollback | No connection teardown; atomic per backup step |
| Reminder overflow (>5 time-groups/day): first 4 groups kept, rest merged into 5th notification | Hard cap 5/day while never silently dropping a Counter |
| typedRoutes experiment disabled | generated .expo/types is gitignored + went stale → typecheck not reproducible |
| react-hooks/immutability+refs off only for interaction core/onboarding/audio | Reanimated shared-value API + latest-ref pattern; React Compiler not enabled |
| Reorder mode uses accessible move up/down controls (no drag) | explicit mode per docs/03; avoids gesture conflicts; VoiceOver-friendly |
| Statistics chart: ramp is redundant cue; height+target line+text carry meaning | dataviz validator: ramp fails categorical CVD separation (expected for continuous scale) |
| Exported backup kept in Caches/backups until next export/launch/Delete All | iOS resolves share sheet before Files copies the file (found on simulator) |
| Settings Save button in nav bar | body button was below the fold |
| Undo bar floats under header | bottom placement covered History/Statistics links |
| MICRO particles 30×80pt → 16×34–48pt (user-requested after device test) | rapid-tap lag on iPhone 15 Pro Max |
| Post-tap bookkeeping (a11y label render, invalidation) debounced 450 ms | full-screen re-render between rapid taps |
| SafeArea via useSafeAreaInsets + initialWindowMetrics | SafeAreaView gave 0 top inset in header-less screens on device |
| fullScreenGestureEnabled; wizard is a push with its own swipe (back one question) | user: swipe should go back |

## Errors Encountered
| Error | Attempt | Resolution |
|-------|---------|------------|
| react-dom optional peer resolved 19.3 vs react 19.2.3 (ERESOLVE) | 1 | pinned react-dom 19.2.3 dev dep |
| Jest: Flow syntax in @react-native/jest-preset setup | 1 | added babel.config.js (babel-preset-expo) + explicit babel-preset-expo dev dep |
| Jest: reanimated setUpTests → worklets loadUnpackers undefined | 1 | jest.mock worklets → react-native-worklets/src/mock and reanimated → reanimated/mock |
| TS6: baseUrl deprecated | 1 | removed baseUrl, paths use ./src/* |
| Jest sandbox ignores runtime process.env.TZ changes | 1 | pin TZ=America/New_York in jest configs; simulate travel via stored local_date |
| simulator iPhone 15 Pro (iOS 17.5) failed to boot | 1 | used booted iPhone 17 Pro (iOS 26.5) |
| Maestro needs Java 17 | 1 | JAVA_HOME=~/Library/Java/JavaVirtualMachines/jbr-17.0.8.1 |
| Metro CI mode: stale routes + no reload | 2 | restart Metro without CI |
| Worklets froze ceremony refs | 1 | destructure shared values before useAnimatedStyle |
| Share sheet "Save to Files" → Files UI never shows on sim | 2 | export file kept alive; sim Files provider flaky — placed file in On My iPhone directly to test restore; device check needed |
