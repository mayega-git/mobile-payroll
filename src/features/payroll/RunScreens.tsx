import { router, type Href } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { useCan } from '@/features/auth';
import { Badge } from '@/shared/ui/Badge';
import { Bar } from '@/shared/ui/Bar';
import { InfoRow, PillTabs, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';

import { employeeName, money, NEXT_ACTION, post, RUN_STATUS, text, useResource, type Row } from './api';
import { TrendLine } from './charts';
import { attempt, confirm, FormSheet, LinkRow, Screen, Status, styles, ticked, toBody, type Field } from './components';
import { CHANNELS } from './PayslipScreen';
import { useEmployees } from './resources';
import { RunPayslips } from './RunPayslips';

const RUN_TYPES: Record<string, string> = {
  REGULAR: 'Mensuel',
  COMPLEMENTARY: 'Complémentaire',
  THIRTEENTH_MONTH: '13e mois',
  EXCEPTIONAL_BONUS: 'Prime exceptionnelle',
};
const open = (path: string) => router.push(path as Href);
const PAYMENT_STATUS: Record<string, string> = { PENDING: 'En attente', PROCESSING: 'En cours', COMPLETED: 'Payé', FAILED: 'Échec' };
const statusLabel = (run: Row) => RUN_STATUS[text(run, 'status')] ?? text(run, 'status');
/** The web runs the current month only (local time). */
const currentPeriod = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
const byPeriodDesc = (a: Row, b: Row) => text(b, 'periode').localeCompare(text(a, 'periode'));

const STEPS = ['Variables', 'Calcul', 'Vérification', 'Approbation comptable', 'Paiement'];
/** Steps already behind a run in this status. */
const STEPS_DONE: Record<string, number> = { DRAFT: 1, CALCULATING: 1, CALCULATED: 2, REVIEW: 2, REJECTED: 2, VALIDATED: 3, APPROVED: 4, PAID: 5, POSTED: 5, CLOSED: 5 };

/** The run being worked on, as at the top of the web page: figures, steps, composition. */
function ActiveRun({ runs }: { runs: Row[] }) {
  const sorted = [...runs].sort(byPeriodDesc);
  const run = sorted.find((r) => !['PAID', 'POSTED', 'CLOSED', 'CANCELLED'].includes(text(r, 'status'))) ?? sorted[0]!;
  const currency = text(run, 'currency');
  const done = STEPS_DONE[text(run, 'status')] ?? 0;
  const parts: [string, number][] = [
    ['Net à payer', Number(run.totalNet ?? 0)],
    ['Retenues salariales', Number(run.totalEmployeeDeductions ?? 0)],
    ['Charges patronales', Number(run.totalEmployerCharges ?? 0)],
  ];
  const cost = parts.reduce((sum, [, value]) => sum + value, 0);
  return (
    <WhiteCard>
      <Text accessibilityRole="header" style={styles.title}>{`Cycle actif : ${text(run, 'periode')} · ${statusLabel(run)}`}</Text>
      <InfoRow label="Salariés payés" value={text(run, 'nbEmployes') || '0'} />
      <InfoRow label="Masse brute" value={money(run.totalGross, currency)} />
      {STEPS.map((step, index) => (
        <Text key={step} style={styles.muted}>{`${index < done ? '✓' : index === done ? '▶' : '·'} ${step}`}</Text>
      ))}
      {parts.map(([label, value]) => (
        <View key={label}>
          <InfoRow label={label} value={money(value, currency)} />
          <Bar ratio={cost > 0 ? value / cost : 0} />
        </View>
      ))}
      <FirstPayslip runId={String(run.id)} />
    </WhiteCard>
  );
}

function FirstPayslip({ runId }: { runId: string }) {
  const entries = useResource<Row[]>(`/api/payroll/runs/${runId}/entries`);
  const first = entries.data?.[0];
  return first ? <LinkRow testID="preview-payslip" title="Aperçu d’un bulletin" onPress={() => open(`/entry/${first.id}?runId=${runId}`)} /> : null;
}

export function RunsScreen() {
  const resource = useResource<Row[]>('/api/payroll/runs');
  const canRun = useCan('hrm:payroll:run');
  const [creating, setCreating] = useState(false);
  const [year, setYear] = useState('all');
  const years = [...new Set((resource.data ?? []).map((r) => text(r, 'periode').slice(0, 4)))].sort().reverse();
  const agencies = useResource<Row[]>(canRun ? '/api/agencies' : null);
  const { employees, resource: roster } = useEmployees();
  const period = currentPeriod();
  const activeAgencies = (agencies.data ?? []).filter((a) => a.active !== false);
  const fields: Field[] = [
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
      label: 'Agence',
      required: activeAgencies.length > 0,
      options: activeAgencies
        .map((a) => ({ value: String(a.id), label: text(a, 'name') || text(a, 'code') })),
    },
    {
      key: 'excluded',
      label: 'Salariés inclus',
      type: 'multi',
      filterBy: 'agencyId',
      options: employees
        .filter((e) => (e.status ? e.status === 'ACTIVE' : e.active !== false))
        .map((e) => ({ value: String(e.id), label: employeeName(e), group: text(e, 'agencyId') })),
    },
  ];

  return (
    <Screen title="Cycles de paie" subtitle="Calcul, validation et paiement" testID="payroll-runs-screen">
      {canRun ? (
        <PrimaryButton testID="new-run" label="Nouveau cycle" icon="add" onPress={() => setCreating(true)} />
      ) : null}
      <Status resource={resource} empty={resource.data?.length === 0 && 'Aucun cycle de paie.'} />
      {resource.data?.length ? <ActiveRun runs={resource.data} /> : null}
      {resource.data?.length ? (
        <WhiteCard>
          <Text accessibilityRole="header" style={styles.title}>Évolution de la masse salariale brute</Text>
          <TrendLine
            points={[...resource.data]
              .sort(byPeriodDesc)
              .slice(0, 12)
              .reverse()
              .map((run) => ({ periode: text(run, 'periode'), value: Number(run.totalGross ?? 0) }))}
          />
        </WhiteCard>
      ) : null}
      {years.length > 1 ? (
        <PillTabs
          value={year}
          onChange={setYear}
          options={[{ id: 'all', label: 'Toutes' }, ...years.map((y) => ({ id: y, label: y }))]}
        />
      ) : null}
      {[...(resource.data ?? [])].filter((r) => year === 'all' || text(r, 'periode').startsWith(year)).sort(byPeriodDesc).map((run) => (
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
        title={`Nouveau cycle · ${period}`}
        submitLabel="Calculer le cycle"
        fields={fields}
        onClose={() => setCreating(false)}
        onSubmit={async (values) => {
          const body = toBody(fields, values);
          delete body.excluded;
          const selection = fields.find((f) => f.key === 'excluded')!;
          const chosen = ticked(selection, values);
          const included = chosen.map((o) => o.value);
          // Same rule as the web: the core filters by agency before the list of employees, so the
          // agency is sent only when every ticked employee belongs to it.
          if (chosen.some((o) => o.group !== body.agencyId)) delete body.agencyId;
          if (roster.loading) throw new Error('La liste des salariés est en cours de chargement.');
          if (roster.error) throw new Error('La liste des salariés n’a pas pu être chargée : aucun cycle lancé.');
          if (included.length === 0) throw new Error('Choisissez au moins un salarié.');
          const run = (await post('/api/payroll/runs', { ...body, period, employeeIds: included })) as Row | null;
          resource.reload();
          if (run?.id) open(`/run/${run.id}`);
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
          detail={[
            `Net ${money(entry.net, text(entry, 'currency'))}`,
            CHANNELS[text(entry, 'paymentChannel')] ?? text(entry, 'paymentChannel'),
            PAYMENT_STATUS[text(entry, 'paymentStatus')] ?? text(entry, 'paymentStatus'),
          ]
            .filter(Boolean)
            .join(' · ')}
          onPress={() => open(`/entry/${entry.id}?runId=${runId}`)}
        />
      ))}
      {canRun && (status === 'VALIDATED' || status === 'PAID') && entries.data?.length ? (
        <RunPayslips entries={entries.data} periode={text(run, 'periode')} />
      ) : null}
      {canRun && run ? (
        <Text style={styles.muted}>L’envoi des bulletins par e-mail se fait depuis l’application web.</Text>
      ) : null}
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
