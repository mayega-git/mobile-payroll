/** The web payroll charts, drawn with plain views and react-native-svg. */
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { InfoRow } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors, radius, spacing } from '@/shared/ui/theme';

import { money } from './api';

export type EvolutionPoint = { periode: string; gross: number; net: number; employerCharges: number; cost: number };

const MONTHS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
const month = (periode: string) => MONTHS[Number(periode.slice(5, 7)) - 1] ?? periode;
const BAR_HEIGHT = 140;

function Legend({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <View style={styles.legend}>
      {items.map(([label, color]) => (
        <View key={label} style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text style={styles.small}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

/** Monthly payroll cost split into net, withheld and employer charges. Tap a bar for its figures. */
export function CostBars({ points, currency }: { points: EvolutionPoint[]; currency?: string }) {
  const [picked, setPicked] = useState<string | null>(null);
  const current = points.find((p) => p.periode === picked) ?? points[points.length - 1];
  const largest = Math.max(1, ...points.map((p) => p.cost));
  const parts = (p: EvolutionPoint) =>
    [
      ['Net versé', p.net, colors.primary],
      ['Retenues', Math.max(0, p.gross - p.net), colors.arc],
      ['Charges patronales', p.employerCharges, colors.heroDark],
    ] as const;

  if (!current) return null;
  return (
    <View style={styles.gap}>
      <View style={styles.bars}>
        {points.map((point, index) => (
          <Pressable
            key={index}
            testID={`bar-${point.periode}`}
            accessibilityRole="button"
            accessibilityLabel={`${point.periode} : coût ${money(point.cost, currency)}`}
            accessibilityState={{ selected: point.periode === current.periode }}
            onPress={() => setPicked(point.periode)}
            style={styles.column}>
            <View style={styles.stack}>
              {parts(point).map(([label, value, color]) => (
                <View key={label} style={{ height: (value / largest) * BAR_HEIGHT, backgroundColor: color }} />
              ))}
            </View>
            <Text style={[styles.small, point.periode === current.periode && styles.strong]}>{month(point.periode)}</Text>
          </Pressable>
        ))}
      </View>
      <Legend items={parts(current).map(([label, , color]) => [label, color] as const)} />
      <InfoRow label={`Coût ${current.periode}`} value={money(current.cost, currency)} highlight />
      {parts(current).map(([label, value]) => (
        <InfoRow key={label} label={label} value={money(value, currency)} />
      ))}
    </View>
  );
}

const SIZE = 168;
const THICK = 24;
const RADIUS = (SIZE - THICK) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

/** Ring of the current cost: each slice with its amount below. */
export function CostDonut({
  slices,
  currency,
}: {
  slices: readonly { label: string; value: number; color: string }[];
  currency?: string;
}) {
  const sum = Math.max(1, slices.reduce((total, s) => total + s.value, 0));
  const arcs = slices.map((slice, i) => ({
    ...slice,
    length: (slice.value / sum) * LENGTH,
    start: (slices.slice(0, i).reduce((total, s) => total + s.value, 0) / sum) * LENGTH,
  }));
  return (
    <View style={styles.gap}>
      <View style={styles.donut} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke={colors.surfaceMuted} strokeWidth={THICK} />
          {arcs.map((arc) => (
            <Circle
              key={arc.label}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke={arc.color}
              strokeWidth={THICK}
              strokeDasharray={[arc.length, LENGTH - arc.length]}
              strokeDashoffset={-arc.start}
              // Start at twelve o'clock.
              // SVG attribute: `rotation`/`origin` emit an invalid DOM property on web.
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            />
          ))}
        </Svg>
      </View>
      {slices.map((slice) => (
        <View key={slice.label} style={styles.sliceRow}>
          <View style={[styles.dot, { backgroundColor: slice.color }]} />
          <View style={styles.flex}>
            <InfoRow label={slice.label} value={money(slice.value, currency)} />
          </View>
        </View>
      ))}
    </View>
  );
}

const WIDTH = 320;
const HEIGHT = 130;
const PAD = 8;

/** Gross payroll over the last periods, oldest first. */
export function TrendLine({ points }: { points: { periode: string; value: number }[] }) {
  const largest = Math.max(1, ...points.map((p) => p.value));
  const at = points.map((p, i) => ({
    x: PAD + (points.length > 1 ? (i * (WIDTH - 2 * PAD)) / (points.length - 1) : (WIDTH - 2 * PAD) / 2),
    y: PAD + (1 - p.value / largest) * (HEIGHT - 2 * PAD),
  }));
  const line = at.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  return (
    <View
      accessible
      accessibilityLabel={points.map((p) => `${p.periode} : ${money(p.value)}`).join(', ')}
      style={styles.gap}>
      <Text style={styles.small}>Maximum : {money(largest)}</Text>
      <Svg width="100%" height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        <Path d={`M${PAD},${HEIGHT - PAD} L${WIDTH - PAD},${HEIGHT - PAD}`} stroke={colors.border} strokeWidth={1} />
        {at.length > 1 ? <Path d={line} fill="none" stroke={colors.primary} strokeWidth={3} /> : null}
        {at.map((p, i) => (
          // A month can hold several runs: the position is the identity.
          <Circle key={i} cx={p.x} cy={p.y} r={4} fill={colors.surface} stroke={colors.primary} strokeWidth={2} />
        ))}
      </Svg>
      <View style={styles.axis}>
        {points.map((p, i) => (
          <Text key={i} style={styles.small}>
            {month(p.periode)}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.sm },
  flex: { flex: 1 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  column: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', minHeight: BAR_HEIGHT + 20, gap: spacing.xs },
  stack: { width: '100%', maxWidth: 36, flexDirection: 'column-reverse', borderRadius: radius.sm, overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: 10, height: 10, borderRadius: 3 },
  small: { fontSize: 11, color: colors.textSecondary },
  strong: { fontWeight: '700', color: colors.textPrimary },
  donut: { alignItems: 'center' },
  sliceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
});
