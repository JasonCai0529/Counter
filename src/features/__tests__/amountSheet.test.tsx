import { fireEvent, screen } from '@testing-library/react-native';

import type { Counter } from '../../domain/counter/types';
import { renderWithProviders } from '../../../test/renderHelpers';
import { AmountEntrySheet } from '../counter/amount/AmountEntrySheet';

const counter: Counter = {
  id: 'c1',
  title: 'Snooker',
  mode: 'amount',
  goal: 'total',
  target: 120,
  unit: 'min',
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
};

describe('amount entry sheet', () => {
  it('submits a positive amount with a trimmed note', async () => {
    const onSubmit = jest.fn();
    await renderWithProviders(
      <AmountEntrySheet visible counter={counter} onCancel={jest.fn()} onSubmit={onSubmit} />,
    );
    await fireEvent.changeText(screen.getByTestId('amount-input'), '60');
    await fireEvent.changeText(screen.getByTestId('note-input'), '  Long-pot practice  ');
    await fireEvent.press(screen.getByTestId('amount-submit'));
    expect(onSubmit).toHaveBeenCalledWith({
      value: 60,
      note: 'Long-pot practice',
      loggedAt: undefined,
    });
  });

  it('rejects zero and shows why', async () => {
    const onSubmit = jest.fn();
    await renderWithProviders(
      <AmountEntrySheet visible counter={counter} onCancel={jest.fn()} onSubmit={onSubmit} />,
    );
    await fireEvent.changeText(screen.getByTestId('amount-input'), '0');
    await fireEvent.press(screen.getByTestId('amount-submit'));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Progress must be above zero.')).toBeTruthy();
  });

  it('caps notes at 160 characters and shows the count', async () => {
    await renderWithProviders(
      <AmountEntrySheet visible counter={counter} onCancel={jest.fn()} onSubmit={jest.fn()} />,
    );
    await fireEvent.changeText(screen.getByTestId('note-input'), 'x'.repeat(200));
    expect(screen.getByText('160/160')).toBeTruthy();
  });

  it('keeps date and time behind More options', async () => {
    await renderWithProviders(
      <AmountEntrySheet visible counter={counter} onCancel={jest.fn()} onSubmit={jest.fn()} />,
    );
    expect(screen.queryByText('Date & time')).toBeNull();
    await fireEvent.press(screen.getByText('More options'));
    expect(screen.getByText('Date & time')).toBeTruthy();
    expect(screen.getByText('Logged for right now.')).toBeTruthy();
  });

  it('takes a timer’s time as hours and minutes', async () => {
    const onSubmit = jest.fn();
    await renderWithProviders(
      <AmountEntrySheet
        visible
        counter={{ ...counter, title: 'Study', measure: 'time' }}
        onCancel={jest.fn()}
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getByRole('header', { name: 'Add time' })).toBeTruthy();
    expect(screen.queryByTestId('amount-input')).toBeNull();
    expect(screen.getByTestId('amount-submit')).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId('time-input-hours'), '1');
    await fireEvent.changeText(screen.getByTestId('time-input-minutes'), '15');
    await fireEvent.changeText(screen.getByTestId('note-input'), 'library');
    await fireEvent.press(screen.getByTestId('amount-submit'));
    expect(onSubmit).toHaveBeenCalledWith({ value: 75, note: 'library', loggedAt: undefined });
  });
});
