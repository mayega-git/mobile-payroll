import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Calendar } from '@/shared/ui/Calendar';
import { Icon } from '@/shared/ui/Icon';
import { BrandHeader, PrimaryButton, ScreenFrame, WhiteCard } from '@/shared/ui/Primitives';
import { HeaderTools } from '@/shared/ui/HeaderTools';
import { Text, TextInput } from '@/shared/ui/Text';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';

import { errorText, type Row } from './api';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

type PageProps = { visible: boolean; title: string; onClose: () => void };

/** The open form among the direct children of a screen: it replaces the screen content. */
const openPage = (children: React.ReactNode) =>
  React.Children.toArray(children).find(
    (child): child is React.ReactElement<PageProps> =>
      React.isValidElement<PageProps>(child) && (child.type as { isPage?: boolean }).isPage === true && child.props.visible,
  );

/** Makes the Android back button leave the form instead of the screen. */
export function PageBody({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => listener.remove();
  }, [onClose]);
  return <View style={styles.gap}>{children}</View>;
}

export function Screen({
  title,
  subtitle,
  badge,
  back,
  testID,
  children,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  back?: boolean;
  testID?: string;
  children: React.ReactNode;
}) {
  const page = openPage(children);
  return (
    <ScreenFrame testID={testID}>
      <BrandHeader
        title={page ? page.props.title : title}
        subtitle={page ? undefined : subtitle}
        badgeText={badge}
        onBack={page ? page.props.onClose : back ? goBack : undefined}
        rightAction={page || back ? undefined : <HeaderTools />}
      />
      <ScrollView key={page ? 'page' : 'content'} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {page ?? children}
      </ScrollView>
    </ScreenFrame>
  );
}

/** Loading, error with retry, or the empty message. */
export function Status({
  resource,
  empty,
}: {
  resource: { loading: boolean; error: string | null; reload: () => void };
  empty?: string | false;
}) {
  if (resource.loading) {
    return <ActivityIndicator accessibilityLabel="Chargement" color={colors.primary} />;
  }
  if (resource.error) {
    return (
      <View style={styles.gap}>
        <Text accessibilityRole="alert" style={styles.error}>
          {resource.error}
        </Text>
        <PrimaryButton label="Réessayer" variant="outline" onPress={resource.reload} />
      </View>
    );
  }
  return empty ? <Text style={styles.muted}>{empty}</Text> : null;
}

export function LinkRow({
  title,
  detail,
  onPress,
  testID,
}: {
  title: string;
  detail?: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable accessibilityRole="button" testID={testID} onPress={onPress}>
      <WhiteCard style={styles.linkRow}>
        <View style={styles.flex}>
          <Text style={styles.title}>{title}</Text>
          {detail ? <Text style={styles.muted}>{detail}</Text> : null}
        </View>
        <Icon name="chevron-forward" color={colors.textTertiary} />
      </WhiteCard>
    </Pressable>
  );
}

/** Asks before an action that moves money or cannot be undone. */
export function confirm(title: string, message: string, onConfirm: () => void) {
  Alert.alert(title, message, [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Confirmer', onPress: onConfirm },
  ]);
}

export async function attempt(action: () => Promise<unknown>, done: () => void) {
  try {
    await action();
    done();
  } catch (error) {
    Alert.alert('Action impossible', errorText(error));
  }
}

export type Option = { value: string; label: string; group?: string };

export type Field = {
  key: string;
  label: string;
  /** `multi`: every option is ticked; the value holds the unticked ones, comma separated. */
  type?: 'text' | 'number' | 'date' | 'month' | 'multiline' | 'secret' | 'multi' | 'bands';
  /** `multi` only: keeps the options whose group is the value of this other field, and those without a group. */
  filterBy?: string;
  options?: readonly Option[];
  required?: boolean;
  initial?: string;
};

export type Values = Record<string, string>;

const inGroup = (option: Option, group: string | undefined) => !group || !option.group || option.group === group;

/** Ticked options of a `multi` field, given the current values of the form. */
export function ticked(field: Field, values: Values): Option[] {
  const off = new Set((values[field.key] ?? '').split(','));
  const group = field.filterBy ? values[field.filterBy] : '';
  return (field.options ?? []).filter((o) => inGroup(o, group) && !off.has(o.value));
}

const PATTERNS = { date: /^\d{4}-\d{2}-\d{2}$/, month: /^\d{4}-\d{2}$/ };

/** French keyboards type a decimal comma. */
const toNumber = (value: string) => Number(value.replace(',', '.'));

/** Returns the first problem, or null when the values can be sent. */
export function validate(fields: readonly Field[], values: Values): string | null {
  for (const field of fields) {
    const value = (values[field.key] ?? '').trim();
    if (!value) {
      if (field.required) return `${field.label} : champ obligatoire.`;
      continue;
    }
    if (field.type === 'number' && !Number.isFinite(toNumber(value))) return `${field.label} : nombre attendu.`;
    if (field.type === 'date' && !PATTERNS.date.test(value)) return `${field.label} : format AAAA-MM-JJ.`;
    if (field.type === 'month' && !PATTERNS.month.test(value)) return `${field.label} : format AAAA-MM.`;
  }
  return null;
}

/** Drops empty fields and converts numbers. Secrets are sent exactly as typed. */
export function toBody(fields: readonly Field[], values: Values): Row {
  const body: Row = {};
  for (const field of fields) {
    const value = field.type === 'secret' ? values[field.key] : values[field.key]?.trim();
    if (value) body[field.key] = field.type === 'number' ? toNumber(value) : value;
  }
  return body;
}

function MultiChoice({ field, values, onChange }: { field: Field; values: Values; onChange: (value: string) => void }) {
  const group = field.filterBy ? values[field.filterBy] : '';
  const off = new Set((values[field.key] ?? '').split(',').filter(Boolean));
  return (
    <View style={styles.gap}>
      <Text style={styles.muted}>{ticked(field, values).length} sélectionné(s)</Text>
      <View style={styles.options}>
        {(field.options ?? [])
          .filter((o) => inGroup(o, group))
          .map((option) => {
            const selected = !off.has(option.value);
            return (
              <Pressable
                key={option.value}
                testID={`option-${field.key}-${option.value}`}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                onPress={() => {
                  if (selected) off.add(option.value);
                  else off.delete(option.value);
                  onChange([...off].join(','));
                }}
                style={[styles.option, selected && styles.optionSelected]}>
                <Text style={styles.label}>
                  {selected ? '✓ ' : ''}
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
      </View>
    </View>
  );
}

/** Band rows, kept as one `min;max;value` line each. */
function Bands({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const lines = (value || ';;').split('\n').map((line) => line.split(';'));
  const change = (row: number, cell: number, next: string) =>
    onChange(
      lines
        .map((cells, i) => [0, 1, 2].map((c) => (i === row && c === cell ? next.replace(/[;\n]/g, '') : (cells[c] ?? ''))).join(';'))
        .join('\n'),
    );
  return (
    <View style={styles.gap}>
      {lines.map((cells, row) => (
        <View key={row} style={styles.linkRow}>
          {['De', 'À', 'Valeur'].map((label, cell) => (
            <TextInput
              key={label}
              testID={`band-${row}-${cell}`}
              accessibilityLabel={`${label}, tranche ${row + 1}`}
              placeholder={label}
              keyboardType="numeric"
              value={cells[cell] ?? ''}
              onChangeText={(next: string) => change(row, cell, next)}
              style={[styles.input, styles.bandCell]}
            />
          ))}
          {lines.length > 1 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Retirer la tranche ${row + 1}`}
              onPress={() => onChange(lines.filter((_, i) => i !== row).map((c) => c.join(';')).join('\n'))}>
              <Text style={styles.label}>✕</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
      <PrimaryButton testID="add-band" label="Ajouter une tranche" variant="outline" onPress={() => onChange(`${value || ';;'}\n;;`)} />
    </View>
  );
}

type FormProps = {
  fields: readonly Field[];
  submitLabel?: string;
  onClose: () => void;
  onSubmit: (values: Values) => Promise<unknown>;
};

/** A form shown as a page with a back button. Must be a direct child of `Screen`. */
export function FormSheet({ visible, ...form }: FormProps & PageProps) {
  return visible ? (
    <PageBody onClose={form.onClose}>
      <Form {...form} />
    </PageBody>
  ) : null;
}
FormSheet.isPage = true;

function Form({ fields, submitLabel = 'Enregistrer', onClose, onSubmit }: FormProps) {
  const [values, setValues] = useState<Values>(() =>
    Object.fromEntries(fields.map((f) => [f.key, f.initial ?? ''])),
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (key: string, value: string) => setValues((prev) => ({ ...prev, [key]: value }));

  const submit = async () => {
    const problem = validate(fields, values);
    if (problem) return setError(problem);
    setError(null);
    setBusy(true);
    try {
      await onSubmit(values);
      onClose();
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.gap}>
      {fields.map((field) => (
        <View key={field.key} style={styles.field}>
          <Text style={styles.label}>
            {field.label}
            {field.required ? ' *' : ''}
          </Text>
          {field.type === 'bands' ? (
            <Bands value={values[field.key] ?? ''} onChange={(value) => set(field.key, value)} />
          ) : field.type === 'multi' ? (
            <MultiChoice field={field} values={values} onChange={(value) => set(field.key, value)} />
          ) : field.options ? (
            <View style={styles.options}>
              {field.options.map((option) => {
                const selected = values[field.key] === option.value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    testID={`option-${field.key}-${option.value}`}
                    onPress={() => set(field.key, option.value)}
                    style={[styles.option, selected && styles.optionSelected]}>
                    <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{option.label}</Text>
                  </Pressable>
                );
              })}
              {field.options.length === 0 ? <Text style={styles.muted}>Aucun choix disponible.</Text> : null}
            </View>
          ) : (
            <TextInput
              testID={`field-${field.key}`}
              accessibilityLabel={field.label}
              value={values[field.key]}
              onChangeText={(value: string) => set(field.key, value)}
              keyboardType={field.type === 'number' ? 'numeric' : 'default'}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry={field.type === 'secret'}
              multiline={field.type === 'multiline'}
              placeholder={field.type === 'date' ? 'AAAA-MM-JJ' : field.type === 'month' ? 'AAAA-MM' : undefined}
              style={[styles.input, field.type === 'multiline' && styles.multiline]}
            />
          )}
          {field.type === 'date' ? <Calendar value={values[field.key] ?? ''} onSelect={(date) => set(field.key, date)} /> : null}
        </View>
      ))}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <PrimaryButton
        testID="form-submit"
        label={busy ? 'Envoi…' : submitLabel}
        disabled={busy}
        onPress={() => void submit()}
      />
    </View>
  );
}

export const styles = StyleSheet.create({
  bandCell: { flex: 1, minWidth: 0 },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  flex: { flex: 1 },
  gap: { gap: spacing.md },
  search: {
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: TOUCH_TARGET_MIN },
  title: { fontSize: 16, fontWeight: '600', color: colors.textPrimary },
  muted: { fontSize: 13, color: colors.textSecondary },
  error: { fontSize: 14, color: colors.dangerText },
  field: { gap: spacing.xs },
  label: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  input: {
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
  },
  multiline: { minHeight: 120, textAlignVertical: 'top', paddingTop: spacing.sm },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: {
    minHeight: TOUCH_TARGET_MIN,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  optionSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  optionText: { fontSize: 14, color: colors.textPrimary },
  optionTextSelected: { color: '#FFFFFF', fontWeight: '600' },
});
