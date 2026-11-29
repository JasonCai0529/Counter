import { fireEvent, screen } from '@testing-library/react-native';

import type { Counter } from '../../domain/counter/types';
import type { ProgressEntry } from '../../domain/progress/types';
import { renderWithProviders } from '../../../test/renderHelpers';
import { EntrySheet } from '../history/EntrySheet';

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

const counter = (over: Partial<Counter> = {}): Counter => ({
  id: 'c',
  title: 'Reading',
  mode: 'amount',
  goal: 'total',
  target: 30,
  unit: 'pages',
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

const entry = (over: Partial<ProgressEntry> = {}): ProgressEntry => ({
  id: 'e1',
  counterId: 'c',
  value: 12,
  note: 'chapter 3',
  loggedAt: new Date(2026, 9, 9, 20, 15).getTime(),
  localDate: '2026-10-09',
  timezoneOffsetMinutes: -240,
  createdAt: 0,
  ...over,
});

const base = { today: '2026-10-11', busy: false, error: null, onCancel: jest.fn() };

describe('editing an entry from History', () => {
  it('saves only what changed', async () => {
    const onSave = jest.fn();
    await renderWithProviders(
      <EntrySheet
        {...base}
        counter={counter()}
        entry={entry()}
        onSave={onSave}
        onDelete={jest.fn()}
      />,
    );
    expect(screen.getByText('Logged on Fri, Oct 9 at 8:15 PM')).toBeTruthy();
    // Nothing changed yet: nothing to save.
    await fireEvent.press(screen.getByTestId('entry-save'));
    expect(onSave).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('entry-amount-input'), '15');
    await fireEvent.press(screen.getByTestId('entry-save'));
    expect(onSave).toHaveBeenLastCalledWith({ value: 15 });

    await fireEvent.changeText(screen.getByTestId('entry-note-input'), '');
    await fireEvent.press(screen.getByTestId('entry-save'));
    expect(onSave).toHaveBeenLastCalledWith({ value: 15, note: null });
  });

  it('moves an entry to another day and says where it goes', async () => {
    const onSave = jest.fn();
    await renderWithProviders(
      <EntrySheet
        {...base}
        counter={counter()}
        entry={entry()}
        onSave={onSave}
        onDelete={jest.fn()}
      />,
    );
    await fireEvent(screen.getByTestId('entry-day'), 'valueChange', {}, new Date(2026, 9, 7, 12));
    expect(screen.getByText('Moves to Wed, Oct 7, at 8:15 PM.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('entry-save'));
    expect(onSave).toHaveBeenCalledWith({ localDate: '2026-10-07' });
  });

  it('refuses an amount that isn’t progress', async () => {
    const onSave = jest.fn();
    await renderWithProviders(
      <EntrySheet
        {...base}
        counter={counter()}
        entry={entry()}
        onSave={onSave}
        onDelete={jest.fn()}
      />,
    );
    await fireEvent.changeText(screen.getByTestId('entry-amount-input'), '0');
    await fireEvent.press(screen.getByTestId('entry-save'));
    expect(onSave).not.toHaveBeenCalled();
  });

  it('keeps a tap at +1: only its day can change', async () => {
    const onSave = jest.fn();
    await renderWithProviders(
      <EntrySheet
        {...base}
        counter={counter({ mode: 'tap', unit: 'sessions' })}
        entry={entry({ value: 1, note: null })}
        onSave={onSave}
        onDelete={jest.fn()}
      />,
    );
    expect(screen.getByText('+1')).toBeTruthy();
    expect(screen.queryByTestId('entry-amount-input')).toBeNull();
    expect(screen.queryByTestId('entry-note-input')).toBeNull();
    await fireEvent(screen.getByTestId('entry-day'), 'valueChange', {}, new Date(2026, 9, 11, 12));
    expect(screen.getByText('Moves to Today.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('entry-save'));
    expect(onSave).toHaveBeenCalledWith({ localDate: '2026-10-11' });
  });

  it('offers deletion', async () => {
    const onDelete = jest.fn();
    await renderWithProviders(
      <EntrySheet
        {...base}
        counter={counter()}
        entry={entry()}
        onSave={jest.fn()}
        onDelete={onDelete}
      />,
    );
    await fireEvent.press(screen.getByTestId('entry-delete'));
    expect(onDelete).toHaveBeenCalled();
  });
});
