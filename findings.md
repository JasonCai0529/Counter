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

## Design plan (frontend-design pass, 2026-10-11)
Brief pins palette + iOS system font + light mode (docs/04). Freedom spent on layout + one memorable element.

- Color: GROUND #F4F6F7 (screens), CARD #F3F7F2 (instrument tiles), SURFACE #DBDEDF (fields, tracks, separators), INK #1A5B3C (primary actions/links only), TEXT #000 (all copy), SUBTLE #66716B (secondary copy), DESTRUCTIVE #B3261E. Progress ramp (green→indigo OKLCH) is the ONLY saturated color, used for values/arcs/bars.
- Type: SF system. Scale: large title 34/800, question 28/800, section 20/700, counter-title 17/700, body 17/400, secondary 15/500, caption 13/600. Numbers: tabular, heavy. No all-caps labels, no tracked eyebrows; section headers sentence case.
- Memorable element: every Dashboard card is a *miniature of the Counter's own instrument* — the same 300° arc with the 60° opening, the value in its center, target in the mouth. Dashboard reads as a panel of gauges, not a list. Targetless tiles show no arc fill (no fake %); value dominates with a 7-bar recent-period strip at the base.
- Layout: Dashboard = left-aligned large title + date sentence; summary as one plain sentence of evidence ("3 of 5 Counters moved today. 12 entries.") not a stat-card row; two-column tile grid; Recent activity as an inset grouped list; Past Counters / Settings rows at the bottom. Counter screen centered (instrument), shell screens left-aligned.
  ```
  Counter                [Edit order] [+]
  Saturday, October 11
  3 of 5 moved today. 12 entries so far.
  ┌──────────┐ ┌──────────┐
  │ Gym      │ │ Study    │
  │  ◜ 2 ◝   │ │  ◜25 ◝   │
  │   / 3    │ │   /40    │
  └──────────┘ └──────────┘
  Recent activity
  │ Gym      +1 session   8:13 PM │
  Past Counters (2)  ›   Settings ›
  ```
- Principles: calm tonal surfaces, no drop shadows, separators are SURFACE hairlines; motion only answers actions (MICRO/CEREMONY untouched). Avoid prototype's "A · B" middle-dot joins and letter-spaced caps (keypad label).
- Review vs generic defaults: not cream/serif, not dark+acid, not broadsheet; avoided SaaS identical-card kit by giving summary (sentence), cards (instrument tiles), activity (grouped list) different forms; no eyebrow labels; no "→" on buttons; step indicator only in wizard (a real sequence) and onboarding pager.

## Dataviz check (Statistics chart)
- validate_palette on RAMP vs CARD #F3F7F2: lightness/chroma/contrast PASS (all ≥3:1); CVD + normal-vision adjacent separation FAIL — expected: RAMP is a continuous magnitude scale, not a categorical palette.
- Consequence: ramp color is never the sole carrier of meaning. Bar height = value; target attainment = dashed target line + text ("Reached"/hit counts); single series → no legend; direct labels only on current + best bars; press a bar for its value; History list is the table view.
