import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '../../../test/renderHelpers';
import { CreateCounterScreen } from '../create-counter/CreateCounterScreen';

const mockCreate = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  router: { replace: (...a: unknown[]) => mockReplace(...a), back: jest.fn() },
}));
jest.mock('../../services/useCounterServices', () => ({
  useCounterServices: () => ({ createCounter: mockCreate }),
}));

beforeEach(() => {
  mockCreate.mockReset();
  mockReplace.mockReset();
});

describe('creation wizard', () => {
  it('requires a title before continuing', async () => {
    await renderWithProviders(<CreateCounterScreen />);
    expect(screen.getByText('What are you making progress on?')).toBeTruthy();
    expect(screen.getByTestId('wizard-next')).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId('title-input'), '   ');
    expect(screen.getByTestId('wizard-next')).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId('title-input'), 'Gym');
    expect(screen.getByTestId('wizard-next')).toBeEnabled();
  });

  it('walks five questions and creates the Counter, then opens it', async () => {
    mockCreate.mockResolvedValue({ id: 'c1' });
    await renderWithProviders(<CreateCounterScreen />);
    await fireEvent.changeText(screen.getByTestId('title-input'), ' Study ');
    await fireEvent.press(screen.getByTestId('wizard-next'));
    expect(screen.getByText('How do you want to count?')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^Enter an amount/));
    await fireEvent.press(screen.getByTestId('wizard-next'));
    expect(screen.getByText('Do you have a target?')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('target-input'), '40');
    await fireEvent.press(screen.getByTestId('wizard-next'));
    await fireEvent.changeText(screen.getByTestId('unit-input'), 'questions');
    await fireEvent.press(screen.getByTestId('wizard-next'));
    expect(screen.getByText('How should progress be measured?')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^Weekly/));
    await fireEvent.press(screen.getByText('Start counting'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/counter/c1'));
    expect(mockCreate).toHaveBeenCalledWith({
      title: ' Study ',
      mode: 'amount',
      goal: 'total',
      target: 40,
      unit: 'questions',
      period: 'weekly',
    });
  });

  it('treats an empty target as no target and rejects invalid ones', async () => {
    await renderWithProviders(<CreateCounterScreen />);
    await fireEvent.changeText(screen.getByTestId('title-input'), 'Read');
    await fireEvent.press(screen.getByTestId('wizard-next'));
    await fireEvent.press(screen.getByTestId('wizard-next'));
    expect(screen.getByText('Continue without one')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('target-input'), '0');
    expect(screen.getByText('A target must be a number above zero, or left empty.')).toBeTruthy();
  });

  it('In one go requires a target and creates an Amount Counter with goal single', async () => {
    mockCreate.mockResolvedValue({ id: 'c2' });
    await renderWithProviders(<CreateCounterScreen />);
    await fireEvent.changeText(screen.getByTestId('title-input'), 'Push-ups');
    await fireEvent.press(screen.getByTestId('wizard-next'));
    await fireEvent.press(screen.getByLabelText(/^In one go/));
    await fireEvent.press(screen.getByTestId('wizard-next'));
    expect(screen.getByText('How many in one go?')).toBeTruthy();
    // No skipping: the target is the whole point.
    expect(screen.queryByText('Continue without one')).toBeNull();
    expect(screen.getByTestId('wizard-next')).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId('target-input'), '10');
    await fireEvent.press(screen.getByTestId('wizard-next'));
    await fireEvent.changeText(screen.getByTestId('unit-input'), 'reps');
    await fireEvent.press(screen.getByTestId('wizard-next'));
    await fireEvent.press(screen.getByText('Start counting'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/counter/c2'));
    expect(mockCreate).toHaveBeenCalledWith({
      title: 'Push-ups',
      mode: 'amount',
      goal: 'single',
      target: 10,
      unit: 'reps',
      period: 'daily',
    });
  });
});
