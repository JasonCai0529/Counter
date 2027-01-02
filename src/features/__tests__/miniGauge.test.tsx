import { act } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { withTiming } from 'react-native-reanimated';

import { renderWithProviders } from '../../../test/renderHelpers';
import { MiniGauge } from '../../shared/components';

jest.mock('react-native-reanimated', () => {
  const mock = require('react-native-reanimated/mock');
  return { ...mock, __esModule: true, default: mock.default, withTiming: jest.fn((v) => v) };
});

const render = async (props: Partial<Parameters<typeof MiniGauge>[0]>) => {
  await renderWithProviders(<MiniGauge fraction={0.5} {...props} />);
  await act(async () => {}); // the Reduce Motion setting resolves
};

describe('a gauge’s entrance', () => {
  beforeEach(() => {
    jest.mocked(withTiming).mockClear();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  });

  it('sweeps up when asked to', async () => {
    await render({ sweepIn: true });
    expect(withTiming).toHaveBeenCalledWith(1, expect.anything());
  });

  it('waits while it is covered, and is simply drawn when not asked', async () => {
    await render({ sweepIn: true, hold: true });
    await render({});
    expect(withTiming).not.toHaveBeenCalled();
  });
});
