# 03 — UX and Interaction Design

## North star

> **Calm at rest, expressive when progress happens.**

The interface should be quiet and information-focused until the user acts. Recording progress introduces motion, color, sound, haptics, and particles. Reaching a target temporarily escalates into CEREMONY, then the app becomes quiet again.

## Information architecture

```text
Onboarding
Dashboard
├── Create Counter
├── Counter
│   ├── History
│   │   └── Period Detail / Entries
│   ├── Statistics
│   └── Counter Settings
│       ├── Reward
│       └── Reminder
├── Past Counters
└── App Settings
```

The Dashboard is the default root. The Counter is the primary interaction surface.

## Navigation

Use a shallow stack-first model. Avoid a permanent bottom-tab hierarchy unless later evidence shows it improves navigation. Dashboard is primary; Past Counters and Settings are secondary destinations.

## Dashboard

Dashboard answers:

1. What am I currently working on?
2. How am I doing across those pursuits?
3. Which Counter do I want to update?

Recommended content groups:

```text
Header
Overall progress summary
Active Counter collection
Recent Activity
Secondary navigation
```

The header has one action, creating a Counter. Secondary navigation is a bar: Edit order (with two or more Counters), Past Counters and Settings (D-060).

The header and a group at the bottom (Today's tasks, Recent activity and the bar) stay in place; only the Counters between them scroll (D-061).

### Overall summary

Use cross-Counter metrics that share meaning:

- 5 Active Counters;
- 3 progressed today;
- 12 progress entries today;
- 2 current targets reached.

Do not add calories + minutes + sessions into a fake overall progress number.

### Counter collection

Avoid a visually monotonous long list. Use a well-designed card/group layout that remains readable as the number of Counters grows.

Counter card priorities:

1. title;
2. current value;
3. target relationship;
4. unit;
5. period context;
6. compact progress visualization.

Targetless cards emphasize the accumulated value rather than inventing a percentage.

### Manual ordering

Provide an explicit Reorder/Edit mode. Normal Counter cards open the Counter. Drag behavior should not be permanently active.

### Recent activity

One row on the Dashboard with the latest entry. It opens a screen listing entries under a heading per day, loading more as the user scrolls (D-059):

```text
Gym               +1 session        8:13 PM
Study              +25 questions     6:40 PM
Snooker Practice   +60 min           3:15 PM
```

This is not a replacement for History.

## Dashboard empty state

Do not show meaningless zero analytics. Lead directly to creating the first Counter.

## Counter creation

Preserve the one-question-at-a-time wizard.

1. What are you making progress on? — required title.
2. How do you want to count? — Tap / Amount.
3. Do you have a target? — optional.
4. What does the number represent? — optional unit.
5. How should progress be measured? — Daily / Weekly / Monthly / Lifetime.

Finish with **Start Counting** or **Create Counter**, then open the new Counter directly.

Do not add reward/reminder configuration into this flow. Introduce them contextually later.

## Counter screen

The Counter screen is not a statistics dashboard. Its first responsibility is recording progress; its second is understanding current progress.

Recommended hierarchy:

```text
Header
Primary progress stage/ring
Current value / unit / target
Add interaction
Recent-period mini rings
Current period context
History / Statistics entry points
```

### Header

Back, Counter title, Settings/menu.

### Main progress stage

Keep the prototype's large circular visual identity.

With target: ring maps to progress toward target.

Without target: never fabricate a completion percentage. The center value remains dominant and the surrounding treatment should be non-percentage-based.

### Tap Add

Prominent `+1` physical control. A successful press produces immediate MICRO response and supports rapid repeated taps.

### Immediate Undo

After a tap, display an unobtrusive temporary Undo action such as a lightweight action bar. Continued tapping must remain possible.

### Amount Add

Tap `+` to open a compact sheet:

```text
Add Progress

      60
    minutes

Note (optional)
[ Long-pot practice ]

[ Add Progress ]

More Options
```

`More Options` reveals Date & Time for retrospective logging.

## MICRO

MICRO communicates: **That counted.**

It should remain immediate, tactile, short, repeatable, and non-blocking. Preserve the existing composition: button response, haptic, sound, number, ring, particles, progress-dependent tone.

## CEREMONY

Triggered by genuine target crossing. Preserve the prototype as the baseline and improve conservatively.

Conceptual sequence:

```text
target crossing
→ visual transition
→ count-up
→ target moment
→ haptic/sound/burst
→ short message
→ optional personal reward
→ return to Counter
```

The user can dismiss extended reward content. Reduce Motion shortens motion while preserving meaning.

## Recent periods

Keep mini rings for fast temporal context. Current period must be clearly identifiable. Daily, weekly, and monthly variants adapt to the period.

## History

History answers: **What actually happened?**

### Repeating Counters

Start with period summaries. Tap a period to inspect entries.

```text
Sep 23–29   38 / 40 questions
Sep 16–22   41 / 40 questions
Sep 9–15    24 / 40 questions
```

Zero-activity periods may appear neutrally.

### Period detail

Group entries by date. Tap entries may appear as `+1`; Amount entries show amount, time, and optional note. Historical deletion lives here.

### Lifetime

Chronological history, grouped by natural date sections and paginated. Do not invent repeating periods.

## Statistics

Statistics answers: **What has all of this activity become?**

Suggested sections:

- current progress;
- lifetime summary;
- participation/active days;
- progress over time;
- target performance.

Potential metrics:

- lifetime progress;
- tracking since;
- entry count;
- active days;
- average completed period;
- best period;
- targets reached;
- target-hit rate.

Use a simple bar chart for comparable historical periods. Add a subtle target line when meaningful. Avoid decorative charts.

## Reward settings

Located under Counter Settings → Reward.

User can choose, preview, replace, or remove one audio/video reward. Configuration should not block Counter creation.

## Counter settings

Contains:

- title;
- mode;
- target;
- unit;
- period;
- reminder;
- reward;
- archive;
- mark complete;
- delete.

Mode is visibly locked once history exists.

Period change confirmation must say that historical grouping/statistics may change while raw progress remains.

Unit change confirmation must say existing numerical values are not converted.

## Past Counters

One secondary destination:

```text
Past Counters
[ Completed ] [ Archived ]
```

Completed/Archived Counters remain readable and valuable, not grayed-out dead objects. Provide Reopen/Restore actions.

## Reminders

Counter Settings → Reminder.

Default Off. When enabled:

```text
Reminder
8:00 PM
Remind me if nothing has been recorded today.
```

Request notification permission only after enabling. If denied, explain how to change it in iOS Settings without blocking Counter use.

## Onboarding

Approximately three screens:

1. **Make progress feel like progress.**
2. **You decide what counts.**
3. **Every one counts.**

Then `Create Your First Counter`.

No account, categories, questionnaire, or permission request.

## Loading, error, and empty states

Never show `0` when the true state is `loading`. Keep loading quiet. Error messaging should be proportional to consequence. A progress write failure must be clearly surfaced because data truth is affected.

## Accessibility

- VoiceOver labels describe meaning, not icons.
- Announce numerical context (`7 of 10 sessions this week`).
- Reduce Motion preserves semantics.
- Critical state is not communicated by color or sound alone.
- Support Dynamic Type with adaptive layouts.
- Important controls meet iOS touch-target expectations.

## Copy style

Calm, concise, factual, lightly encouraging.

Prefer:

> Another one recorded.

Avoid:

> AMAZING! YOU'RE CRUSHING IT! 🔥🔥🔥

Prefer:

> 18 active days this month.

Avoid:

> You missed 13 days.

## Final UX rule

When evaluating a screen or interaction, ask:

> **Does this make it easier to record, understand, or appreciate real progress?**
