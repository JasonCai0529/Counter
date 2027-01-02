import { fireEvent, screen, within } from '@testing-library/react-native';

import type { DashboardReadModel, TaskDayReadModel } from '../../data/queries/readModels';
import type { Counter } from '../../domain/counter/types';
import { renderWithProviders } from '../../../test/renderHelpers';
import { DashboardScreen } from '../dashboard/DashboardScreen';
import { summarySentence } from '../dashboard/summary';

let mockState: { isPending: boolean; isError: boolean; data?: DashboardReadModel; error?: unknown };
const mockRefresh = jest.fn(() => Promise.resolve());
const mockReorder = jest.fn((_ids: string[]) => Promise.resolve());
let mockFocus: (() => void) | null = null;
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  // Captured so a test can simulate the screen regaining focus.
  useFocusEffect: (cb: () => void) => {
    mockFocus = cb;
  },
}));
jest.mock('../../services/DatabaseProvider', () => ({ useDb: () => ({}) }));
let mockTasks: { data?: TaskDayReadModel } = {};
jest.mock('../../services/queries', () => ({
  useDashboard: () => ({ ...mockState, refetch: jest.fn() }),
  useTaskDay: () => mockTasks,
}));
jest.mock('../../services/useCounterServices', () => ({
  useCounterServices: () => ({ reorder: mockReorder }),
  refreshAfterWrites: (...a: unknown[]) => mockRefresh(...(a as [])),
}));

const counter = (over: Partial<Counter>): Counter => ({
  id: 'c',
  title: 'Gym',
  mode: 'tap',
  goal: 'total',
  target: 3,
  unit: 'sessions',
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

const win = { period: 'daily' as const, index: 10, start: '2026-10-11', end: '2026-10-12' };

describe('dashboard', () => {
  it('never shows zero analytics while loading', async () => {
    mockState = { isPending: true, isError: false };
    await renderWithProviders(<DashboardScreen />);
    expect(screen.getByLabelText('Loading Counters')).toBeTruthy();
    expect(screen.queryByTestId('today-summary')).toBeNull();
  });

  it('leads straight to creation when empty', async () => {
    mockState = {
      isPending: false,
      isError: false,
      data: {
        today: '2026-10-11',
        counters: [],
        summary: {
          activeCount: 0,
          progressedToday: 0,
          entriesToday: 0,
          targetsReached: 0,
          targetedCount: 0,
        },
        latestActivity: null,
        pastCount: 0,
      },
    };
    await renderWithProviders(<DashboardScreen />);
    expect(screen.getByText('Create your first Counter')).toBeTruthy();
    expect(screen.queryByTestId('today-summary')).toBeNull();
    // Ideas open the wizard already filled in; the day plan stays one tap away.
    const { router } = jest.requireMock('expo-router') as { router: { push: jest.Mock } };
    router.push.mockClear();
    await fireEvent.press(screen.getByLabelText('Reading, Pages read'));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/counter/new',
      params: { idea: 'reading' },
    });
    expect(screen.getByTestId('today-tasks-card')).toBeTruthy();
    expect(screen.queryByTestId('memos-card')).toBeNull();
    expect(screen.getByTestId('settings-link')).toBeTruthy();
  });

  it('shows an error state with retry instead of an empty dashboard', async () => {
    mockState = { isPending: false, isError: true, error: new Error('boom') };
    await renderWithProviders(<DashboardScreen />);
    expect(screen.getByText('Try again')).toBeTruthy();
  });

  it('renders targeted and targetless tiles with meaningful labels', async () => {
    mockState = {
      isPending: false,
      isError: false,
      data: {
        today: '2026-10-11',
        counters: [
          {
            counter: counter({ id: 'a' }),
            window: win,
            currentTotal: 3,
            fraction: 1,
            targetReached: true,
            todayTotal: 3,
            recent: [],
          },
          {
            counter: counter({ id: 'b', title: 'Reading', target: null, unit: '' }),
            window: win,
            currentTotal: 7,
            fraction: null,
            targetReached: false,
            todayTotal: 0,
            recent: [],
          },
        ],
        summary: {
          activeCount: 2,
          progressedToday: 1,
          entriesToday: 3,
          targetsReached: 1,
          targetedCount: 1,
        },
        latestActivity: null,
        pastCount: 2,
      },
    };
    await renderWithProviders(<DashboardScreen />);
    expect(screen.getByLabelText('Gym, 3 of 3 sessions, today, target reached')).toBeTruthy();
    expect(screen.getByLabelText('Reading, 7, today')).toBeTruthy();
    const card = screen.getByTestId('today-summary');
    // Today's calendar page speaks the date, then the day's summary.
    expect(card.props.accessibilityLabel).toMatch(
      /^Today, \w+, \w+ \d+\. 1 of 2 Counters moved today\. 3 entries so far\. Target reached\.$/,
    );
    // The first Counter leads, full width: "3 of 3", then the unit set apart.
    expect(screen.getByText('3 of 3')).toBeTruthy();
    // Edit order sits in the bottom bar; the header keeps one button.
    expect(screen.getByTestId('edit-order-link')).toBeTruthy();
    expect(screen.getByTestId('create-counter')).toBeTruthy();
    expect(screen.queryByText('Done')).toBeNull();
  });
});

describe('summary sentence', () => {
  it('never adds incompatible units together', async () => {
    const s = summarySentence({
      activeCount: 3,
      progressedToday: 3,
      entriesToday: 12,
      targetsReached: 2,
      targetedCount: 3,
    });
    expect(s).toBe('All 3 Counters moved today. 12 entries so far. 2 of 3 targets reached.');
    expect(
      summarySentence({
        activeCount: 2,
        progressedToday: 0,
        entriesToday: 0,
        targetsReached: 0,
        targetedCount: 0,
      }),
    ).toBe('Nothing recorded yet today.');
  });
});

describe('dashboard freshness', () => {
  it('re-reads after pending writes when it regains focus, not on first appearance', async () => {
    mockRefresh.mockClear();
    mockState = { isPending: true, isError: false };
    await renderWithProviders(<DashboardScreen />);
    mockFocus?.();
    expect(mockRefresh).not.toHaveBeenCalled();
    mockFocus?.();
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });
});

describe('today’s tasks on the dashboard', () => {
  // The tasks card sits among the Counters; an empty Dashboard shows a plain link instead.
  const one: DashboardReadModel['counters'] = [
    {
      counter: counter({ id: 'g' }),
      window: win,
      currentTotal: 1,
      fraction: 1 / 3,
      targetReached: false,
      todayTotal: 1,
      recent: [],
    },
  ];
  const dash = (counters: DashboardReadModel['counters'] = one): DashboardReadModel => ({
    today: '2026-11-04',
    counters,
    summary: {
      activeCount: 0,
      progressedToday: 0,
      entriesToday: 0,
      targetsReached: 0,
      targetedCount: 0,
    },
    latestActivity: null,
    pastCount: 0,
  });
  const task = (id: string, title: string, progress: number, target: number, unit: string) => ({
    task: {
      id,
      localDate: '2026-11-04',
      title,
      target,
      unit,
      counterId: null,
      checkoff: false,
      sortOrder: 0,
      routineId: null,
      endDate: null,
      createdAt: 0,
      updatedAt: 0,
    },
    progress,
    done: progress >= target,
    fraction: Math.min(1, progress / target),
    counter: null,
    entries: [],
    span: null,
    preview: false,
    repeatUntil: null,
  });

  it('invites a plan when nothing is planned', async () => {
    mockState = { isPending: false, isError: false, data: dash() };
    mockTasks = {
      data: {
        date: '2026-11-04',
        tasks: [],
        summary: { total: 0, done: 0, fraction: 0, allDone: false },
        previous: null,
      },
    };
    await renderWithProviders(<DashboardScreen />);
    expect(screen.getByLabelText('Plan your day')).toBeTruthy();
  });

  it('summarizes the day with each task’s own progress', async () => {
    mockState = { isPending: false, isError: false, data: dash() };
    mockTasks = {
      data: {
        date: '2026-11-04',
        tasks: [task('a', 'Push-ups', 20, 20, 'reps'), task('b', 'Pot balls', 12, 50, 'balls')],
        summary: { total: 2, done: 1, fraction: 0.62, allDone: false },
        previous: null,
      },
    };
    await renderWithProviders(<DashboardScreen />);
    expect(
      screen.getByLabelText(
        'Today’s tasks, 1 of 2 done. Push-ups 20 of 20 reps, done. Pot balls 12 of 50 balls',
      ),
    ).toBeTruthy();
    expect(screen.getByText('1 of 2 done. Next: Pot balls')).toBeTruthy();
  });
});

describe('edit order', () => {
  const tile = (id: string, title: string, total: number) => ({
    counter: counter({ id, title }),
    window: win,
    currentTotal: total,
    fraction: total / 3,
    targetReached: total >= 3,
    todayTotal: total,
    recent: [],
  });

  it('moves Counters with the VoiceOver actions and saves the order on Done', async () => {
    mockReorder.mockClear();
    mockTasks = {};
    mockState = {
      isPending: false,
      isError: false,
      data: {
        today: '2026-10-11',
        counters: [tile('a', 'Gym', 1), tile('b', 'Reading', 2), tile('c', 'Study', 0)],
        summary: {
          activeCount: 3,
          progressedToday: 2,
          entriesToday: 3,
          targetsReached: 0,
          targetedCount: 3,
        },
        latestActivity: null,
        pastCount: 0,
      },
    };
    await renderWithProviders(<DashboardScreen />);
    await fireEvent.press(screen.getByText('Edit order'));
    expect(screen.getByText('Drag Counters into the order that matters to you.')).toBeTruthy();
    // Done takes the place of + until the order is saved.
    expect(screen.queryByTestId('create-counter')).toBeNull();
    const gym = screen.getByLabelText('Gym, 1 of 3 sessions, today, 1 of 3');
    await fireEvent(gym, 'accessibilityAction', { nativeEvent: { actionName: 'moveDown' } });
    expect(screen.getByLabelText('Gym, 1 of 3 sessions, today, 2 of 3')).toBeTruthy();
    await fireEvent.press(screen.getByText('Done'));
    expect(mockReorder).toHaveBeenCalledWith(['b', 'a', 'c']);
    expect(screen.getByTestId('create-counter')).toBeTruthy();
  });

  it('keeps the plan, activity and the bar outside the scrolling Counters', async () => {
    mockTasks = {
      data: {
        date: '2026-10-11',
        tasks: [],
        summary: { total: 0, done: 0, fraction: 0, allDone: false },
        previous: null,
      },
    };
    mockState = {
      isPending: false,
      isError: false,
      data: {
        today: '2026-10-11',
        counters: [tile('a', 'Gym', 1), tile('b', 'Reading', 2)],
        summary: {
          activeCount: 2,
          progressedToday: 2,
          entriesToday: 3,
          targetsReached: 0,
          targetedCount: 2,
        },
        latestActivity: null,
        pastCount: 0,
      },
    };
    await renderWithProviders(<DashboardScreen />);
    const counters = within(screen.getByTestId('counters-scroll'));
    const dock = within(screen.getByTestId('dashboard-dock'));
    expect(counters.getByTestId('counter-tile-a')).toBeTruthy();
    expect(counters.queryByTestId('today-tasks-card')).toBeNull();
    for (const id of ['today-tasks-card', 'edit-order-link', 'past-link', 'settings-link']) {
      expect(dock.getByTestId(id)).toBeTruthy();
    }
    // Edit order gives the list the whole screen; Done brings the dock back.
    await fireEvent.press(screen.getByText('Edit order'));
    expect(screen.queryByTestId('dashboard-dock')).toBeNull();
    await fireEvent.press(screen.getByText('Done'));
    expect(screen.getByTestId('dashboard-dock')).toBeTruthy();
  });

  it('offers Edit order only when there is an order to edit', async () => {
    mockTasks = {};
    mockState = {
      isPending: false,
      isError: false,
      data: {
        today: '2026-10-11',
        counters: [tile('a', 'Gym', 1)],
        summary: {
          activeCount: 1,
          progressedToday: 1,
          entriesToday: 1,
          targetsReached: 0,
          targetedCount: 1,
        },
        latestActivity: null,
        pastCount: 0,
      },
    };
    await renderWithProviders(<DashboardScreen />);
    expect(screen.queryByTestId('edit-order-link')).toBeNull();
    expect(screen.getByTestId('past-link')).toBeTruthy();
  });

  it('moves a tile straight from the Dashboard with the VoiceOver actions', async () => {
    mockReorder.mockClear();
    mockTasks = {};
    mockState = {
      isPending: false,
      isError: false,
      data: {
        today: '2026-10-11',
        counters: [tile('a', 'Gym', 1), tile('b', 'Reading', 2), tile('c', 'Study', 0)],
        summary: {
          activeCount: 3,
          progressedToday: 2,
          entriesToday: 3,
          targetsReached: 0,
          targetedCount: 3,
        },
        latestActivity: null,
        pastCount: 0,
      },
    };
    await renderWithProviders(<DashboardScreen />);
    const study = screen.getByTestId('counter-tile-c');
    expect(study.props.accessibilityActions).toEqual([
      { name: 'moveEarlier', label: 'Move earlier' },
    ]);
    expect(screen.getByTestId('counter-tile-a').props.accessibilityActions).toEqual([
      { name: 'moveLater', label: 'Move later' },
    ]);
    await fireEvent(study, 'accessibilityAction', { nativeEvent: { actionName: 'moveEarlier' } });
    expect(mockReorder).toHaveBeenCalledWith(['a', 'c', 'b']);
    // The new order shows straight away, before the Dashboard reloads.
    expect(screen.getByTestId('counter-tile-c').props.accessibilityActions).toEqual([
      { name: 'moveEarlier', label: 'Move earlier' },
      { name: 'moveLater', label: 'Move later' },
    ]);
  });

  it('offers no move actions with a single Counter', async () => {
    mockTasks = {};
    mockState = {
      isPending: false,
      isError: false,
      data: {
        today: '2026-10-11',
        counters: [tile('a', 'Gym', 1)],
        summary: {
          activeCount: 1,
          progressedToday: 1,
          entriesToday: 1,
          targetsReached: 0,
          targetedCount: 1,
        },
        latestActivity: null,
        pastCount: 0,
      },
    };
    await renderWithProviders(<DashboardScreen />);
    expect(screen.getByTestId('counter-tile-a').props.accessibilityActions).toBeUndefined();
  });
});

describe('recent activity', () => {
  it('folds into one row with the latest entry and opens on its own screen', async () => {
    mockTasks = {};
    mockState = {
      isPending: false,
      isError: false,
      data: {
        today: '2026-10-11',
        counters: [
          {
            counter: counter({ id: 'a' }),
            window: { period: 'daily', index: 0, start: '2026-10-11', end: '2026-10-12' },
            currentTotal: 1,
            fraction: 0.33,
            targetReached: false,
            todayTotal: 1,
            recent: [],
          },
        ],
        summary: {
          activeCount: 1,
          progressedToday: 1,
          entriesToday: 1,
          targetsReached: 0,
          targetedCount: 1,
        },
        latestActivity: {
          entryId: '1',
          counterId: 'a',
          title: 'Gym',
          unit: 'sets',
          mode: 'amount',
          goal: 'total',
          measure: 'count',
          value: 5,
          note: null,
          loggedAt: new Date('2026-10-10T20:30:00').getTime(),
          localDate: '2026-10-10',
        },
        pastCount: 0,
      },
    };
    await renderWithProviders(<DashboardScreen />);
    expect(screen.getByText('Gym, +5 sets, Yesterday, 8:30 PM')).toBeTruthy();
    const { router } = jest.requireMock('expo-router') as { router: { push: jest.Mock } };
    router.push.mockClear();
    await fireEvent.press(screen.getByTestId('activity-card'));
    expect(router.push).toHaveBeenCalledWith('/activity');
  });
});
