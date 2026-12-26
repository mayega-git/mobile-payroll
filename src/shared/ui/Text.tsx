import React from 'react';
import {
  Text as RNText,
  TextInput as RNTextInput,
  StyleSheet,
  type TextProps,
  type TextStyle,
} from 'react-native';

import { fontForWeight } from './theme';

/** Android ignores fontWeight on custom fonts, so each weight maps to its own family. */
function withFont(style: TextProps['style']): TextStyle {
  const flat: TextStyle = StyleSheet.flatten(style) ?? {};
  return { ...flat, fontFamily: fontForWeight(flat.fontWeight), fontWeight: 'normal' };
}

export function Text({ style, ...props }: TextProps) {
  return <RNText {...props} style={withFont(style)} />;
}

export function TextInput({ style, ...props }: React.ComponentProps<typeof RNTextInput>) {
  return <RNTextInput {...props} style={withFont(style)} />;
}
