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
 */
export const Text = forwardRef<RNText, TextProps>(function Text({ style, ...rest }, ref) {
  return <RNText ref={ref} {...rest} style={[BASE, style]} />;
});
// The instance type keeps its React Native name, as with a class (useRef<Text>).
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type Text = RNText;

export const TextInput = forwardRef<RNTextInput, TextInputProps>(function TextInput(
  { style, ...rest },
  ref,
) {
  return <RNTextInput ref={ref} {...rest} style={[BASE, style]} />;
});
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type TextInput = RNTextInput;

const BASE = { fontFamily: FONT.text };
