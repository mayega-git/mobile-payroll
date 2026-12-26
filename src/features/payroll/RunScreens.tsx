import { router, type Href } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { useCan } from '@/features/auth';
import { Badge } from '@/shared/ui/Badge';
import { InfoRow, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';

import { money, NEXT_ACTION, post, RUN_STATUS, text, useResource, type Row } from './api';
import { attempt, confirm, FormSheet, LinkRow, Screen, Status, styles, toBody, type Field } from './components';
import { useEmployees } from './resources';

const RUN_TYPES: Record<string, string> = {
  REGULAR: 'Mensuel',
  COMPLEMENTARY: 'Complémentaire',
  THIRTEENTH_MONTH: '13e mois',
  EXCEPTIONAL_BONUS: 'Prime exceptionnelle',
};
const open = (path: string) => router.push(path as Href);
const statusLabel = (run: Row) => RUN_STATUS[text(run, 'status')] ?? text(run, 'status');
const byPeriodDesc = (a: Row, b: Row) => text(b, 'periode').localeCompare(text(a, 'periode'));

export function RunsScreen() {
  const resource = useResource<Row[]>('/api/payroll/runs');
  const canRun = useCan('hrm:payroll:run');
  const [creating, setCreating] = useState(false);
  const agencies = useResource<Row[]>(canRun ? '/api/agencies' : null);
  const fields: Field[] = [
    { key: 'period', label: 'Période', type: 'month', required: true, initial: new Date().toISOString().slice(0, 7) },
    {
      key: 'runType',
      label: 'Type de cycle',
      required: true,
      initial: 'REGULAR',
      options: [
        { value: 'REGULAR', label: 'Mensuel' },
        { value: 'COMPLEMENTARY', label: 'Complémentaire' },
        { value: 'THIRTEENTH_MONTH', label: '13e mois' },
        { value: 'EXCEPTIONAL_BONUS', label: 'Prime exceptionnelle' },
      ],
    },
    {
      key: 'agencyId',
      label: 'Agence (toutes si vide)',
      options: (agencies.data ?? []).map((a) => ({ value: String(a.id), label: text(a, 'name') || text(a, 'code') })),
    },
  ];

  return (
    <Screen title="Cycles de paie" subtitle="Calcul, validation et paiement" testID="payroll-runs-screen">
      {canRun ? (
        <PrimaryButton testID="new-run" label="Nouveau cycle" icon="add" onPress={() => setCreating(true)} />
      ) : null}
      <Status resource={resource} empty={resource.data?.length === 0 && 'Aucun cycle de paie.'} />
      {[...(resource.data ?? [])].sort(byPeriodDesc).map((run) => (
        <LinkRow
          key={run.id}
          testID={`run-${run.id}`}
          title={`${text(run, 'periode')} · ${statusLabel(run)}`}
          detail={`${text(run, 'nbEmployes') || 0} salariés · ${money(run.totalNet, text(run, 'currency'))}`}
          onPress={() => open(`/run/${run.id}`)}
        />
      ))}
      <FormSheet
        visible={creating}
        title="Nouveau cycle"
        submitLabel="Calculer le cycle"
        fields={fields}
        onClose={() => setCreating(false)}
        onSubmit={async (values) => {
          await post('/api/payroll/runs', toBody(fields, values));
          resource.reload();
        }}
      />
    </Screen>
  );
}

export function RunScreen({ runId }: { runId: string }) {
  const resource = useResource<Row>(`/api/payroll/runs/${runId}`);
  const entries = useResource<Row[]>(`/api/payroll/runs/${runId}/entries`);
  const { nameOf } = useEmployees();
  const canRun = useCan('hrm:payroll:run');
  const canValidate = useCan('hrm:payroll:validate');
  const canPost = useCan('accounting:post');
  const [rejecting, setRejecting] = useState(false);
  const run = resource.data;
  const status = text(run, 'status');
  const next = NEXT_ACTION[status];
  // As on the web: validating is a payroll right, the following steps belong to accounting.
  const canAct = next?.action === 'validate' ? canValidate : canPost;
  const underReview = status === 'CALCULATED' || status === 'REVIEW';
  const reload = () => {
    resource.reload();
    entries.reload();
  };
  const rejectFields: Field[] = [{ key: 'reason', label: 'Motif du rejet', required: true }];

  return (
    <Screen title={run ? `Cycle ${text(run, 'periode')}` : 'Cycle'} back testID="payroll-run-screen">
      <Status resource={resource} />
      {run ? (
        <WhiteCard>
          <View style={styles.linkRow}>
            <Text style={[styles.title, styles.flex]}>{RUN_TYPES[text(run, 'runType')] ?? text(run, 'runType')}</Text>
            <Badge label={statusLabel(run)} />
          </View>
          <InfoRow label="Salariés" value={text(run, 'nbEmployes') || '0'} />
          <InfoRow label="Brut" value={money(run.totalGross, text(run, 'currency'))} />
          <InfoRow label="Retenues salariales" value={money(run.totalEmployeeDeductions, text(run, 'currency'))} />
          <InfoRow label="Charges patronales" value={money(run.totalEmployerCharges, text(run, 'currency'))} />
          <InfoRow label="Net à payer" value={money(run.totalNet, text(run, 'currency'))} highlight />
          {run.rejectionReason ? <InfoRow label="Motif du rejet" value={text(run, 'rejectionReason')} /> : null}
        </WhiteCard>
      ) : null}
      {run ? (
        <Text style={styles.muted}>
          1 · Variables, 2 · Calcul, 3 · Vérification, 4 · Approbation comptable, 5 · Paiement
        </Text>
      ) : null}
      {next && canAct ? (
        <PrimaryButton
          testID={`run-action-${next.action}`}
          label={next.label}
          onPress={() =>
            confirm(next.label, `Cycle ${text(run, 'periode')} : ${money(run?.totalNet)} nets.`, () =>
              void attempt(() => post(`/api/payroll/runs/${runId}/${next.action}`), reload),
            )
          }
        />
      ) : null}
      {underReview && canValidate ? (
        <PrimaryButton testID="run-reject" label="Rejeter" variant="dangerSoft" onPress={() => setRejecting(true)} />
      ) : null}
      {canRun && (underReview || status === 'REJECTED') ? (
        <PrimaryButton
          testID="run-recalculate"
          label="Recalculer"
          variant="outline"
          onPress={() =>
            confirm('Recalculer', 'Les bulletins du cycle seront refaits.', () =>
              void attempt(
                () => post('/api/payroll/runs', { period: run?.periode, runType: run?.runType }),
                () => router.back(),
              ),
            )
          }
        />
      ) : null}
      {run ? (
        <LinkRow
          title="Déclarations du cycle"
          detail="CNPS, DIPE, IRPP"
          onPress={() => open(`/section/declarations?runId=${runId}`)}
        />
      ) : null}
      <Text accessibilityRole="header" style={styles.title}>Bulletins</Text>
      <Status resource={entries} empty={entries.data?.length === 0 && 'Aucun bulletin dans ce cycle.'} />
      {(entries.data ?? []).map((entry) => (
        <LinkRow
          key={entry.id}
          testID={`entry-${entry.id}`}
          title={nameOf(entry.employeeId)}
          detail={`Net ${money(entry.net, text(entry, 'currency'))}`}
          onPress={() => open(`/entry/${entry.id}`)}
        />
      ))}
      <FormSheet
        visible={rejecting}
        title="Rejeter le cycle"
        submitLabel="Rejeter"
        fields={rejectFields}
        onClose={() => setRejecting(false)}
        onSubmit={async (values) => {
          await post(`/api/payroll/runs/${runId}/reject`, toBody(rejectFields, values));
          reload();
        }}
      />
    </Screen>
  );
}

export function EntryScreen({ entryId }: { entryId: string }) {
  const resource = useResource<Row | Row[]>(`/api/payroll/entries/${entryId}`);
  const canRun = useCan('hrm:payroll:run');
  const [done, setDone] = useState<string | null>(null);
  const data = resource.data;
  const lines: Row[] = Array.isArray(data) ? data : ((data?.lines as Row[] | undefined) ?? []);

  return (
    <Screen title="Bulletin" back testID="payroll-entry-screen">
      <Status resource={resource} empty={data !== null && lines.length === 0 && 'Aucune ligne.'} />
      {lines.length > 0 ? (
        <WhiteCard>
          {lines.map((line, index) => (
            <InfoRow
              key={line.id ?? index}
              label={text(line, 'libelle') || text(line, 'payElementCode')}
              value={money(line.montant)}
            />
          ))}
        </WhiteCard>
      ) : null}
      {canRun && data !== null ? (
        <PrimaryButton
          testID="entry-document"
          label="Générer le bulletin signé"
          variant="outline"
          onPress={() =>
            void attempt(
              async () => {
                const doc = await post<Row>(`/api/payroll/documents/payslip?entryId=${entryId}`);
                setDone(`Bulletin créé : ${text(doc, 'fileName')} (code ${text(doc, 'verificationCode')})`);
              },
              () => undefined,
            )
          }
        />
      ) : null}
      {done ? <Text style={styles.muted}>{done}</Text> : null}
    </Screen>
  );
}
