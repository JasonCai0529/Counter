import { act, fireEvent, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import { renderWithProviders } from '../../../test/renderHelpers';
import { SCREEN_PADDING } from '../../shared/theme';
import { AudioTrimmer } from '../rewards/AudioTrimmer';

const mockPlayer = {
  seekTo: jest.fn(() => Promise.resolve()),
  play: jest.fn(),
  pause: jest.fn(),
  volume: 1,
};
jest.mock('expo-audio', () => ({ useAudioPlayer: () => mockPlayer }));
jest.mock('../../platform/audio/waveform', () => ({
  WAVEFORM_STEP_MS: 250,
  loadWaveform: jest.fn((_uri: string, ms: number) =>
    Promise.resolve(Array.from({ length: Math.ceil(ms / 250) }, (_, i) => (i % 7) / 7)),
  ),
}));

const THREE_MIN = 180_000;
/** Points per millisecond of a window `lengthMs` long, as the trimmer lays it out. */
const pxPerMs = (lengthMs: number) =>
  Math.round((Dimensions.get('window').width - SCREEN_PADDING * 2) * 0.68) / lengthMs;

const render = async (over: Partial<Parameters<typeof AudioTrimmer>[0]> = {}) => {
  const onSave = jest.fn();
  await renderWithProviders(
    <AudioTrimmer
      uri="file:///anthem.m4a"
      name="Anthem.m4a"
      durationMs={THREE_MIN}
      initialClip={{ startMs: 0, lengthMs: 15_000 }}
      saveLabel="Save reward"
      busy={false}
      message={null}
      onSave={onSave}
      onCancel={jest.fn()}
      {...over}
    />,
  );
  await act(async () => {}); // waveform resolves
  return onSave;
};

beforeEach(() => jest.clearAllMocks());

describe('choosing the part of a sound that plays (D-057)', () => {
  it('offers the whole sound and every length shorter than it', async () => {
    await render();
    for (const label of ['Full', '15 s', '30 s', '45 s', '1 min'])
      expect(screen.getByRole('tab', { name: label })).toBeTruthy();
    expect(screen.getByTestId('trim-range')).toHaveTextContent('0:00 – 0:15');
    expect(mockPlayer.seekTo).toHaveBeenCalledWith(0); // the preview starts on open
  });

  it('only offers lengths shorter than a short sound', async () => {
    await render({ durationMs: 40_000 });
    expect(screen.getByRole('tab', { name: '30 s' })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: '45 s' })).toBeNull();
    expect(screen.queryByRole('tab', { name: '1 min' })).toBeNull();
  });

  it('slides the window along the sound and saves that part', async () => {
    const onSave = await render();
    await fireEvent.press(screen.getByRole('tab', { name: '30 s' }));
    expect(screen.getByTestId('trim-range')).toHaveTextContent('0:00 – 0:30');
    await fireEvent.scroll(screen.getByTestId('trim-scroll'), {
      nativeEvent: { contentOffset: { x: 60_000 * pxPerMs(30_000), y: 0 } },
    });
    expect(screen.getByTestId('trim-range')).toHaveTextContent('1:00 – 1:30');
    await fireEvent.press(screen.getByTestId('trim-save'));
    expect(onSave).toHaveBeenCalledWith({ startMs: 60_000, lengthMs: 30_000 });
  });

  it('never lets the window run past the end', async () => {
    await render();
    await fireEvent.scroll(screen.getByTestId('trim-scroll'), {
      nativeEvent: { contentOffset: { x: 10 * THREE_MIN * pxPerMs(15_000), y: 0 } },
    });
    expect(screen.getByTestId('trim-range')).toHaveTextContent('2:45 – 3:00');
  });

  it('keeps the whole sound when Full is chosen', async () => {
    const onSave = await render();
    await fireEvent.press(screen.getByRole('tab', { name: 'Full' }));
    expect(screen.getByTestId('trim-range')).toHaveTextContent('Whole sound, 3:00');
    await fireEvent.press(screen.getByTestId('trim-save'));
    expect(onSave).toHaveBeenCalledWith(null);
  });

  it('lets VoiceOver move the part five seconds at a time', async () => {
    const onSave = await render({ initialClip: { startMs: 30_000, lengthMs: 15_000 } });
    await fireEvent(screen.getByTestId('trim-timeline'), 'accessibilityAction', {
      nativeEvent: { actionName: 'increment' },
    });
    expect(screen.getByTestId('trim-range')).toHaveTextContent('0:35 – 0:50');
    await fireEvent.press(screen.getByTestId('trim-save'));
    expect(onSave).toHaveBeenCalledWith({ startMs: 35_000, lengthMs: 15_000 });
  });

  it('pauses and plays the preview', async () => {
    await render();
    await fireEvent.press(screen.getByLabelText('Pause preview'));
    expect(mockPlayer.pause).toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Play preview'));
    expect(mockPlayer.seekTo).toHaveBeenCalledTimes(2);
  });
});
