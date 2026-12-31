import { act, screen } from '@testing-library/react-native';

import type { Counter } from '../../domain/counter/types';
import { periodBounds } from '../../domain/period/periods';
import { computeInsights, type HourAggregate } from '../../domain/statistics/insights';
import { renderWithProviders } from '../../../test/renderHelpers';
import {
  AttemptsByDaySection,
  CurrentAttemptsTiles,
  EntrySection,
  RhythmSection,
} from '../statistics/EntryInsights';
import { LiveStatTile } from '../statistics/LiveStatTile';

const counter = (over: Partial<Counter> = {}): Counter => ({
  id: 'c',
  title: 'Push-ups',
  mode: 'amount',
  goal: 'single',
  target: 30,
  unit: 'push-ups',
  measure: 'count',
  timerStartedAt: null,
  period: 'daily',
  anchorDate: '2026-10-01',
  status: 'active',
  sortOrder: 0,
  createdAt: 0,
  updatedAt: 0,
  completedAt: null,
  archivedAt: null,
  ...over,
});

const row = (date: string, hour: number, values: number[], target = 30): HourAggregate => ({
  date,
  hour,
  sum: values.reduce((a, b) => a + b, 0),
  best: Math.max(...values),
  count: values.length,
  hits: values.filter((v) => v >= target).length,
});

// Oct 5 is "today". Evenings most days; Mondays are the 5th and 12th... only
// the 5th falls in range, so no weekday stands out.
const today = periodBounds('daily', '2026-10-01', 4);
const rows = [
  row('2026-10-01', 19, [8, 12]),
  row('2026-10-02', 19, [14]),
  row('2026-10-03', 8, [10]),
  row('2026-10-04', 18, [16]),
  row('2026-10-05', 20, [8, 9, 10, 10, 11, 12, 6, 7, 8, 21]),
];

const render = (c: Counter, r: HourAggregate[] = rows, window = today) => {
  const insights = computeInsights(r, window, c.target != null, '2026-10-05');
  return renderWithProviders(
    <>
      <CurrentAttemptsTiles counter={c} insights={insights} />
      <AttemptsByDaySection counter={c} insights={insights} today="2026-10-05" />
      <EntrySection counter={c} insights={insights} />
      <RhythmSection counter={c} insights={insights} />
    </>,
  );
};

describe('statistics for what a Counter measures', () => {
  it('shows a one-go Counter its attempts, their sum and its new bests', async () => {
    await render(counter());
    expect(screen.getByText('Today, attempts')).toBeTruthy();
    expect(screen.getByText('102 push-ups in all')).toBeTruthy(); // today's ten attempts
    expect(screen.getByText('Attempts')).toBeTruthy();
    expect(screen.getByText('All attempts')).toBeTruthy();
    expect(screen.getByText('162 push-ups in all')).toBeTruthy();
    expect(screen.getByText('Reached 30 push-ups')).toBeTruthy();
    expect(screen.getByText('of 15 attempts')).toBeTruthy();
    expect(
      screen.getByLabelText('Beat your best: 3 times. Latest Oct 5, up from 12 push-ups'),
    ).toBeTruthy();
    expect(screen.getByLabelText('Most active time: Evening. 5 – 9 PM, 4 of 5 days')).toBeTruthy();
    expect(screen.getByLabelText('Most active on: Any day. No day stands out yet')).toBeTruthy();
  });

  it('breaks attempts down by day', async () => {
    await render(counter());
    expect(screen.getByText('Attempts by day')).toBeTruthy();
    expect(
      screen.getByLabelText('Today: 10 attempts, 102 push-ups in all, best 21 push-ups'),
    ).toBeTruthy();
    expect(
      screen.getByLabelText('Thu, Oct 1: 2 attempts, 20 push-ups in all, best 12 push-ups'),
    ).toBeTruthy();
    expect(screen.getByLabelText('Attempts a day: 3. on active days')).toBeTruthy();
    expect(screen.getByLabelText('Per active day: 32.4 push-ups. on 5 active days')).toBeTruthy();
  });

  it('shows today beside the week for a weekly one-go Counter', async () => {
    await render(counter({ period: 'weekly' }), rows, periodBounds('weekly', '2026-10-01', 0));
    expect(screen.getByLabelText('Today, attempts: 10. 102 push-ups in all')).toBeTruthy();
    expect(screen.getByLabelText('This week, attempts: 15. 162 push-ups in all')).toBeTruthy();
  });

  it('keeps the day list away on the first day and from Counters that add up', async () => {
    await render(counter(), rows.slice(-1));
    expect(screen.queryByText('Attempts by day')).toBeNull();
    await render(counter({ goal: 'total' }));
    expect(screen.queryByText('Entries by day')).toBeNull();
  });

  it('counts a live number up, while VoiceOver always has the real one', async () => {
    await renderWithProviders(<LiveStatTile label="Today" value={12} tint="#1A5B3C" />);
    expect(screen.getByLabelText('Today: 12')).toBeTruthy();
    expect(screen.queryByText('12')).toBeNull();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1300));
    });
    expect(screen.getByText('12')).toBeTruthy();
  });

  it('calls a timer’s entries sessions and shows them as time', async () => {
    await render(
      counter({ title: 'Piano', goal: 'total', measure: 'time', unit: 'min', target: null }),
      [row('2026-10-01', 19, [30, 45]), row('2026-10-02', 7, [90])],
    );
    expect(screen.getByText('Sessions')).toBeTruthy();
    expect(screen.getByLabelText('Average session: 55m. across 3 sessions')).toBeTruthy();
    expect(screen.getByLabelText('Longest session: 1h 30m. Oct 2')).toBeTruthy();
    expect(screen.getByLabelText('Sessions a day: 1.5. on active days')).toBeTruthy();
    expect(screen.queryByText('Today, sessions')).toBeNull(); // not one-go
    expect(screen.queryByText('Your rhythm')).toBeNull(); // too few days
  });

  it('gives a weekly amount Counter its busiest day', async () => {
    await render(counter({ title: 'Reading', goal: 'total', unit: 'pages', period: 'weekly' }));
    expect(screen.getByText('Entries')).toBeTruthy();
    expect(screen.getByLabelText('Busiest day: 102 pages. Oct 5')).toBeTruthy();
    expect(screen.queryByText('Entries a day')).toBeNull();
  });

  it('gives tap Counters their day-to-day figures and no entry section', async () => {
    await render(counter({ title: 'Water', mode: 'tap', goal: 'total', unit: 'glasses' }), [
      row('2026-10-01', 9, [1, 1, 1]),
    ]);
    expect(screen.queryByText('Entries')).toBeNull();
    expect(screen.getByLabelText('Per active day: 3 glasses. on 1 active day')).toBeTruthy();
    expect(screen.getByText('When you’re most active appears after 5 active days.')).toBeTruthy();
  });

  it('tells a check Counter when it usually gets done', async () => {
    await render(
      counter({ title: 'Stretch', mode: 'tap', goal: 'total', measure: 'check', unit: '' }),
      rows.map((r) => ({ ...r, sum: 1, best: 1, count: 1 })),
    );
    expect(screen.getByText('When you do it')).toBeTruthy();
    expect(screen.getByLabelText('Usually done: Evening. 5 – 9 PM, 4 of 5 days')).toBeTruthy();
    expect(screen.queryByText('Entries')).toBeNull();
    expect(screen.queryByText('Per active day')).toBeNull();
  });
});
