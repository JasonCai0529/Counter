# Counter — Product & Engineering Handoff

This repository specification set defines the production V1 of **Counter**, an iPhone progress-tracking application designed to make delayed, cumulative progress visible and emotionally tangible.

The specification is intentionally ordered from **why → what → experience → design → architecture → data → quality → privacy → execution → release**. Coding agents should not jump directly to the roadmap without understanding the product and its protected interaction core.

## Reading order

1. `00_PRODUCT_PHILOSOPHY.md` — why Counter exists and the principles that should survive feature changes.
2. `01_PRODUCT_DEFINITION.md` — what V1 is, who it is for, and explicit scope/non-scope.
3. `02_PRODUCT_REQUIREMENTS.md` — exact user-visible behavior and core functional rules.
4. `03_UX_AND_INTERACTION_DESIGN.md` — information architecture, navigation, screens, states, and flows.
5. `04_DESIGN_SYSTEM.md` — visual, motion, sound, haptic, and accessibility language.
6. `05_SYSTEM_ARCHITECTURE.md` — production software architecture and technology choices.
7. `06_DATA_AND_DOMAIN_MODEL.md` — entities, SQLite schema, period semantics, migrations, and derived statistics.
8. `07_RELIABILITY_TESTING_AND_PERFORMANCE.md` — quality contract and validation requirements.
9. `08_PRIVACY_DATA_AND_PLATFORM.md` — local-first privacy, backup/restore, permissions, and iOS/App Store requirements.
10. `09_IMPLEMENTATION_ROADMAP.md` — dependency-ordered implementation phases.
11. `10_RELEASE_CRITERIA.md` — release gates and definition of shippable V1.
12. `../DECISIONS.md` — durable product/technical decisions and rationale.
13. `../AGENTS.md` — repository-wide instructions for any coding agent.
14. `../CLAUDE.md` — Claude Code operating procedure and task protocol.

## Source prototype

The starting prototype is an Expo/React Native application with a strong, tuned Counter interaction but an immature product shell. It already contains SQLite persistence, Tap/Amount modes, progress rings, haptics, sound, particles, target-crossing CEREMONY, reward media, and anchored period logic.

The production effort is therefore **not a rewrite**. The correct strategy is:

> preserve the interaction core → harden architecture/data → build the product shell → validate → ship.

## Product in one sentence

> **Make progress feel like progress.**

Counter helps users persist in activities whose real reward is delayed by turning each real-world contribution into visible, tactile, cumulative evidence.

## V1 summary

- iPhone only; App Store target.
- Expo + React Native + TypeScript.
- Local-only; no account, backend, analytics, advertising, or cloud sync.
- SQLite is authoritative storage.
- Tap and Amount Counters.
- Optional target.
- Daily, Weekly, Monthly, Lifetime periods.
- Daily = local calendar day; Weekly/Monthly remain creation-anchored.
- Optional notes on Amount entries.
- Immediate and historical correction/undo.
- Dashboard + Counter + History + Statistics.
- Per-Counter audio/video reward.
- Active / Completed / Archived lifecycle.
- Per-Counter inactivity reminder, opt-in, default 8 PM local, max five reminder notifications per day app-wide.
- Explicit backup and restore.
- Calm-at-rest visual system with expressive MICRO/CEREMONY feedback.

## Conflict resolution

If two documents appear to conflict, use this precedence unless a later explicit `../DECISIONS.md` entry supersedes it:

`00 → 01 → 02 → 03 → 04 → 05 → 06 → 07 → 08 → 09 → 10 → DECISIONS.md`

`../AGENTS.md` and `../CLAUDE.md` govern how agents work, not product semantics.

## Engineering rule

No agent should claim a task complete without showing what changed and what was validated. For performance- or sensory-sensitive Counter changes, automated tests are necessary but not sufficient; physical iPhone Release-build validation is required.

## Implementation

The production app lives at the repository root (`app/`, `src/`); the product overview is the root [`README.md`](../README.md). How to run, test and the current
release-criteria status are in [`IMPLEMENTATION_STATUS.md`](../IMPLEMENTATION_STATUS.md). `Counter/` is the
original prototype, kept only as a reference.
