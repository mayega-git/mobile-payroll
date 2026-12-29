import React from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/shared/ui/theme';

/** Proportion bar, `ratio` between 0 and 1. */
export function Bar({ ratio }: { ratio: number }) {
  const percent = Math.round(Math.min(1, Math.max(0, Number.isFinite(ratio) ? ratio : 0)) * 100);
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }} style={styles.track}>
      <View style={[styles.fill, { width: `${percent}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: radius.md, backgroundColor: colors.border, overflow: 'hidden', marginTop: spacing.xs },
  fill: { height: 8, backgroundColor: colors.primary },
});
