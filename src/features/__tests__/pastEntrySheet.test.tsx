import { fireEvent, screen } from '@testing-library/react-native';

import type { Counter } from '../../domain/counter/types';
import type { PeriodWindow } from '../../domain/period/periods';
import { renderWithProviders } from '../../../test/renderHelpers';
import { PastEntrySheet } from '../counter/amount/PastEntrySheet';

/** Period totals by window start, as the database would report them. */
let mockTotals: Record<string, number> = {};
jest.mock('../../services/queries', () => ({
  useWindowTotal: (_id: string, w: PeriodWindow) => ({
    data: { total: mockTotals[w.start] ?? 0, entryCount: 0 },
  }),
}));
// The native compact date button, reduced to its change callback.
jest.mock('@react-native-community/datetimepicker', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: (p: { testID?: string; onValueChange: unknown }) =>
      createElement(View, { testID: p.testID, onValueChange: p.onValueChange }),
  };
});

const counter = (over: Partial<Counter>): Counter => ({
  id: 'c',
  title: 'Push-ups',
  mode: 'amount',
  goal: 'total',
  target: 20,
  unit: 'reps',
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

const props = {
  today: '2026-10-11',
  range: { first: '2026-10-01', last: '2026-10-10' },
  busy: false,
  error: null,
  onCancel: jest.fn(),
};

beforeEach(() => {
  mockTotals = {};
});

describe('logging for an earlier day', () => {
  it('previews the day reaching its target and submits that day', async () => {
    mockTotals = { '2026-10-09': 12 };
    const onSubmit = jest.fn();
    await renderWithProviders(
      <PastEntrySheet
        {...props}
        initialDay="2026-10-09"
        counter={counter({})}
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getByText('So far: 12 of 20 reps')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('past-amount-input'), '8');
    expect(screen.getByText('Fri, Oct 9 reaches its target: 20 of 20 reps.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('past-note-input'), 'forgot');
    await fireEvent.press(screen.getByTestId('past-submit'));
    expect(onSubmit).toHaveBeenCalledWith({ localDate: '2026-10-09', value: 8, note: 'forgot' });
  });

  it('reaches any older day through the date picker', async () => {
    mockTotals = { '2026-10-02': 5 };
    const onSubmit = jest.fn();
    await renderWithProviders(
      <PastEntrySheet
        {...props}
        initialDay="2026-10-10"
        counter={counter({})}
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getByText('Nothing logged for Yesterday yet')).toBeTruthy();
    await fireEvent(screen.getByTestId('past-day'), 'valueChange', {}, new Date(2026, 9, 2, 12));
    expect(screen.getByText('Fri, Oct 2')).toBeTruthy();
    expect(screen.getByText('So far: 5 of 20 reps')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('past-amount-input'), '3');
    await fireEvent.press(screen.getByLabelText('Add to Fri, Oct 2'));
    expect(onSubmit).toHaveBeenCalledWith({ localDate: '2026-10-02', value: 3, note: null });
  });

  it('counts taps with a stepper and never offers a note', async () => {
    const onSubmit = jest.fn();
    await renderWithProviders(
      <PastEntrySheet
        {...props}
        initialDay="2026-10-10"
        counter={counter({ mode: 'tap', target: null, unit: '' })}
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getByText('Yesterday')).toBeTruthy();
    expect(screen.queryByTestId('past-note-input')).toBeNull();
    await fireEvent.press(screen.getByLabelText('One more'));
    await fireEvent.press(screen.getByLabelText('One more'));
    expect(screen.getByText('Yesterday becomes 3.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Add to Yesterday'));
    expect(onSubmit).toHaveBeenCalledWith({ localDate: '2026-10-10', value: 3, note: null });
  });

  it('refuses part of a tap', async () => {
    const onSubmit = jest.fn();
    await renderWithProviders(
      <PastEntrySheet
        {...props}
        initialDay="2026-10-10"
        counter={counter({ mode: 'tap' })}
        onSubmit={onSubmit}
      />,
    );
    await fireEvent.changeText(screen.getByTestId('past-amount-input'), '1.5');
    await fireEvent.press(screen.getByTestId('past-submit'));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('offers the days of a past week, starting on the day it was opened for', async () => {
    const onSubmit = jest.fn();
    await renderWithProviders(
      <PastEntrySheet
        {...props}
        range={{ first: '2026-10-01', last: '2026-10-07' }}
        initialDay="2026-10-07"
        counter={counter({ period: 'weekly' })}
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getByText('Which day?')).toBeTruthy();
    expect(screen.getByText('Nothing logged for Oct 1 – 7 yet')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Sat, Oct 3'));
    await fireEvent.changeText(screen.getByTestId('past-amount-input'), '5');
    await fireEvent.press(screen.getByTestId('past-submit'));
    expect(onSubmit).toHaveBeenCalledWith({ localDate: '2026-10-03', value: 5, note: null });
  });

  it('names a past month by its dates, not as a week', async () => {
    await renderWithProviders(
      <PastEntrySheet
        {...props}
        today="2026-11-20"
        range={{ first: '2026-10-01', last: '2026-10-31' }}
        initialDay="2026-10-31"
        counter={counter({ period: 'monthly' })}
        onSubmit={jest.fn()}
      />,
    );
    expect(screen.getByText('Nothing logged for Oct 1 – 31 yet')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('past-amount-input'), '4');
    expect(screen.getByText('That month becomes 4 of 20 reps.')).toBeTruthy();
  });

  it('shows one-go days by their best attempt', async () => {
    mockTotals = { '2026-10-08': 7 };
    await renderWithProviders(
      <PastEntrySheet
        {...props}
        initialDay="2026-10-08"
        counter={counter({ goal: 'single', target: 10 })}
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.changeText(screen.getByTestId('past-amount-input'), '4');
    expect(screen.getByText('Thu, Oct 8 stays at best attempt 7 of 10 reps.')).toBeTruthy();
  });
});
