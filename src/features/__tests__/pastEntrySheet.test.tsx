import { fireEvent, screen } from '@testing-library/react-native';

import type { RecentPeriod } from '../../data/queries/readModels';
import type { Counter } from '../../domain/counter/types';
import { renderWithProviders } from '../../../test/renderHelpers';
import { PastEntrySheet } from '../counter/amount/PastEntrySheet';

const counter = (over: Partial<Counter>): Counter => ({
  id: 'c',
  title: 'Push-ups',
  mode: 'amount',
  goal: 'total',
  target: 20,
  unit: 'reps',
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

const day = (key: string, total: number): RecentPeriod => ({
  key,
  window: {
    period: 'daily',
    index: 0,
    start: key,
    end: key.replace(/\d+$/, (d) => String(Number(d) + 1).padStart(2, '0')),
  },
  total,
  isCurrent: false,
});

const props = { today: '2026-10-11', busy: false, error: null, onCancel: jest.fn() };

describe('logging for an earlier day', () => {
  it('previews the day reaching its target and submits that day', async () => {
    const onSubmit = jest.fn();
    await renderWithProviders(
      <PastEntrySheet
        {...props}
        period={day('2026-10-09', 12)}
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

  it('counts taps with a stepper and never offers a note', async () => {
    const onSubmit = jest.fn();
    await renderWithProviders(
      <PastEntrySheet
        {...props}
        period={day('2026-10-10', 0)}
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
        period={day('2026-10-10', 0)}
        counter={counter({ mode: 'tap' })}
        onSubmit={onSubmit}
      />,
    );
    await fireEvent.changeText(screen.getByTestId('past-amount-input'), '1.5');
    await fireEvent.press(screen.getByTestId('past-submit'));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('asks which day of a past week, defaulting to its last day', async () => {
    const onSubmit = jest.fn();
    const week: RecentPeriod = {
      key: '2026-10-01',
      window: { period: 'weekly', index: 0, start: '2026-10-01', end: '2026-10-08' },
      total: 0,
      isCurrent: false,
    };
    await renderWithProviders(
      <PastEntrySheet
        {...props}
        period={week}
        counter={counter({ period: 'weekly' })}
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getByText('Which day?')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Sat, Oct 3'));
    await fireEvent.changeText(screen.getByTestId('past-amount-input'), '5');
    await fireEvent.press(screen.getByTestId('past-submit'));
    expect(onSubmit).toHaveBeenCalledWith({ localDate: '2026-10-03', value: 5, note: null });
  });

  it('shows one-go days by their best attempt', async () => {
    await renderWithProviders(
      <PastEntrySheet
        {...props}
        period={day('2026-10-08', 7)}
        counter={counter({ goal: 'single', target: 10 })}
        onSubmit={jest.fn()}
      />,
    );
    await fireEvent.changeText(screen.getByTestId('past-amount-input'), '4');
    expect(screen.getByText('Thu, Oct 8 stays at best attempt 7 of 10 reps.')).toBeTruthy();
  });
});
