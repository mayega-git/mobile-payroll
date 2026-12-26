import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/shared/ui/Text';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDate = (year: number, month: number, day: number) => `${year}-${pad(month + 1)}-${pad(day)}`;

/** Weeks of a month, Monday first; null is a blank cell. */
export function monthCells(year: number, month: number): (number | null)[] {
  const lead = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
}

export function Calendar({ value, onSelect }: { value: string; onSelect: (date: string) => void }) {
  const [shown, setShown] = useState(() => {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : new Date();
    return { year: base.getUTCFullYear(), month: base.getUTCMonth() };
  });
  const move = (delta: number) => {
    const next = new Date(Date.UTC(shown.year, shown.month + delta, 1));
    setShown({ year: next.getUTCFullYear(), month: next.getUTCMonth() });
  };
  const title = new Date(Date.UTC(shown.year, shown.month, 1)).toLocaleDateString('fr-FR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  return (
    <View style={styles.box}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Mois précédent" onPress={() => move(-1)} style={styles.nav}>
          <Text style={styles.navText}>‹</Text>
        </Pressable>
        <Text style={styles.title}>{title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Mois suivant" onPress={() => move(1)} style={styles.nav}>
          <Text style={styles.navText}>›</Text>
        </Pressable>
      </View>
      <View style={styles.grid}>
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((day, i) => (
          <Text key={i} style={[styles.cell, styles.weekday]}>
            {day}
          </Text>
        ))}
        {monthCells(shown.year, shown.month).map((day, i) => {
          if (day === null) return <View key={`blank-${i}`} style={styles.cell} />;
          const date = isoDate(shown.year, shown.month, day);
          const selected = date === value;
          return (
            <Pressable
              key={date}
              testID={`day-${date}`}
              accessibilityRole="button"
              accessibilityLabel={date}
              accessibilityState={{ selected }}
              onPress={() => onSelect(date)}
              style={[styles.cell, selected && styles.selected]}>
              <Text style={[styles.day, selected && styles.selectedText]}>{day}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nav: { width: TOUCH_TARGET_MIN, height: TOUCH_TARGET_MIN, alignItems: 'center', justifyContent: 'center' },
  navText: { fontSize: 24, color: colors.primary },
  title: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.28%', minHeight: 40, alignItems: 'center', justifyContent: 'center', textAlign: 'center' },
  weekday: { fontSize: 12, color: colors.textSecondary, minHeight: 24 },
  day: { fontSize: 14, color: colors.textPrimary },
  selected: { backgroundColor: colors.primary, borderRadius: radius.md },
  selectedText: { color: '#FFFFFF', fontWeight: '700' },
});
