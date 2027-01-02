import { act, fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../test/renderHelpers';
import { preferences } from '../../platform/preferences/preferences';
import { getTheme, setTheme, THEMES } from '../../shared/theme';
import { ThemeScreen } from '../app-settings/ThemeScreen';

describe('choosing a theme (D-062)', () => {
  afterEach(async () => {
    await act(async () => setTheme('evergreen'));
  });

  it('shows every theme, with the one in use selected and described', async () => {
    await renderWithProviders(<ThemeScreen />);
    THEMES.forEach((t) =>
      expect(screen.getByRole('radio', { name: `${t.name}. ${t.change}` })).toBeTruthy(),
    );
    expect(screen.getByTestId('theme-evergreen')).toBeSelected();
    expect(screen.getByLabelText('Original. Green to indigo, as on the app icon.')).toBeTruthy();
  });

  it('applies and keeps the choice at once', async () => {
    const save = jest.spyOn(preferences, 'setThemeId').mockImplementation(() => {});
    await renderWithProviders(<ThemeScreen />);
    await fireEvent.press(screen.getByTestId('theme-tea'));
    expect(getTheme().id).toBe('tea');
    expect(save).toHaveBeenCalledWith('tea');
    expect(screen.getByTestId('theme-tea')).toBeSelected();
    expect(screen.getByTestId('theme-evergreen')).not.toBeSelected();
    expect(screen.getByLabelText('Tea. Pale gold steeping to amber.')).toBeTruthy();

    // Tapping it again only replays the dial.
    await fireEvent.press(screen.getByTestId('theme-tea'));
    expect(save).toHaveBeenCalledTimes(1);
  });
});
