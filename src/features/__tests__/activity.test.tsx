import { fireEvent, screen } from '@testing-library/react-native';

import type { RecentActivityItem } from '../../data/queries/readModels';
import { renderWithProviders } from '../../../test/renderHelpers';
import { ActivityScreen } from '../activity/ActivityScreen';

jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useFocusEffect: jest.fn() }));
jest.mock('../../services/DatabaseProvider', () => ({ useDb: () => ({}) }));
jest.mock('../../services/useCounterServices', () => ({ refreshAfterWrites: jest.fn() }));
jest.mock('../../shared/hooks/useToday', () => ({ useToday: () => '2026-10-11' }));
jest.mock('../../services/queries', () => ({
  useDashboard: () => ({ data: undefined }),
  useRecentActivity: () => mockActivity,
}));

const entry = (id: string, localDate: string, hour: number): RecentActivityItem => ({
  entryId: id,
  counterId: 'a',
  title: 'Gym',
  unit: 'sets',
  mode: 'amount',
  goal: 'total',
  measure: 'count',
  value: 5,
  note: null,
  loggedAt: new Date(`${localDate}T${String(hour).padStart(2, '0')}:30:00`).getTime(),
  localDate,
});
const base = {
  data: {
    pages: [
      { items: [entry('1', '2026-10-11', 9), entry('2', '2026-10-10', 20)] },
      { items: [entry('3', '2026-10-10', 8), entry('4', '2026-10-02', 7)] },
    ],
  },
  isPending: false,
  hasNextPage: false,
  isFetching: false,
  isFetchingNextPage: false,
  isError: false,
  isFetchNextPageError: false,
  fetchNextPage: jest.fn(),
  refetch: jest.fn(),
};
let mockActivity = base;
const show = (over: Partial<typeof base> = {}) => {
  mockActivity = { ...base, fetchNextPage: jest.fn(), refetch: jest.fn(), ...over };
  return renderWithProviders(<ActivityScreen />);
};

describe('activity screen', () => {
  it('lists every loaded page under one heading per day', async () => {
    await show();
    expect(screen.getAllByText('Yesterday')).toHaveLength(1); // the day spans two pages
    expect(screen.getByLabelText('Gym, +5 sets, 9:30 AM')).toBeTruthy();
    expect(screen.getByLabelText('Gym, +5 sets, Yesterday, 8:30 AM')).toBeTruthy();
    expect(screen.getByLabelText('Gym, +5 sets, Fri, Oct 2, 7:30 AM')).toBeTruthy();
  });

  it('loads more at the end while there is more', async () => {
    await show({ hasNextPage: true });
    await fireEvent(screen.getByTestId('activity-list'), 'onEndReached');
    expect(mockActivity.fetchNextPage).toHaveBeenCalled();
  });

  it('stops at the first entry', async () => {
    await show();
    await fireEvent(screen.getByTestId('activity-list'), 'onEndReached');
    expect(mockActivity.fetchNextPage).not.toHaveBeenCalled();
  });

  it('says when more could not load, and retries only when asked', async () => {
    await show({ hasNextPage: true, isError: true, isFetchNextPageError: true });
    await fireEvent(screen.getByTestId('activity-list'), 'onEndReached');
    expect(mockActivity.fetchNextPage).not.toHaveBeenCalled();
    expect(screen.getByText('Couldn’t load more activity.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockActivity.fetchNextPage).toHaveBeenCalledTimes(1);
  });
});
