import { act, fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../test/renderHelpers';
import { MemoEditorScreen } from '../memos/MemoEditorScreen';

const mockSave = jest.fn();
const mockRemove = jest.fn();
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));
jest.mock('../../services/useMemoServices', () => ({
  useMemoServices: () => ({ save: mockSave, remove: mockRemove }),
}));

beforeEach(() => {
  jest.useFakeTimers();
  mockSave.mockReset().mockImplementation(async ({ id, body }) => ({
    id,
    body,
    createdAt: 1,
    updatedAt: 2,
  }));
});
afterEach(() => jest.useRealTimers());

describe('memo editor (D-042)', () => {
  it('saves once typing pauses, under one id, and again on leaving', async () => {
    const view = await renderWithProviders(<MemoEditorScreen existing={null} />);
    await fireEvent.changeText(screen.getByTestId('memo-input'), 'Ideas');
    await fireEvent.changeText(screen.getByTestId('memo-input'), 'Ideas\nA calmer app');
    expect(mockSave).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(600);
    });
    expect(mockSave).toHaveBeenCalledTimes(1);
    const { id, body } = mockSave.mock.calls[0][0];
    expect(body).toBe('Ideas\nA calmer app');

    await fireEvent.changeText(screen.getByTestId('memo-input'), 'Ideas\nA calmer app!');
    await view.unmount();
    expect(mockSave).toHaveBeenLastCalledWith({ id, body: 'Ideas\nA calmer app!' });
  });

  it('shows Delete only once something is written', async () => {
    await renderWithProviders(<MemoEditorScreen existing={null} />);
    expect(screen.queryByTestId('memo-delete')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('memo-input'), 'x');
    expect(screen.getByTestId('memo-delete')).toBeTruthy();
  });
});
