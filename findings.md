# Findings

## Environment
- Node v24.2.0, npm 11.6.2, Xcode 26.6, simulators: iPhone 15 / 15 Pro / SE 3rd gen available.
- Root folder is NOT a git repo. Counter/ has node_modules (307 pkgs) and a prebuilt ios/ dir.
- Prototype deps (SDK 57): expo ~57.0.18, RN 0.86.3, React 19.2.3, reanimated 4.5.1, worklets 0.10.1, svg 15.15.4, lottie ~7.3.8, expo-audio ~57.0.5, expo-video ~57.0.4, expo-sqlite ~57.0.2, expo-file-system ~57.0.7 (new File/Directory/Paths API), image-picker ~57.0.19, document-picker ~57.0.2, haptics ~57.0.2, TS ~6.0.3.

## Spec key points (condensed)
- Stack per 05: Expo Router stable Stack, expo-sqlite WAL+FK, TanStack Query, Reanimated, svg, lottie, haptics, expo-audio, expo-video, file-system, pickers, expo-notifications (local), expo-sqlite/kv-store prefs, Jest+jest-expo+RNTL.
- Routes: app/_layout, index, onboarding/index, counter/new, counter/[counterId]/{index,history,statistics,settings,reward,reminder,period/[periodKey]}, past, settings.
- Schema v4 (06): counters, entries, counter_rewards, counter_reminders + 3 indexes. user_version=4.
- Migration v3→v4: tasks→counters, blank title → "Untitled Counter", anchor epoch→local anchor_date, status active, preserve order (prototype lists newest first → sort_order by created_at DESC), entries add note/tz offset/created_at=logged_at, drop task_id NULL rows (log), global media → per-counter copies (best-effort), version advance only after success.
- Reward path: <documents>/counters/<id>/reward/<generated>. Limits: video ≤25MB ≤30s, audio ≤15s.
- Reminders: rolling 7-day one-off horizon, default 1200 min, max 5/day app-wide, aggregate same-time, no progress today ⇒ eligible, permission only when enabling.
- Backup: .counterbackup = zip(manifest.json, counter.db, rewards/<id>/<file>); SQLite backup API snapshot; restore replaces after validation + safety snapshot.
- Ceremony states: idle → entering → counting → targetMoment → message → reward? → dismissing → idle.
- Haptics vocabulary: progressPress, selection, targetReached, destructiveConfirmation.
- Prototype tuning decisions to KEEP: Medium haptic, 30 particles, ring pulse not number scale, count-up from 0 over 2.4s, 95% dark green scrim.
- Known prototype bug: target null → "null" string in edit form.
- Copy: calm, factual. Onboarding 3 screens: "Make progress feel like progress." / "You decide what counts." / "Every one counts."
