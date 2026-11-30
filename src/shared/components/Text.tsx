import { forwardRef } from 'react';
import {
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
} from 'react-native';

import { FONT } from '../theme';

/**
 * The app's Text and TextInput: React Native's, set in the app typeface
 * (FONT.text) unless a style names another. Every screen imports these, so
 * the typeface is chosen in one place.
 *
 * Text grows with the user's Dynamic Type setting up to MAX_SCALE. Beyond it,
 * the Dashboard grid, the ring and the action row would clip or wrap mid-word.
 */
export const Text = forwardRef<RNText, TextProps>(function Text({ style, ...rest }, ref) {
  return <RNText ref={ref} maxFontSizeMultiplier={MAX_SCALE} {...rest} style={[BASE, style]} />;
});
// The instance type keeps its React Native name, as with a class (useRef<Text>).
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type Text = RNText;

export const TextInput = forwardRef<RNTextInput, TextInputProps>(function TextInput(
  { style, ...rest },
  ref,
) {
  return (
    <RNTextInput ref={ref} maxFontSizeMultiplier={MAX_SCALE} {...rest} style={[BASE, style]} />
  );
});
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type TextInput = RNTextInput;

const BASE = { fontFamily: FONT.text };
const MAX_SCALE = 1.3;
