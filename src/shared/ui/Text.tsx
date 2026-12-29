import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Text as RNText,
  TextInput as RNTextInput,
  StyleSheet,
  type TextProps,
  type TextStyle,
} from 'react-native';

import { translateShown } from '@/shared/i18n/tx';

import { fontForWeight } from './theme';

/** Android ignores fontWeight on custom fonts, so each weight maps to its own family. */
function withFont(style: TextProps['style']): TextStyle {
  const flat: TextStyle = StyleSheet.flatten(style) ?? {};
  return { ...flat, fontFamily: fontForWeight(flat.fontWeight), fontWeight: 'normal' };
}

/** Screens are written in French: what is displayed follows the chosen language. */
function useShown() {
  const { i18n } = useTranslation();
  const language = i18n?.language ?? 'fr';
  return (text: string) => translateShown(language, text);
}

export function Text({ style, children, ...props }: TextProps) {
  const shown = useShown();
  // `{'Total'} {n}` reaches us as several pieces: translate the sentence they form.
  const plain = Array.isArray(children) && children.every((c) => typeof c === 'string' || typeof c === 'number');
  return (
    <RNText {...props} style={withFont(style)}>
      {plain ? shown((children as (string | number)[]).join('')) : typeof children === 'string' ? shown(children) : children}
    </RNText>
  );
}

export function TextInput({ style, placeholder, ...props }: React.ComponentProps<typeof RNTextInput>) {
  const shown = useShown();
  return <RNTextInput {...props} placeholder={placeholder && shown(placeholder)} style={withFont(style)} />;
}
