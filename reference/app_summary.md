# App Summary — Counter Reward Prototype

A guide for developers joining the project. It covers what the app is, what it's built with, how it behaves, and why the code looks the way it does.

> Written 2026-09-29 against the working tree on `main` (one commit, `ca5cfe7`, plus large uncommitted changes — most of `src/` is untracked). If something here disagrees with the code, trust the code.

---

## 1. What this app is

A **habit/tally counter app** for iOS/Android, built to test one question:

> **Does tapping the add button feel good — and does it still feel good on the fifteenth tap in a row?**

It started as a throwaway one-screen prototype (see `reward-prototype-spec.md`), covering the "reward layer": haptics, sound, animation and a celebration when you hit a goal. It has since grown into a small but real app:

- **Multiple counters ("tasks")**, each with a title, count mode, optional target, unit and a repeating period (daily / weekly / monthly).
- A **counter screen** with a large animated gauge, a tactile add button, particles, per-tap sounds that climb a musical scale, and a full **ceremony** when you cross the target.
- An optional **user-supplied reward clip** (video or audio) that plays at the end of the ceremony.
- **Period history**: a strip of recent periods plus a "past periods" sheet.
- Everything is stored locally in **SQLite**. There's no backend, no accounts and no network calls.

The spec is still the source of the core rules (trigger rule, MICRO/CEREMONY budgets, "restart, don't queue"). The code has gone past it in scope, and in a few places deliberately differs from it (see §9).

---

## 2. Tech stack

| Area | Library | Version | Used for |
|---|---|---|---|
| Framework | `expo` | ~57.0.18 (SDK 57) | App runtime, config, native modules |
| UI | `react-native` | 0.86.3 | Core UI |
| | `react` | 19.2.3 | |
| Language | `typescript` | ~6.0.3 | `strict: true`, extends `expo/tsconfig.base` |
| Animation | `react-native-reanimated` | 4.5.1 | **All** animation; UI-thread worklets, shared values, `useFrameCallback` |
| | `react-native-worklets` | 0.10.1 | Worklet runtime required by Reanimated 4 |
| Vector | `react-native-svg` | 15.15.4 | Progress ring, period-strip rings, back chevron |
| Lottie | `lottie-react-native` | ~7.3.8 | Ceremony burst only (`assets/burst.json`) |
| Haptics | `expo-haptics` | ~57.0.2 | Tap impact, selection ticks, success notification |
| Audio | `expo-audio` | ~57.0.5 | Click/bump/ceremony sounds; audio reward clip; duration probing |
| Video | `expo-video` | ~57.0.4 | Video reward clip |
| Storage | `expo-sqlite` | ~57.0.2 | Tasks, entries, reward-clip record |
| Files | `expo-file-system` | ~57.0.7 | Copy picked clips into app storage (new `File`/`Directory`/`Paths` API) |
| Pickers | `expo-image-picker` | ~57.0.19 | Choose a video from the photo library |
| | `expo-document-picker` | ~57.0.2 | Choose an audio file |
| Misc | `expo-status-bar` | ~57.0.1 | |

**No** router library, state manager, UI kit, test framework, linter or formatter is installed.

> **Important (from `AGENTS.md`/`CLAUDE.md`):** Expo has changed. Read the versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing code. APIs like `expo-file-system`'s `File`/`Directory` and `expo-audio`/`expo-video` differ from older tutorials.

---

## 3. Running it

```bash
npm install
npm run ios        # expo run:ios  — builds a native dev client
npm run android    # expo run:android
npm start          # expo start (Metro) once a dev client is installed
```

- The `scripts` use `expo run:*`, which means **native builds (dev client)**, not Expo Go. `/ios` is generated (prebuild) and gitignored. `/android` hasn't been generated yet.
- Config plugins in `app.json`: `expo-sqlite`, `expo-audio`, `expo-video`, `expo-image-picker` (with a photos-permission string). If you change plugins, re-run prebuild.
- Bundle ID / package: `com.jason.counterproto`. Portrait only, light UI only.
- **Test feel on a physical device with a release build.** Dev-mode RN is slow enough that good animations look broken (spec requirement). iOS: `npx expo run:ios --configuration Release --device`.
- The app is iOS-first. Several comments deal with AVAudioSession/AVPlayerLayer behaviour. Android works in principle but has had less attention.

---

## 4. Project layout

```
index.ts                  registerRootComponent(App)
App.tsx                   Root: hand-rolled 3-route navigator + task list state
app.json / package.json   Expo config / deps
reward-prototype-spec.md  Original design spec (core rules still apply)
AGENTS.md, CLAUDE.md      Agent instructions (read Expo v57 docs)
assets/
  burst.json              Lottie burst used by the ceremony
  tap-down.wav, tap-up.wav  Button press / release clicks
  bump.wav                Pitched "tally moved" note (sample is a D5)
  ceremony.wav            Ceremony chime
  Linkedin Career Celebration Reaction Recreated.json   ⚠ unreferenced Lottie
  icon/splash/android-icon-*.png, favicon.png
src/
  ── screens ──
  HomeScreen.tsx          Counter list + "Ceremony" media settings + "New task"
  SetupScreen.tsx         5-step create wizard / all-fields edit form / delete
  CounterScreen.tsx       The main event (~1200 lines): gauge, button, MICRO, CEREMONY
  ── counter-screen parts ──
  AddButton.tsx           Tactile "shutter release" button
  AnimatedNumber.tsx      UI-thread-driven number (TextInput + animatedProps)
  ProgressRing.tsx        SVG gauge w/ gradient ramp, ticks, pulse; exports colour ramps
  Particles.tsx           Pre-mounted 30-particle burst
  CeremonyMessage.tsx     Word-by-word cascading message
  CeremonyReel.tsx        Video reward: grows out of the card to screen centre
  CeremonyMediaOverlay.tsx Audio reward modal (also contains an unused video variant)
  PeriodStrip.tsx         Row of mini rings for recent periods (current one live)
  PeriodHistory.tsx       Bottom sheet of past periods
  MediaSection.tsx        Home-screen card to pick/replace/remove the reward clip
  useSwipeBack.ts         iOS-style left-edge swipe-back gesture
  ── logic / data ──
  db.ts                   SQLite: schema migrations, write queue, all queries
  period.ts               Anchored daily/weekly/monthly window maths + labels
  task.ts                 Task / TaskDraft / TaskSummary types, displayTitle
  media.ts                Pick, validate, copy and load the reward clip
  media.types.ts          CeremonyMedia type
  sounds.ts               useSounds() voice pools, audio-mode handling, hold flag
  messages.ts             Static encouragement strings, randomMessage()
  theme.ts                Colour tokens
```

---

## 5. Architecture

### 5.1 Navigation (`App.tsx`)
There's no router. `App` holds a discriminated-union `route` state:

```ts
{ name: "home" } | { name: "setup"; editing?: Task } | { name: "counter"; task: Task }
```

- Exactly one screen renders at a time, and every back path goes home.
- `App` owns the task list (`TaskSummary[]`) and the current reward clip. It re-reads both **every time home is shown**, because totals change while a counter is open.
- `SetupScreen` is keyed on `editing?.id ?? "new"` and `CounterScreen` on `task.id`. Switching task **remounts** the screen, which resets all shared values and timers without manual cleanup.
- Create → goes straight to the new counter. Edit/save → goes to that counter. Delete → goes home.
- Screens get a left-edge swipe-back from `useSwipeBack` (a PanResponder plus a Reanimated translate), because there's no native stack.

### 5.2 Threads: UI vs JS
The central performance rule: **the tap path does no JS-thread animation work and mounts nothing.**
- Everything that moves is a Reanimated shared value animated on the UI thread.
- The on-screen number is an `AnimatedNumber`: a non-editable `TextInput` whose `text` prop is set by a worklet, because `<Text>` children can't be animated.
- Particles, message words and the Lottie view are **mounted once** and reused.
- The SQLite write runs in the background. The animation reacts straight away to a **JS-side mirror** of the total (`totalRef`) and never waits for the database.

### 5.3 State placement
- Persistent state is in SQLite.
- Screen state is mostly `useRef` (mirrors, flags, timer lists) plus shared values. Only coarse UI toggles use `useState`: ceremony active, keypad open, reward, history open.
- There's no global store. The only module-level mutable state is the DB promise and write queue in `db.ts` and the `held` flag in `sounds.ts`.

---

## 6. Data model (`src/db.ts`)

Database file: `reward-proto.db` (WAL mode). The schema version is tracked with `PRAGMA user_version`, and migrations run in sequence on first open.

```sql
-- v3 (current)
CREATE TABLE tasks (
  id         TEXT PRIMARY KEY,           -- `${Date.now().toString(36)}-${random}`
  title      TEXT    NOT NULL,           -- may be '' (shown as "Untitled counter")
  mode       TEXT    NOT NULL,           -- 'tap' | 'amount'
  target     REAL,                       -- NULL = no goal, never a ceremony
  unit       TEXT    NOT NULL,           -- may be ''
  period     TEXT    NOT NULL DEFAULT 'daily',  -- 'daily'|'weekly'|'monthly'
  anchor     INTEGER NOT NULL,           -- ms epoch; when period #0 began
  created_at INTEGER NOT NULL
);

CREATE TABLE entries (
  id         TEXT PRIMARY KEY,
  task_id    TEXT,                       -- NULL for pre-v1 rows (ignored)
  value      REAL NOT NULL,
  logged_at  INTEGER NOT NULL,           -- ms epoch; period membership uses this
  local_date TEXT NOT NULL               -- 'YYYY-MM-DD' (informational)
);
CREATE INDEX idx_entries_task ON entries(task_id);

CREATE TABLE media (
  id          INTEGER PRIMARY KEY CHECK (id = 1),  -- at most one row, enforced
  kind        TEXT NOT NULL,             -- 'video' | 'audio'
  uri         TEXT NOT NULL,             -- inside <documents>/ceremony/
  name        TEXT NOT NULL,
  bytes       INTEGER NOT NULL,
  duration_ms INTEGER,
  added_at    INTEGER NOT NULL
);
```

Migration history:
- **v0 → v1:** add `tasks`, add `entries.task_id` (via `ALTER` if missing).
- **v1 → v2:** add the single-row `media` table.
- **v2 → v3:** rebuild `tasks` so `target` can be NULL. Add `period` (default `daily`) and `anchor` (backfilled from `created_at`).

When adding v4, follow the same pattern: bump `user_version` at the end of each step and chain to the next.

### Write serialization
All DB functions go through `serialize()`, a promise-chain queue. It stops two fast taps from both reading the same `before` and both claiming the target crossing.

### Key functions
| Function | What it does |
|---|---|
| `listTasks()` | All tasks (newest first) plus the total in each one's **current** window. Uses one entries query bounded by the earliest window, not N+1 queries. |
| `createTask(draft)` | Inserts; `anchor = now`. |
| `updateTask(task)` | Updates fields; **never changes `anchor`**, so an edit doesn't restart the period. |
| `deleteTask(id)` | Deletes entries and the task in one transaction. |
| `getTotal(taskId)` | SUM of entries in the current window. |
| `addEntry(taskId, value)` | In one transaction: reads `before` in the current window, inserts, returns `{before, after, ceremony}`. |
| `listPeriods(taskId, limit=30)` | Past periods **that have entries**, newest first, current excluded. Used by the history sheet. |
| `recentPeriods(taskId, count)` | The last *count* periods **contiguously**, oldest first, current included (zeros kept). Used by the strip. |
| `resetPeriod(taskId)` | Debug: deletes the current window's entries only. |
| `getMedia / setMedia / clearMedia` | Single-row upsert on `id = 1`. |

**Periods are never stored.** A new period reads as zero because queries are windowed by `logged_at`. Nothing is deleted when a period rolls over.

---

## 7. Periods (`src/period.ts`)

Periods are **anchored to when the counter was created**, not to calendar weeks or months:
- **Daily:** local midnight to local midnight.
- **Weekly:** 7-day blocks starting on the creation day ("seven days from today, then the next seven").
- **Monthly:** same day-of-month each month, **clamped** in short months (a counter started on the 31st runs to Feb 28/29, not into March).

Details that matter:
- Day arithmetic uses the `Date` API, not `+86_400_000`, so boundaries stay on local midnight across DST changes.
- `indexFor(anchor, period, t)` gives the period number (0 = the first one). `boundsFor(anchor, period, i)` gives `{start (inclusive), end (exclusive), index}`. `windowFor` combines the two.
- Formatting helpers: `windowRange` ("Sep 23" / "Sep 23 – Sep 29"), `windowLeft` ("5 hours left"), `PERIOD_THIS` ("Today" / "This week" / "This month"), `PERIOD_LABEL`.
- `CounterScreen` checks every 30 s whether the window index changed, so a screen left open across midnight rolls over to the new period and reloads its total from the DB.

---

## 8. How the app behaves (user-facing)

### 8.1 Home
- A "Counters" heading, a summary line ("3 counters · 1 complete this period"), then a row per task. Each row shows the title (or an italic "Untitled counter"), "`total` of `target` `unit`", a progress bar coloured from the gauge ramp, the period range and the time left. A completed row gets a green border.
- Tap a row to open the counter. Its own **Edit** button opens the edit form.
- The **Ceremony** section holds the reward-clip card (`MediaSection`): choose or change a video, choose or change a sound, or remove. Limits are shown. Rejections give the measured value and the limit.
- The pinned **New task** button is outside the scroll view.

### 8.2 Setup (create / edit)
- **Create** is a 5-step wizard with one question per screen: title → mode (`tap` or `amount`) → target (default 20; blank = no target, so no ceremony) → unit → period. Nothing is required: "Continue" turns into "Skip" when the field is empty. The only invalid state is a target that doesn't parse. The last step says "Start counting".
- **Edit** shows all fields at once, with "Save changes" and a two-tap **Delete counter** ("Tap again to delete this counter and its history").
- Swiping from the left edge goes back one step, or leaves the screen on step 0 and in edit mode.

### 8.3 Counter screen (top to bottom)
1. Header: back chevron, centred title, **Edit**.
2. **Card with the progress ring:** a 300° arc with a 60° opening at the bottom. The ramp runs from green to indigo in 72 flat segments, revealed by an animated dash mask, so the colour at any point stays fixed while the fill grows. There are 11 tick marks (12 sections). The big number sits in the middle, coloured by its own position on the ramp, with the unit below it and the target value in the arc's opening.
3. Ceremony message area (hidden until a ceremony).
4. **Add button:** `+1` in tap mode, `+` in amount mode. It sits slightly overlapping the card.
5. **Period strip:** 7 recent days, or 6 weeks/months, as mini rings. A light disc inside means the target was hit. The rightmost (current) ring is live and fills as you tap.
6. Period line ("Today · Sep 29" / "5 hours left · past periods"). Tapping it opens the **Past periods** sheet: hit count and per-period bars.
7. **Debug row:** `Force ceremony` (replays the full ceremony) and `Reset period` (clears this period's entries).

Amount mode: press the button → a modal decimal keypad opens → **Add** submits (zero and non-numbers are ignored).

### 8.4 MICRO — every ordinary add
On press-in, in this order:
1. `Haptics.impactAsync(Medium)` fires first.
2. The **press click** (`tap-down.wav`). In tap mode it plays on press-in; in amount mode the click plays on the keypad's Add button instead.
3. The button face drops 6 px over 60 ms and **stays down while held**. On release it springs back and plays `tap-up.wav` (quieter).
4. The **bump note** (`bump.wav`) plays when the value changes, pitched along a **major pentatonic scale** (0, 2, 4, 7, 9, 12 semitones) by progress toward the target. A run toward the goal climbs the scale, and the tap that completes the target is the top note. Without a target it stays on the root note.
5. The number updates **on the same frame** (from `totalRef`, not the DB).
6. **The ring doesn't restart an animation per tap.** A per-frame spring integrator (`useFrameCallback`, ω=15, ζ=0.85) chases the true count, so a fast run keeps its momentum. A second oscillator (ω=38, ζ=0.55) gives the arc a **scale pulse**: each tap adds velocity, capped so fast tapping can't wind it up. The number itself doesn't scale.
7. **Particles:** 30 pre-mounted coloured discs burst upward from the button with gravity, driven by one shared value. Setting `burst = 0` then `withTiming(1)` restarts the burst instead of queuing it.
8. The SQLite write runs in the background. When it resolves, the total is only reconciled if no other writes are still pending, otherwise the number could step backwards.

### 8.5 CEREMONY — crossing the target
The trigger rule is computed **inside the insert transaction**:

```
before = SUM(entries in current period)
after  = before + value
ceremony = target != null && before < target && after >= target
```

It fires on the **crossing**, not while you're above the target, so the next add goes back to MICRO. The target is measured per period, so hitting it last week doesn't block this week's ceremony.

**Prediction:** `onAdd` predicts the crossing from the JS mirror and **holds the number still** (no MICRO) so the ceremony can take over the display. If the DB later says it wasn't a crossing, the held display updates and a MICRO fires.

Timeline (no reward clip):

| t (ms) | Event |
|---|---|
| 0 | Scrim fades to 95% of a near-black green (`SCRIM`) over 220 ms. The card springs to 1.06×. |
| 220 → 2620 | **Count-up from 0** (deliberately not from `before`) to the total, ease-out cubic. The ring is driven on the same curve and the per-frame chase pauses. The number's colour moves along the whole ramp. |
| `crossAt` | The frame where the number passes the target, computed by inverting the ease-out cubic. Success haptic + `ceremony.wav` + **Lottie burst**. |
| crossAt + 500 | Random message (`messages.ts`) cascades in word by word (720 ms, slight overshoot). |
| settled + 2000 | Auto-dismiss. Tapping anywhere dismisses sooner. |

Dismiss: restores the audio mode, flips the card back, lifts the scrim, fades the message, hands the ring back to the chase at the real total, and resets the Lottie.

**Reduce Motion** (`AccessibilityInfo`): skips straight to the end state (full scrim, final number, message visible) with haptic and sound, then dismisses or shows the reward clip.

**Force ceremony** runs the same path with `after = target` (or `max(1, total)` if there's no target).

### 8.6 Reward clip (optional, set on Home)
- **Video** (≤ 25 MB, ≤ 30 s), from the photo library. After the message: the card **flips** (rotateY spring) to a dark back panel, and the video (`CeremonyReel`) grows out of the card's position to screen centre (it's measured with `measureInWindow`, not guessed). The **ceremony chime is skipped** because the video has its own sound. The ceremony ends when the clip ends, on tap, or on a backstop timer (duration + 1.8 s).
- **Audio** (≤ 15 s), from the document picker. After the message, a full-screen modal (`CeremonyMediaOverlay` → `AudioReward`) shows the file name, a progress bar, repeating confetti bursts and "Tap to skip". It enters and exits on a single arc. Backstop: duration + 1.5 s.
- Picked files are **copied** into `<documents>/ceremony/clip.<ext>`, because picker cache URIs can be purged. Only one clip is kept; the directory is cleared before each copy. The size limit is checked again against the copy on disk. Audio duration is found by loading a throwaway `AudioPlayer`. `loadMedia()` drops the DB record if the file has disappeared.

---

## 9. Hard-won rules (read before changing things)

These come from bugs already hit. They're documented in comments at the relevant places.

**Animation / rendering**
- Never mount or unmount anything per tap. Reuse pre-mounted nodes and drive them with shared values.
- "Restart, don't queue": set the shared value to 0 and then to `withTiming(...)`.
- Plain JS functions can't be called inside worklets (it crashes). For example, `rampAt` is plain JS, so worklets use `interpolateColor(p, RAMP_STOPS, RAMP)`.
- React Native has **no `preserve-3d`**. Each card face carries its own `perspective` and `rotateY`. Transform arrays replace each other rather than merging, so the card's scale lives in the same style as its rotation.
- **Never put a native video surface (`VideoView`/AVPlayerLayer) inside a 3D transform, and never animate its width or height.** It freezes on a real device. Only translate or scale it. That's why `CeremonyReel` is a sibling of the card, not its back face.
- `react-native-svg` `<Defs>` ids share a global registry. Use a unique mask id per instance (`useId`), or remounts break the mask.
- Clamp the frame `dt` (48 ms) in the integrator so returning from the background doesn't throw the arc forward.

**Audio (iOS AVAudioSession)**
- `applyAudioMode()` sets `playsInSilentMode: false` and `interruptionMode: "mixWithOthers"`: UI sounds obey the ringer switch and don't interrupt the user's music.
- `expo-video` switches the session to `.playback` (which ignores the ringer) and never switches it back. `applyAudioMode()` is re-applied before each ceremony, on dismiss, and when `CeremonyReel` unmounts.
- expo-audio releases the session about 1 s after a player stops, and iOS then **pauses the other players**, including the video. So while a video reward is on screen, `holdSounds(true)` mutes all UI sounds, and the ceremony chime is skipped when a video follows.
- `AudioPlayer.currentTime` has no setter. Rewind with `seekTo(0).then(play)`.
- Each sound type has 3 voices rotated round-robin, so tails overlap instead of cutting each other off. `shouldCorrectPitch = false` on the bump voices makes the rate change shift the pitch. The native rate is capped at 2.0, i.e. one octave.

**Video playback**
- `play()` sent while the player is `loading` is ignored, and an early `statusChange` can be missed. `CeremonyReel` polls `status` every 150 ms until `playing` (gives up after 6 s).

**Data**
- Serialize every DB call through the queue.
- Never change `anchor` on edit.
- Reconcile the JS mirror only when `pendingWrites === 0`.

---

## 10. Design system (`src/theme.ts`, `ProgressRing.tsx`, `AddButton.tsx`)

- **Palette:** `GROUND #F4F6F7` (background), `SURFACE #DBDEDF` (fills/borders), `INK #1A5B3C` (the single accent: primary buttons, links), `TEXT #000`, `SUBTLE #66716B` (secondary text, ≥ 4.5:1), `MUTED #939899` (placeholders only; it fails as a text colour), `SCRIM #082015` at 0.95, `MEDIA_SCRIM #080B09`, `CARD #f3f7f2`, destructive `#B3261E`.
- Rule from the comments: **copy is black; only number values carry colour.**
- **Progress ramp:** 7 stops generated in OKLCH along a green → indigo hue path (avoiding yellow/olive). `RAMP` is used for fills, `TEXT_RAMP` is a darker variant (≥ 3.5:1 on the card) for the number, and `AddButton` has `FACE_RAMP`/`BASE_RAMP` with lightness dropped in OKLCH. The home bars, history bars, strip rings, button and gauge all use the same ramp, so a given progress level is the same colour everywhere.
- Typography: system font, heavy weights, `tabular-nums` on all figures. The big number is 78 pt / 800 at a fixed width, so changing digits doesn't cause reflow.
- Accessibility: 44 pt hit targets, `accessibilityRole`/`Label` on controls, Reduce Motion respected, contrast ratios noted in comments.

---

## 11. Code conventions

- Function components and hooks only. `StyleSheet.create` sits at the bottom of each file.
- Tuning constants are `SCREAMING_CASE` at the top of each file, usually with a comment explaining **why** the value was chosen. Keep that habit: most of the comments explain feel decisions or platform bugs.
- Errors are `console.warn`ed and swallowed. There's no error UI apart from `MediaSection`'s pick errors.
- Mixed quote style (`db.ts`, `AnimatedNumber.tsx` and `messages.ts` use single quotes; the rest use double). There's no formatter config.
- No tests. Verification is manual on a device.

---

## 12. Known issues, loose ends and differences from the spec

- **Editing a counter with no target:** `SetupScreen` sets the initial field with `String(initial.target)`, which becomes the text `"null"` when the target is `null`. That doesn't parse, so **Save is disabled** until the field is cleared by hand. Fix: `initial?.target != null ? String(initial.target) : ""`.
- `CeremonyMediaOverlay.tsx` still contains a `VideoReward` variant, but `CounterScreen` only renders the overlay for audio (video uses `CeremonyReel`), so that code is currently dead.
- `assets/Linkedin Career Celebration Reaction Recreated.json` isn't referenced anywhere. It's probably a candidate replacement for `burst.json`.
- Leftover comment cruft: a duplicated doc comment in `CeremonyReel.tsx`, an orphaned comment above `held` in `sounds.ts`, a duplicated line in `dismiss()`, and the `Particles` comment says "ten nodes" when there are 30.
- **Deliberate differences from the spec:** tap haptic is `Medium` (spec: `Light`). There are 30 large particles (spec: 8–12 small). The number doesn't scale on tap; the ring pulses instead. The ceremony counts up from **0**, not from `before`. The dim is a dark green at 95% (spec: 40% black), because white text wasn't readable on the lighter version. The count-up takes 2.4 s (spec: ~1.2 s). These were tuning decisions; check with the team before "fixing" them back to the spec.
- The `local_date` column is written but never read.
- `Dimensions.get("window")` is read at module load in several files, so rotation and split view aren't handled (the app is portrait-only).
- Only one global reward clip, shared by all counters.
- No data export or backup. Deleting the app deletes everything.
- Most of the project isn't committed yet (`src/`, the assets, `package-lock.json`).

---

## 13. Where to start

1. Read `reward-prototype-spec.md` (5 minutes). It explains the purpose and the performance budget.
2. Read `src/db.ts` → `addEntry`, then `src/CounterScreen.tsx` → `onAdd`, `fireMicro`, `runCeremony`, `dismiss`. That covers the heart of the app.
3. Run a release build on a phone, create a tap counter with target 10, and tap it quickly 15 times. That's the test the whole app is built around. Use **Force ceremony** and **Reset period** while tuning.
4. When tuning feel, change the constants at the top of `CounterScreen.tsx`, `sounds.ts`, `Particles.tsx` and `AddButton.tsx`, and keep the "why" comments up to date.
