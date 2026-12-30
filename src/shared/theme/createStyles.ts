import { StyleSheet } from 'react-native';

import type { Theme } from './theme';
import { useTheme } from './themeStore';

/**
 * A component's StyleSheet, built from the theme in use:
 *
 *   const useStyles = createStyles(({ color, type }) => ({ title: { ...type.body } }));
 *   function Row() { const styles = useStyles(); ... }
 *
 * Built once per theme and cached, so it costs a lookup per render.
 */
export function createStyles<T extends StyleSheet.NamedStyles<T>>(
  factory: (theme: Theme) => T & StyleSheet.NamedStyles<T>,
): () => T {
  const cache = new WeakMap<Theme, T>();
  return function useStyles() {
    const theme = useTheme();
    let styles = cache.get(theme);
    if (!styles) {
      styles = StyleSheet.create(factory(theme));
      cache.set(theme, styles);
    }
    return styles;
  };
}
