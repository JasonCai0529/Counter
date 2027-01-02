# 05 — System Architecture

## Goal

Turn the existing Expo/React Native prototype into a production-quality local-first iPhone application without sacrificing the tuned Counter interaction.

Architecture exists to make ordinary application behavior predictable so engineering attention can stay focused on the unique interaction core.

## Approved stack

```text
Platform             iPhone / iOS
Runtime              Expo SDK 57, React Native, React 19, TypeScript strict
Navigation           Expo Router, stable Stack
Persistence          expo-sqlite, WAL, foreign keys
Async read/cache     @tanstack/react-query
Animation            react-native-reanimated + worklets
Graphics             react-native-svg
Special assets       lottie-react-native
Haptics              expo-haptics
Audio                 expo-audio
Video                 expo-video
Files                 expo-file-system
Media pickers         expo-image-picker / expo-document-picker
Notifications         expo-notifications, local only
Preferences           expo-sqlite/kv-store for small app prefs
Testing               Jest + jest-expo + RNTL + Maestro + physical QA
Distribution          EAS Build / TestFlight / EAS Submit
```

Initial production V1 does **not** use runtime EAS Update.

## No SwiftUI rewrite

Do not rewrite the app in SwiftUI for V1. The current React Native implementation has already solved the hardest product-specific problems: rapid interaction, UI-thread animation, sound/haptic coordination, SQLite persistence, ceremony, and reward media. A rewrite creates regression risk without solving a demonstrated platform limitation.

Native Swift modules may be introduced later for isolated capabilities if evidence requires them.

## Navigation

Replace hand-written route state with Expo Router.

Recommended route shape:

```text
app/
├── _layout.tsx
├── index.tsx
├── onboarding/index.tsx
├── counter/new.tsx
├── counter/[counterId]/index.tsx
├── counter/[counterId]/history.tsx
├── counter/[counterId]/statistics.tsx
├── counter/[counterId]/settings.tsx
├── counter/[counterId]/reward.tsx
├── counter/[counterId]/reminder.tsx
├── counter/[counterId]/period/[periodKey].tsx
├── past.tsx
└── settings.tsx
```

Route files stay thin: read route parameters, invoke feature hooks, render feature screen. No SQL, file operations, or animation orchestration in routes.

## Layering

```text
Routes
  ↓
Feature Screens / Components
  ↓
Application Services
  ↓
Domain Logic
  ↓
Data + Platform Services
  ↓
SQLite / iOS APIs
```

This is pragmatic layering, not ceremonial "Clean Architecture".

## Source structure

```text
src/
├── domain/
│   ├── counter/
│   ├── progress/
│   ├── period/
│   ├── reward/
│   ├── reminder/
│   ├── tasks/
│   ├── timer/
│   ├── backup/
│   └── statistics/
├── data/
│   ├── database/
│   ├── migrations/
│   ├── repositories/
│   ├── queries/
│   └── backup/
├── services/
├── features/
│   ├── dashboard/
│   ├── counter/
│   ├── create-counter/
│   ├── history/
│   ├── statistics/
│   ├── counter-settings/
│   ├── rewards/
│   ├── reminders/
│   ├── past-counters/
│   ├── activity/
│   ├── tasks/
│   ├── app-settings/
│   ├── intro/
│   └── onboarding/
├── platform/
│   ├── audio/
│   ├── haptics/
│   ├── media/
│   ├── notifications/
│   ├── backup/
│   ├── preferences/
│   ├── liveActivity/
│   ├── lifecycle/
│   └── logging/
└── shared/
    ├── components/
    ├── hooks/
    ├── theme/
    ├── formatting/
    └── errors/
```

A component that more than one feature draws belongs in `shared/components`. The Counter's own instruments (ring, number, Add button) stay in `features/counter/interaction`, where their protected behaviour is documented, and other screens borrow them from there. No import cycles.

## Domain layer

Use TypeScript types and pure functions for stable product semantics:

- Counter/Entry types;
- period bounds/index/formatting;
- target crossing;
- validation;
- statistic semantics.

Avoid class hierarchies, command buses, abstract factories, or other complexity without a demonstrated need.

## Application services

Operations that cross concerns live in services/mutation hooks:

```text
createCounter
updateCounter
recordTap
recordAmount
undoLastTap
deleteProgressEntry
archiveCounter
completeCounter
restoreCounter
reorderCounters
configureReward
configureReminder
```

These may coordinate validation, transactions, file operations, notification reconciliation, and query invalidation.

## State ownership

Use this rule:

- Persistent/historically meaningful → SQLite.
- Asynchronous screen read data → TanStack Query.
- Frame-rate animation → Reanimated shared values.
- Immediate interaction bookkeeping → refs/specialized controller.
- Temporary form/screen state → local React state/reducer.
- Navigation → Expo Router.

Do not add Redux/Zustand unless a real unowned state category emerges.

## SQLite

SQLite is authoritative. Do not replace it with Firebase, Supabase, Realm, remote PostgreSQL, or Core Data for V1.

Use direct typed SQL repository/query modules; no ORM by default. The schema is modest, statistics benefit from SQL, and explicit transactions matter.

Enable:

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
```

Always bind user input as SQL parameters.

## Repositories and read queries

Separate entity mutation/access from screen-oriented aggregation.

```text
repositories/
  counterRepository
  progressRepository
  rewardRepository
  reminderRepository

queries/
  dashboardQueries
  historyQueries
  statisticsQueries
```

Dashboard and Statistics should not issue N+1 per-Counter queries.

## TanStack Query

Use for Dashboard, Counter metadata, History, Statistics, Past Counters, and other asynchronous read models.

Do not drive frame-rate interaction with query cache.

Centralize query keys and explicitly invalidate after mutations.

## Counter interaction subsystem

The Counter is not ordinary CRUD. Preserve optimistic interaction:

```text
press
→ optimistic total changes immediately
→ MICRO begins
→ serialized SQLite write transaction
→ authoritative result
→ reconciliation
```

Persistence controls truth. Prediction controls presentation timing.

### Decomposition

```text
features/counter/
├── CounterRoute.tsx          loads the Counter, then shows the screen
├── CounterScreen.tsx         the stage: ring, button, periods, ways onward
├── CounterRecentPeriods.tsx
├── RewardNudge.tsx
├── interaction/              protected
│   ├── useCounterInteractionController.ts, interactionLedger.ts
│   ├── useCeremonyController.ts, ceremonyTimeline.ts
│   ├── CounterProgressRing, AnimatedProgressNumber, CheckReadout
│   ├── CounterAddButton, CounterCompleteButton, CounterParticles
│   └── CeremonyPage, CeremonyMessage, CeremonyReel, AudioReward
├── timer/TimerReadout.tsx
└── amount/                   amount and earlier-entry sheets
```

Do not over-fragment tightly coupled visual interaction code.

## Write queue and transactions

Serialize ordered mutations that can race; reads should not unnecessarily wait behind writes.

Use exclusive transaction semantics for critical progress mutations:

```text
read before total
insert entry
compute after
compute crossing
commit
```

Animation still begins optimistically before commit.

## Period engine

Pure domain subsystem. Daily uses local calendar day. Weekly/monthly remain creation-anchored. Lifetime is all time. Use calendar arithmetic; never add fixed 86,400,000 ms days.

## Statistics

Aggregate large histories in SQLite where natural (`SUM`, `COUNT`, `GROUP BY`), then apply compact product interpretation in TypeScript. Do not load thousands of entries into React just to avoid SQL.

## Charts

Do not add a general charting framework for V1. Use `react-native-svg` plus Reanimated where useful for the focused visualizations the product needs.

## Rewards

Separate:

- reward configuration;
- file storage;
- validation;
- playback;
- ceremony orchestration.

Counter-owned path:

```text
<documents>/counters/<counter-id>/reward/<generated-file>
```

Safe replacement: validate/copy new reward first, update DB, then remove old file.

## Ceremony

Model as an explicit typed state sequence:

```text
idle → entering → counting → targetMoment → message → reward? → dismissing → idle
```

No state-machine library required for V1.

## Audio/video/haptics

Use semantic platform services. Preserve audio voice pools and the known video transform workaround. Do not instantiate new players for every tap.

## Notifications

Local notifications only. No push token/server/APNs backend.

Use a rolling seven-day one-off scheduling horizon. Reconcile after startup/foreground, progress mutation, reminder changes, lifecycle changes, deletion, and relevant date/time changes.

## Preferences

Use `expo-sqlite/kv-store` for tiny application preferences such as onboarding completion. Do not store primary Counter data there.

## Errors/logging

Create a consistent application error model and logger abstraction. Do not silently swallow meaningful persistence/media/migration failures. Do not couple feature code directly to a future telemetry vendor.

## Internal UI system

Build a small product-specific component set rather than introducing a broad UI framework:

```text
Screen
Section
Card
PrimaryButton
SecondaryButton
IconButton
TextField
NumericField
SegmentedChoice
ConfirmationSheet
EmptyState
ErrorState
StatTile
```

Avoid generic abstractions that weaken tuned components such as the progress ring.

## Performance

The Add path must avoid synchronous SQLite, file I/O, heavy React cascades, statistics recomputation, new audio player creation, or component mount/unmount churn.

Use UI-thread animation, pre-mounted particles, and localized React state.

## Testing/build

- Jest + `jest-expo`;
- React Native Testing Library;
- Router tests;
- Maestro E2E;
- physical iPhone Release-build QA;
- ESLint + Prettier + strict TypeScript;
- EAS profiles for development/preview/e2e/production;
- TestFlight before App Store.

## Agent boundaries

Agents must not:

- execute SQL in React components;
- put SQL in route files;
- store persistent totals only in React state;
- move frame animation into React state;
- add Redux/Zustand/backend/ORM without architectural justification;
- replace the reward core casually;
- change anchor semantics casually;
- queue MICRO effects;
- interpolate user values into SQL.

Agents may refactor inside stable boundaries, optimize queries, improve types/accessibility/tests, and simplify duplication where product behavior remains intact.
