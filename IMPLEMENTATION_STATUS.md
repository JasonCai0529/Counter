# Counter V1 — Implementation Status

Living status of the production implementation against `docs/09_IMPLEMENTATION_ROADMAP.md` and
`docs/10_RELEASE_CRITERIA.md`. Planning/progress logs: `task_plan.md`, `progress.md`, `findings.md`.

## Run it

```bash
npm install
npm run ios                 # debug build on a simulator (expo run:ios)
npm run ios:release         # Release configuration (required for feel/perf judgements)
npm run verify              # typecheck + lint + format:check + unit/component + SQLite integration
```

E2E (Maestro, docs/07). Requires Java 17+ and a booted simulator with the app installed:

```bash
export MAESTRO_CLI_NO_ANALYTICS=1
maestro test .maestro/01_onboarding_create_tap_persist.yaml   # one journey
maestro test .maestro/                                         # all journeys
```

Journeys 05/06/07 need fixtures: a video in Photos (`xcrun simctl addmedia <udid> clip.mp4`) and, for
06, a `.counterbackup` in Files › On My iPhone (journey 05 or a manual copy).

## Code map

```text
app/                    Expo Router routes (thin: params → feature screen)
src/domain/             Pure product semantics: periods, crossing, validation, statistics, reminder planner, backup zip/manifest
src/data/               SQLite: schema v13, migrations (prototype v0–v3 → v4 → v13), write queue, repositories, read queries
src/platform/           iOS services: audio, haptics, reward files, notifications, backup/restore, preferences, logging, lifecycle, Live Activity timer
src/services/           DB/Query providers, query hooks, mutation services (invalidation + reconciliation)
src/features/           Screens: dashboard, counter (+ protected interaction/), create-counter, history, activity, statistics,
                        counter-settings, rewards, reminders, past-counters, onboarding, app-settings, tasks, intro
src/shared/             Themes, UI kit (anything used by more than one feature), formatting, errors, hooks
modules/, targets/      Native code: Live Activity, sound waveform, Lock Screen widget
.maestro/               E2E journeys
```

## Automated evidence (latest run)

| Suite | Result |
|---|---|
| `npm run typecheck` | pass |
| `npm run lint` (0 warnings allowed) | pass |
| `npm run format:check` | pass |
| `npm test` — domain + interaction + RNTL component | 292 tests pass |
| `npm run test:integration` — real SQLite (better-sqlite3) | 137 tests pass |
| Maestro journeys 01–04, 06–09 on iPhone 17 Pro simulator (iOS 26.5), **Debug and Release** builds | pass |
| Maestro journey 05 (backup → *Save to Files* → restore) | backup verified; simulator's Files UI never opened from the share sheet (see below) |
| `expo prebuild --clean` + `expo run:ios --configuration Release` | builds, installs, runs |

Integration coverage includes: V3→V4 fixtures (tap, amount, targetless, blank title, many periods,
global reward, NULL-owner orphans, non-positive values), forced migration failure (version stays 3,
data intact), idempotent re-init, newer-schema refusal, 100 concurrent writes, the 18→20 crossing
race (exactly one ceremony), undo → re-crossing, retrospective entries, daily rollover, lifetime,
cascade isolation, keyset pagination with equal timestamps, travel-stable grouping, restore
validation (traversal, cross-Counter paths, missing tables, invalid rows).

E2E coverage: onboarding → create → tap/undo → single crossing → restart persistence; amount + note →
history → delete; period change warning; archive/restore; complete/reopen; reminder opt-in with
contextual permission (7 local notifications scheduled); backup archive (verified independently with
`unzip -t` and `sqlite3`); restore after Delete All; video reward inside CEREMONY (verified by screen
recording); multi-Counter dashboard and reorder; 15 rapid taps → exactly 15 persisted across restart.

## Release criteria status (docs/10)

Legend: ✅ done and verified here · 🟡 implemented, needs device/manual verification · ⛔ not done

| Gate | Status | Notes |
|---|---|---|
| Product completeness | ✅ | All V1 features implemented (see docs/09 "feature complete"). |
| Data integrity & migration | ✅ | Integration suites above. Fresh install + prototype import path. |
| Interaction quality (physical iPhone, Release) | 🟡 | Ported unchanged; simulator only. Haptics, audio feel, 15–30 rapid taps, frame pacing need a device. |
| Performance (1/5/10-year, 25–50 Counters) | 🟡 | Queries are bounded/aggregated (no N+1, keyset paging); not profiled on device. |
| Reliability states | ✅ | Loading/empty/error distinguished; write failure toast + reconcile; DB init error screen with retry, never deletes. |
| Notifications matrix | 🟡 | Planner unit-tested (cap 5/day, aggregation, skip-today); permission flow E2E'd. DST/timezone/terminated-tap on device pending. |
| Backup/restore | ✅/🟡 | Create + restore validated on simulator. "Save to Files" from the share sheet did not open the Files UI on the iOS 26.5 simulator (file itself verified) — confirm on device. |
| Accessibility | 🟡 | Labels/roles/live regions throughout, Reduce Motion path, 44 pt targets. Text follows Dynamic Type up to 1.3× (shared `Text`); checked at Accessibility Large on the simulator (no clipping/overlap). Manual VoiceOver pass on device pending. |
| Privacy & platform | ✅/🟡 | No network/analytics/push/EAS Update in code; entitlements empty; only photo-library purpose string; portrait-only; iPhone-only. Archive privacy report + App Store answers pending. |
| Distribution / TestFlight | ⛔ | Needs Apple team, final bundle id/icon, published privacy-policy URL (`expo.extra.privacyPolicyUrl`). |

## Known limitations / follow-ups

- Physical-device Release validation of the protected interaction (docs/04, 07, 10) has not been performed.
- Privacy-policy URL is unset; the full policy is shown in-app until it is published.
- Bundle id is `com.jason.progresscounter` (`com.jason.counter` is registered to another Apple team). The prototype (`com.jason.counterproto`) installs separately; its data is only imported if the final app uses the prototype's id.
- Reward video EXIF/location metadata is not stripped from Counter's private copy (stays on device; not included anywhere but user-made backups).
- Timers (D-039, D-044): a running timer shows on the Lock Screen and Dynamic Island, but there is no "target reached" notification — the celebration happens when you stop it.
- Reorder: drag a tile (D-055) or use Edit order (D-038). Dragging a tile to the edge doesn't scroll the list; Edit order covers long moves.
- Dark mode intentionally not implemented (D-033); the seven themes (D-062) are all light, and colours are semantic tokens.
