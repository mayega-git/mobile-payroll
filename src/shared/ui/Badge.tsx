import React from 'react';
import {
  StyleSheet,
  View,
} from 'react-native';

import type { BadgeTone } from '../lib/status';
import { badgePalette, radius, spacing } from './theme';
import { Text } from '@/shared/ui/Text';

type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  testID?: string;
};

export function Badge({ label, tone = 'gray', testID }: BadgeProps) {
  const palette = badgePalette[tone];
  return (
    <View
      testID={testID}
      accessibilityRole="text"
      style={[styles.container, { backgroundColor: palette.bg }]}>
      <Text style={[styles.text, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});
