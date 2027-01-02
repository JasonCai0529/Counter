# 04 — Design System

## Design character

> **Calm at rest. Expressive in response.**

At rest: quiet, stable, clear, mature. During progress: motion, progress color, haptic, sound, particles. During target achievement: CEREMONY.

## Existing palette baseline

```text
GROUND       #F4F6F7
SURFACE      #DBDEDF
INK          #1A5B3C
TEXT         #000000
SUBTLE       #66716B
MUTED        #939899
SCRIM        #082015
MEDIA_SCRIM  #080B09
CARD         #F3F7F2
DESTRUCTIVE  #B3261E
```

Use semantic tokens rather than component-local hard-coded colors.

Recommended semantic groups:

```text
color.background
color.surface
color.card
color.border
color.textPrimary
color.textSecondary
color.textMuted
color.accent
color.destructive
color.scrim
progress.track
progress.ramp
progress.textRamp
progress.buttonFaceRamp
progress.buttonBaseRamp
```

## Progress carries color

The progress value itself is the primary colored subject. Preserve the green→indigo OKLCH ramp as the default (Original) theme and use a consistent progress fraction across:

- main ring;
- mini rings;
- Dashboard bars/cards;
- historical chart bars where appropriate;
- Add button;
- progress number.

Do not use unrelated decorative color everywhere.

## Themes

The user picks a colour theme in Settings → Theme (D-062): Original (the palette above, the default), Patina, Blueprint, Fig, Dawn, Tea and Ink. Each one is a real change, from an empty ring to a full one, on a ground of its own. Each is a full set of the semantic tokens and progress ramps; Original's values are unchanged.

- Raw colours live in `src/shared/theme/palettes.ts`; `theme.ts` derives the rest (borders, pressed and sheet tints) so every theme follows the same rules.
- Components read colour with `useTheme()` or `createStyles(theme => …)`, never as hex values. Inside worklets, use the ramps from `useTheme()`.
- The non-default themes were generated in OKLCH from a few key colours along their change. `src/shared/theme/__tests__/themes.test.ts` checks every theme: secondary and accent text ≥ 4.5:1, the Add button label ≥ 4.5:1 on every face colour, ring fills ≥ 3:1 on white, and a ramp that only deepens or only brightens. Coloured grounds also need progress text ≥ 4.5:1 and rings ≥ 3:1 on the ground itself.
- Fixed in every theme: black body text, the destructive red, the note banner, the Add button's label, celebration confetti, and the app icon, launch screen, intro dial and Live Activity.

## Typography

Use the iOS system typeface.

Semantic roles:

- Display Number;
- Page Title;
- Section Title;
- Counter Title;
- Body;
- Button Label;
- Secondary;
- Caption.

Important numerical values should use tabular figures. Main Counter number baseline: ~72–80 pt, heavy/800; existing ~78/800 is the starting point.

## Spacing

Use a consistent scale:

```text
4 8 12 16 20 24 32 40 48 64
```

Typical screen horizontal padding begins around 20 pt. Typical card padding 16–24 pt.

## Radius / surfaces

- 8–10 pt: small fields/chips.
- 12–16 pt: standard controls.
- 18–24 pt: cards/sheets.
- Fully rounded only when a pill is semantically appropriate.

Prefer tonal separation and whitespace before heavy borders/shadows. Heavy floating-card elevation is not part of the visual language.

## Dashboard

Use clear grouped regions rather than making every item another nested card. Summary remains compact; Counter cards remain the main interactive content.

## Counter card priority

1. title;
2. current value;
3. target relationship;
4. period;
5. visualization.

Avoid many tiny controls on each card.

## Main progress ring

Preserve the signature ~300° arc with ~60° opening and subtle ticks. It should feel closer to a physical instrument than a generic fitness ring.

Targetless Counters must not imply a percentage. Use a restrained framing/accumulation treatment while keeping the value dominant.

## Add button

Signature physical control with face + base/depth. Existing baseline is ~6 pt press travel and ~60 ms down response. Keep the button much larger than minimum touch target requirements.

Add-button color may track current progress using the same progress ramp.

## Amount entry

The number dominates. Note and advanced date/time stay visually secondary. Keep the default sheet compact.

## Charts

Prefer simple SVG-based bar charts. Minimal axes and legends. Avoid 3D charts, meaningless gradients, or a charting library unless requirements outgrow the focused internal components.

## Motion roles

1. physical response;
2. progress communication;
3. navigation continuity;
4. celebration.

Every animation should serve at least one.

### MICRO

Coordinate button compression, number change, ring movement/pulse, progress color, particles, haptic, and sound as one event.

### Ring motion

Use a continuous chasing response rather than a new queued animation per tap.

### Particles

Reuse/pre-mount; do not mount/unmount per tap. Restart, don't queue. Particles are a small energy burst, not full confetti.

### CEREMONY

Use the existing dark green scrim, count-up, target moment, short message, and optional reward as the baseline. Keep target moment tightly synchronized across visual/haptic/audio channels.

## Haptics

Small semantic vocabulary:

```text
progressPress()
selection()
targetReached()
destructiveConfirmation()
```

Existing medium impact for Add remains the starting point and should be tuned on physical hardware.

## Sound

Sounds belong primarily to progress, not general navigation.

Roles:

- tap-down;
- tap-up;
- progress bump;
- ceremony;
- reward media.

Preserve the progress-dependent pitch concept (major pentatonic baseline) for targeted Counters. Targetless Counters should use a stable non-percentage sound model.

Respect iPhone audio expectations and avoid unexpectedly interrupting external music for ordinary feedback.

## Reward media

Reward transition should feel like part of CEREMONY. Preserve the known native-video constraint: do not place native video inside unsupported 3D transforms; position/scale a sibling surface instead unless later SDK/device validation proves otherwise.

## Accessibility

- 44×44 pt minimum touch target where practical.
- VoiceOver describes action and context.
- Color never carries critical meaning alone.
- Critical feedback works without sound.
- Reduce Motion shortens/replaces motion while preserving semantics.
- Supporting copy supports Dynamic Type.

## Dark mode

Not required for V1. Keep the intentionally designed light appearance. All colors must still be semantic so a future dark system is feasible.

## Device testing

Sensory design must be judged on physical iPhone Release builds. Simulator-only decisions are insufficient for haptics, audio, rapid-tap feel, video, and animation performance.

## Agent design rule

Do not "modernize" away the tuned interaction core merely because a simpler generic pattern exists. Major redesign of the ring, Add physics, progress ramp, MICRO, sound model, particles, CEREMONY, or reward transition requires explicit product approval.

## Final principle

At rest Counter is quiet. When the user acts, it answers:

> **Yes. That counted.**

When enough actions accumulate into a target:

> **Look what you reached.**

Then it becomes quiet again.
