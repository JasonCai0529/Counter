# Progress Log

## Session 1 — 2026-10-11
- Read all specification markdown files (README, AGENTS, CLAUDE, DECISIONS, docs 00–10, Counter/app_summary.md, Counter/reward-prototype-spec.md).
- Created task_plan.md / findings.md / progress.md.
- Read all prototype source (CounterScreen, ProgressRing, AddButton, AnimatedNumber, Particles, sounds, CeremonyMessage, CeremonyReel, CeremonyMediaOverlay, media, db, period, task, PeriodStrip, PeriodHistory, App, Setup/Home skim).
- Verified expo-file-system FileHandle (readBytes/writeBytes/offset), expo-sqlite backupDatabaseAsync + withExclusiveTransactionAsync exist in SDK 57.
- git init at root; Counter/ is a separate git repo → excluded via .gitignore; baseline commit + tag `prototype-baseline`.
- Phase 0 complete.
- Phase 1 config + Phase 2 domain layer done: 74 domain unit tests pass; tsc clean.
- Data layer: schema/migrations/repos/queries; 32 integration tests + 74 unit tests pass.
- Theme/UI kit/platform (haptics, sounds port, rewards, notifications, prefs)/services+query hooks committed.
- Interaction core ported; Dashboard (instrument tiles) built. Fixed stale-total effect dependency bug before first run.
- All screens built (settings, history, period detail, statistics+chart, reward, reminder, past, app settings, data&backup, privacy, onboarding, wizard). Backup/restore service + restore SQL validation (5 int tests). App builds & launches on simulator. Lint+typecheck clean.
- Maestro journey 1 PASS on iPhone 17 Pro sim. Fixed: worklet capturing controller refs (Reanimated froze phaseRef), a11y labels, summary grammar, tile footer truncation.
- Maestro journey 2 PASS (amount+note, history, delete, stats). Fixed undo bar covering nav links, chart single-bar stretch, chart/stat a11y labels.
- Maestro journey 3 PASS (period change warning, archive/restore, complete/reopen). Moved Settings Save to nav bar (was below fold).
- Journeys 04 (reminder permission + 7 scheduled; backup share sheet), 05/06 (backup archive verified with unzip/sqlite3; restore after Delete All PASS). Fixed export-deleted-too-early bug.
- Journey 07: video reward CEREMONY verified (screen recording: scrim, count-up, burst, message, reel grows+plays, dismiss). Fixed Undo bar floating over ceremony.
- Journey 08: multi-counter dashboard + reorder PASS; fixed Row a11y grouping hiding move buttons.
- RNTL component tests added (17); total unit+component 101 pass; lint + prettier clean.
- eas.json, portrait-only orientation, in-app privacy policy (URL via expo.extra), IMPLEMENTATION_STATUS.md; npm run verify PASS (101 + 37). Native project inspected: empty entitlements, only photo purpose string.
- Release configuration: clean prebuild + build OK; journeys 01,02,03,04,06,07,08,09 PASS on Release binary (09 = 15 rapid taps persisted). Added keepPreviousData across midnight. Session end state: code complete; device/TestFlight gates outstanding.
- Installed signed Release build on physical iPhone 15 Pro Max (team C7986C3579, bundle com.jason.progresscounter); awaiting user to trust developer profile.
- Device feedback round 1: lightened particles, debounced per-tap bookkeeping + UndoBar dedupe, SafeArea via insets (onboarding/wizard overlapped status bar), full-screen swipe-back + wizard swipe, centered onboarding visuals. Rebuilt + installed on iPhone.
- Onboarding demos: page 1 TargetDemo (real ring climbs 38→50, mini ceremony: swell, halo, burst, 'Target reached', loops); page 2 FloatingTags (shared-clock float + entrance + rotating +1 highlight); page 3 TapDemo (ghost fingertip auto-taps until first real tap; real taps restart count at 1). Only active page animates; Reduce Motion = still. Verified on Release simulator (Maestro + video frames). Device install pending: iPhone not connected.
- Reward clip discoverability: Counter screen 'Add reward'/'Reward' pill (targeted Counters), one-time post-CEREMONY nudge per Counter (kv pref), Reward screen 'how it works' explainer + status message moved up, 'Reward clip' naming. Maestro appIds fixed to com.jason.progresscounter; new journey 10. Journeys 01, 07, 09, 10 PASS on Release sim.
- Installed Release build (commit 8783439: onboarding demos + reward discoverability) on iPhone 15 Pro Max, 2026-10-21.
- In one go (goal='single'): schema v5 adds counters.goal (default 'total'); period measure = best attempt (MAX); ring/strip/tile all-or-nothing with solid (tickless) band; wizard third count style with required target; settings/history/stats/past copy. Fixed .gitignore 'Counter/' matching src/features/counter, app/counter, src/domain/counter case-insensitively (never tracked before); anchored to /Counter/. verify PASS (107 unit, 45 int); Maestro 01,02,03,09,10,11 PASS on Release sim.
- Rapid-tap ring lag: profiled main thread during 120 rapid taps (sample on Release sim): RNSVG redrew the masked 72-slice gradient every frame of the spring chase (~1.5k of ~3.8k busy samples). Replaced the animated SVG mask with a static band revealed by rotating clip views (+ round cap windows); enabled Reanimated IOS_SYNCHRONOUSLY_UPDATE_UI_PROPS. Busy main-thread samples ~3.8k → ~1.75k; RNSVG draw 1219 → 41. Ring pixel diff vs old renderer <0.15% (edge AA only). verify PASS; Maestro 01,02,07,09,10,11 PASS. Device feel check pending.
