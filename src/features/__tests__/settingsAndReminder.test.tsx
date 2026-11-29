import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { CounterReadModel } from '../../data/queries/readModels';
import { renderWithProviders } from '../../../test/renderHelpers';
import { CounterSettingsScreen } from '../counter-settings/CounterSettingsScreen';
import { ReminderScreen } from '../reminders/ReminderScreen';

const mockConfirm = jest.fn();
const mockUpdate = jest.fn();
const mockConfigure = jest.fn();
const mockPermission = jest.fn();
jest.mock('expo-router', () => {
  const { View } = require('react-native');
  // Render header options inline so header buttons are testable.
  const Screen = ({ options }: { options?: { headerRight?: () => unknown } }) => (
    <View>{options?.headerRight?.() as never}</View>
  );
  return { router: { back: jest.fn(), push: jest.fn(), dismissTo: jest.fn() }, Stack: { Screen } };
});
jest.mock('../../shared/components/confirm', () => ({
  confirm: (...a: unknown[]) => mockConfirm(...a),
  notify: jest.fn(),
}));
jest.mock('../../services/useCounterServices', () => ({
  useCounterServices: () => ({
    updateCounter: mockUpdate,
    configureReminder: mockConfigure,
    setStatus: jest.fn(),
    deleteCounter: jest.fn(),
  }),
}));
jest.mock('../../platform/notifications/notifications', () => ({
  getPermissionState: () => mockPermission(),
}));
jest.mock('../../platform/media/rewardFiles', () => ({ isRewardFilePresent: () => true }));

const detail = (entryCount: number): CounterReadModel => ({
  counter: {
    id: 'c1',
    title: 'Gym',
    mode: 'tap',
    goal: 'total',
    target: null,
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
  },
  today: '2026-10-11',
  window: { period: 'daily', index: 10, start: '2026-10-11', end: '2026-10-12' },
  currentTotal: 0,
  entryCount,
  recent: [],
  reward: null,
  reminder: null,
});

beforeEach(() => {
  [mockConfirm, mockUpdate, mockConfigure, mockPermission].forEach((m) => m.mockReset());
  mockPermission.mockResolvedValue('undetermined');
});

describe('counter settings', () => {
  it('shows an empty target field for targetless Counters (prototype "null" bug)', async () => {
    await renderWithProviders(<CounterSettingsScreen detail={detail(0)} />);
    expect(screen.getByTestId('settings-target').props.value).toBe('');
  });

  it('locks the mode once history exists', async () => {
    await renderWithProviders(<CounterSettingsScreen detail={detail(4)} />);
    expect(screen.getByText(/Locked because 4 entries have been recorded/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Enter an amount/)).toBeNull();
  });

  it('warns before a period change on a Counter with history, and saves only on confirm', async () => {
    mockConfirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    mockUpdate.mockResolvedValue({});
    await renderWithProviders(<CounterSettingsScreen detail={detail(4)} />);
    await fireEvent.press(screen.getByLabelText(/^Weekly/));
    await fireEvent.press(screen.getByTestId('settings-save'));
    await waitFor(() => expect(mockConfirm).toHaveBeenCalledTimes(1));
    expect(mockConfirm.mock.calls[0][0].message).toMatch(/stay exactly as recorded/);
    expect(mockUpdate).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('settings-save'));
    await waitFor(() =>
      expect(mockUpdate).toHaveBeenCalledWith('c1', expect.objectContaining({ period: 'weekly' })),
    );
  });

  it('warns that unit changes do not convert numbers', async () => {
    mockConfirm.mockResolvedValue(false);
    await renderWithProviders(<CounterSettingsScreen detail={detail(2)} />);
    await fireEvent.changeText(screen.getByDisplayValue('sessions'), 'minutes');
    await fireEvent.press(screen.getByTestId('settings-save'));
    await waitFor(() => expect(mockConfirm.mock.calls[0][0].message).toMatch(/not converted/));
  });
});

describe('reminder settings', () => {
  it('is off by default and asks for permission only when turned on', async () => {
    mockConfigure.mockResolvedValue({ status: 'saved', permission: 'granted' });
    await renderWithProviders(<ReminderScreen detail={detail(0)} />);
    expect(screen.getByTestId('reminder-switch').props.value).toBe(false);
    expect(mockConfigure).not.toHaveBeenCalled();
    await fireEvent(screen.getByTestId('reminder-switch'), 'valueChange', true);
    await waitFor(() =>
      expect(mockConfigure).toHaveBeenCalledWith('c1', { enabled: true, timeMinutes: 1200 }),
    );
    expect(screen.getByText(/8:00 PM, in your local time/)).toBeTruthy();
  });

  it('explains how to allow notifications when denied, without blocking', async () => {
    mockConfigure.mockResolvedValue({ status: 'saved-without-permission', permission: 'denied' });
    await renderWithProviders(<ReminderScreen detail={detail(0)} />);
    await fireEvent(screen.getByTestId('reminder-switch'), 'valueChange', true);
    await waitFor(() => expect(screen.getByText('Notifications are off for Counter')).toBeTruthy());
    expect(screen.getByText('Open iOS Settings')).toBeTruthy();
  });
});
