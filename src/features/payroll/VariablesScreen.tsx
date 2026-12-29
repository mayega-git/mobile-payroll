import React, { useState } from 'react';
import { View } from 'react-native';

import { useCan } from '@/features/auth';
import { Badge } from '@/shared/ui/Badge';
import { HeroDarkCard, InfoRow, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text, TextInput } from '@/shared/ui/Text';

import { employeeName, money, post, text, useResource, type Row } from './api';
import { FormSheet, Screen, Status, styles, toBody, type Field } from './components';
import { useEmployees } from './resources';

const NUMBERS: [string, string][] = [
  ['overtimeHoursDay', 'HS jour'],
  ['overtimeHoursNight', 'HS nuit'],
  ['overtimeHoursSundayHoliday', 'HS dimanche et fériés'],
  ['bonuses', 'Primes (XAF)'],
  ['unpaidAbsenceDays', 'Absences (jours)'],
  ['advances', 'Avances (XAF)'],
  ['workedDaysOverride', 'Jours travaillés (vide : jours ouvrés du mois)'],
];

const shift = (period: string, months: number) => {
  const [year = 0, month = 1] = period.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + months, 1)).toISOString().slice(0, 7);
};

/** Monthly variables: every employee of the roster, captured or not, as on the web. */
export function VariablesScreen({ back = false }: { back?: boolean }) {
  const [period, setPeriod] = useState(() => new Date().toISOString().slice(0, 7));
  const resource = useResource<Row[]>(`/api/payroll/variables?period=${period}`);
  const { resource: roster, employees } = useEmployees();
  const canRun = useCan('hrm:payroll:run');
  const [editing, setEditing] = useState<Row | null>(null);
  const [search, setSearch] = useState('');

  const saved = (resource.data ?? []).filter((v) => (v.periode ?? period) === period);
  const active = employees.filter((e) => e.active !== false);
  const sum = (keys: string[]) => saved.reduce((total, row) => total + keys.reduce((s, k) => s + Number(row[k] ?? 0), 0), 0);
  const needle = search.trim().toLowerCase();
  const current = saved.find((v) => v.employeeId === editing?.id);
  const fields: Field[] = NUMBERS.map(([key, label]) => ({
    key,
    label,
    type: 'number',
    initial: current ? text(current, key) : '',
  }));

  return (
    <Screen title="Variables mensuelles" subtitle="Éléments du mois avant le calcul de la paie" back={back} testID="variables-screen">
      <View style={styles.linkRow}>
        <PrimaryButton label="Mois précédent" variant="outline" onPress={() => setPeriod(shift(period, -1))} />
        <Text style={[styles.title, styles.flex]}>{period}</Text>
        <PrimaryButton label="Mois suivant" variant="outline" onPress={() => setPeriod(shift(period, 1))} />
      </View>
      <HeroDarkCard>
        <InfoRow label="Employés concernés" value={String(active.length)} />
        <InfoRow label="Saisies effectuées" value={`${saved.length} / ${active.length}`} />
        <InfoRow label="Heures supplémentaires" value={String(sum(['overtimeHoursDay', 'overtimeHoursNight', 'overtimeHoursSundayHoliday']))} />
        <InfoRow label="Primes du mois" value={money(sum(['bonuses']))} />
      </HeroDarkCard>
      <TextInput accessibilityLabel="Rechercher un salarié" placeholder="Rechercher un salarié…" value={search} onChangeText={setSearch} style={styles.search} />
      <Status resource={roster} empty={roster.data?.length === 0 && 'Aucun salarié actif pour cette organisation.'} />
      <Status resource={resource} />
      {active
        .filter((e) => !needle || employeeName(e).toLowerCase().includes(needle))
        .map((employee) => {
          const row = saved.find((v) => v.employeeId === employee.id);
          return (
            <WhiteCard key={employee.id}>
              <View style={styles.linkRow}>
                <Text style={[styles.title, styles.flex]}>{employeeName(employee)}</Text>
                <Badge label={row ? (row.locked === true ? 'Verrouillé' : 'Saisi') : 'Non saisi'} />
              </View>
              {row ? NUMBERS.filter(([key]) => row[key]).map(([key, label]) => <InfoRow key={key} label={label} value={text(row, key)} />) : null}
              {canRun && row?.locked !== true ? (
                <PrimaryButton
                  testID={`capture-${employee.id}`}
                  label={row ? 'Modifier' : 'Saisir'}
                  variant="outline"
                  onPress={() => setEditing(employee)}
                />
              ) : null}
              {row?.locked === true ? (
                <Text style={styles.muted}>Variables figées : le cycle de paie a été lancé pour cette période.</Text>
              ) : null}
            </WhiteCard>
          );
        })}
      <FormSheet
        visible={editing !== null}
        title={`Variables de ${employeeName(editing ?? undefined)}`}
        fields={fields}
        onClose={() => setEditing(null)}
        onSubmit={async (values) => {
          await post('/api/payroll/variables', { ...toBody(fields, values), employeeId: editing?.id, period });
          resource.reload();
        }}
      />
    </Screen>
  );
}
