<p align="center">
  <img src="assets/icon.png" width="112" alt="Counter app icon" />
</p>

<h1 align="center">Counter</h1>

<p align="center">
  <strong>Make progress feel like progress.</strong><br />
  A progress tracker for iPhone that turns every real-world effort into something you can see, hear and feel.
</p>

<p align="center">
  iPhone · iOS 16.4+ · Expo SDK 57 · React Native · TypeScript · SQLite · Local-only
</p>

<p align="center">
  <img src="docs/media/demo.gif" width="300" alt="Tapping +1 from 41 to 50 push-ups: each tap moves the ring, then the target crossing dims the screen, counts up to 50 and bursts into confetti" />
  <br />
  <sub>Each tap answers at once. Crossing the target triggers one celebration, never two.</sub>
</p>

## Why Counter

The things most worth doing (reading, training, studying, a new language) pay off long after the effort. Counter closes that gap: every contribution moves a ring, fires a small acknowledgement, and adds to a total you can look back on.

It is **progress-first, not streak-first**. You define what counts, targets are optional, and a missed day never erases what you have already earned.

## A look inside

| Dashboard | Counter | Five ways to count | Statistics |
|:---:|:---:|:---:|:---:|
| <img src="docs/media/dashboard.png" width="200" alt="Dashboard" /> | <img src="docs/media/counter.png" width="200" alt="Counter screen" /> | <img src="docs/media/counting-styles.png" width="200" alt="Counting styles" /> | <img src="docs/media/statistics.png" width="200" alt="Statistics" /> |
| **Timer** | **Today's tasks** | **History** | **Just complete it** |
| <img src="docs/media/timer.png" width="200" alt="Running timer" /> | <img src="docs/media/tasks.png" width="200" alt="Today's tasks" /> | <img src="docs/media/history.png" width="200" alt="History" /> | <img src="docs/media/just-complete.png" width="200" alt="Done-or-not Counter" /> |

<p align="center">
  <img src="docs/media/themes.png" width="820" alt="The Counter screen in six of the seven themes: Patina, Blueprint, Fig, Dawn, Tea and Ink" />
  <br />
  <sub>Seven themes. In each, the ring runs through a real change as it fills: copper weathers, tea steeps, a fig ripens.</sub>
</p>

## Features

**Count anything, your way**

- **Five counting styles.** One tap at a time, enter an amount, time it, in one go (your best single try counts) or just complete it.
- **Optional targets** over a day, a week, a month or a lifetime. Days follow your calendar; weeks and months start the day you created the Counter.
- **Amounts with context.** Add an optional note, and log for an earlier time when you forgot.

**Feedback that feels earned**

- **Every add is acknowledged.** The ring chases the new total while the number, particles, sound and haptics respond on the press itself.
- **One celebration per target.** Crossing the target dims the screen, counts up and bursts. The database decides the crossing, so rapid taps still celebrate exactly once.
- **Personal rewards.** Attach your own video or sound to a Counter, and it plays in that Counter's celebration. Sounds can be up to 10 minutes, and you can choose the part that plays.

**Timers that survive anything**

- **Start, stop, done.** A running session is stored as its start time, so it keeps counting through backgrounding, force-quits and restarts.
- **On the Lock Screen and in the Dynamic Island.** A Live Activity shows the running clock. It is updated on the device itself, with no push service.
- **Midnight-aware.** A session that runs past midnight is split between the two days.

**Plan the day**

- **Dashboard.** Your Counters at a glance, with the day's plan and your latest entry always at hand below them. Touch and hold a tile to drag your Counters into order.
- **Today's tasks.** A short list of numbers to reach. A task can follow a Counter or count on its own. Plan tomorrow or any later day, give a task several days with one total (like a book in a week), or mark it "Repeat every day", optionally until a set day. Repeat yesterday's list in full or pick a few tasks, and swipe left to delete.

**An honest record**

- **Undo instantly, correct anytime.** Edit or delete any entry, and fill in a forgotten day from the period strip or History.
- **History and statistics.** Browse every period, with charts, averages and best days, or scroll back through every entry in Recent activity. Totals are always recalculated from your raw entries, never stored separately.
- **Keep finished goals.** Completed and archived Counters keep their full history under Past Counters.

**Private by design**

- **No account, no backend, no analytics, no tracking.** Your data stays in SQLite on your iPhone.
- **Backup and restore** to a single file you own.
- **Gentle reminders.** Off by default. When on, a Counter reminds you only if nothing has been logged that day, at 8 PM unless you choose another time, and never more than five reminders a day across the app.

## Engineering highlights

- **Optimistic, serialized writes.** A press updates the number and animation immediately. Writes then queue into one SQLite transaction at a time, which owns the true total and the target crossing, and the screen reconciles quietly.
- **Derived, never duplicated.** Totals, periods, statistics and task progress are computed from raw entries. The schema (v13) is migrated in transactions from the original prototype's data, and the version only advances after success.
- **Smooth under pressure.** Animation runs on the UI thread with Reanimated worklets. Rapid tapping is tested to persist every tap across a restart.
- **Native where it matters.** The Live Activity uses a local Expo module plus an in-house config plugin, with no extra dependency, push token or network use.
- **Tested end to end.** 292 unit and component tests, 137 integration tests against real SQLite, and 27 Maestro journeys on the iOS simulator.

**Stack:** Expo Router · TanStack Query · Reanimated · expo-sqlite · expo-notifications · ActivityKit/WidgetKit

## Getting started

Requires macOS with Xcode and Node.js.

```bash
npm install
npm run ios            # Debug build on the iOS simulator
npm run ios:release    # Release build: use this to judge feel and performance
npm run verify         # typecheck, lint, format check, unit and SQLite integration tests
```

End-to-end journeys use [Maestro](https://maestro.mobile.dev) (Java 17+) against a booted simulator:

```bash
maestro test .maestro/
```

## Project structure

```text
app/            Expo Router routes
src/domain/     Pure product rules: periods, target crossing, statistics, reminders, backup format
src/data/       SQLite schema, migrations, write queue, repositories and queries
src/services/   Database and query providers, and the operations screens call
src/features/   Screens, including the protected Counter interaction
src/platform/   iOS services: audio, haptics, notifications, backup, Live Activity
src/shared/     Theme, shared components, formatting and hooks
modules/        Local native modules: Live Activity, sound waveform
targets/        Widget extension for the Lock Screen and Dynamic Island
.maestro/       End-to-end journeys
```

## Documentation

- [`docs/HANDOFF.md`](docs/HANDOFF.md): product and engineering specification, from philosophy to release criteria
- [`DECISIONS.md`](DECISIONS.md): product and technical decisions, with their reasoning
- [`IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md): how to run it and progress against the release criteria

## Status

Version 1 is feature-complete and passes its automated and simulator end-to-end suites. Validation on a physical iPhone and TestFlight distribution are in progress.
