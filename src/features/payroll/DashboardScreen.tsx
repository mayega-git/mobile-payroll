import { router, type Href } from 'expo-router';
import React from 'react';

import { useCan } from '@/features/auth';
import { HeroDarkCard, InfoRow, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors } from '@/shared/ui/theme';

import { money, NEXT_ACTION, RUN_STATUS, useResource } from './api';
import { CostBars, CostDonut, type EvolutionPoint } from './charts';
import { LinkRow, Screen, Status, styles } from './components';

export interface Dashboard {
  currency: string;
  runsTotal: number;
  hasCurrentMonthRun: boolean;
  workforce: { active: number; paidCurrent: number };
  current: { id: string; periode: string; status: string } | null;
  kpis: {
    headcount: number;
    gross: number;
    net: number;
    deductions: number;
    incomeTax: number;
    employerCharges: number;
    cost: number;
  } | null;
  deltas: { gross: number | null; net: number | null; cost: number | null };
  evolution: EvolutionPoint[];
  pipeline: { toValidate: number; toApprove: number; toPay: number };
  retro: { pending: number; netDelta: number };
  settlements: { calculated: number; toPay: number };
  garnish: { active: number; monthly: number };
  config: { payElementsActive: number; payElementsTotal: number; taxScalesActive: number; lookupActive: number };
  ytd: { runs: number; gross: number; employerCharges: number };
  recentRuns: { id: string; periode: string; status: string; headcount: number; net: number; cost: number }[];
}

const open = (path: string) => router.push(path as Href);
const trend = (value: number | null) => (value === null ? '' : ` (${value > 0 ? '+' : ''}${value.toFixed(1)} %)`);
const heading = (label: string) => (
  <Text accessibilityRole="header" style={styles.title}>
    {label}
  </Text>
);

export function DashboardScreen() {
  const resource = useResource<Dashboard>('/api/payroll/dashboard');
  const canRun = useCan('hrm:payroll:run');
  const data = resource.data?.pipeline ? resource.data : null;
  const amount = (value: number) => money(value, data?.currency);
  const actions = data
    ? [
        ['toValidate', data.pipeline.toValidate, 'à valider', '/runs'],
        ['toApprove', data.pipeline.toApprove, 'à approuver', '/runs'],
        ['toPay', data.pipeline.toPay, 'à payer', '/runs'],
        ['retro', data.retro.pending, 'régularisations', '/section/retroactive'],
        ['settlements', data.settlements.calculated, 'soldes de tout compte', '/section/final-settlements'],
        ['garnish', data.garnish.active, 'saisies actives', '/section/garnishments'],
      ].filter(([, count]) => Number(count) > 0)
    : [];

  return (
    <Screen title="Pilotage de la paie" testID="payroll-dashboard-screen">
      <Status resource={resource} />
      {canRun ? <PrimaryButton label="Nouveau cycle" icon="add" onPress={() => open('/runs')} /> : null}
      {data ? (
        <>
          <HeroDarkCard>
            <Text style={{ color: colors.arc, fontWeight: '600' }}>
              {data.current
                ? `Cycle en cours · ${data.current.periode} · ${RUN_STATUS[data.current.status] ?? data.current.status}`
                : 'Aucun cycle de paie'}
            </Text>
            {data.kpis ? (
              <>
                <Text style={{ color: colors.heroText, fontSize: 28, fontWeight: '800' }}>{amount(data.kpis.net)}</Text>
                <InfoRow label="Effectif payé / actifs" value={`${data.workforce.paidCurrent} / ${data.workforce.active}`} />
                <InfoRow label="Coût total employeur" value={`${amount(data.kpis.cost)}${trend(data.deltas.cost)}`} />
                <InfoRow label="Masse salariale brute" value={`${amount(data.kpis.gross)}${trend(data.deltas.gross)}`} />
              </>
            ) : null}
          </HeroDarkCard>
          {data.current ? (
            <LinkRow
              testID="dashboard-current-run"
              title={NEXT_ACTION[data.current.status]?.label ?? 'Ouvrir le cycle'}
              detail={data.current.periode}
              onPress={() => open(`/run/${data.current?.id}`)}
            />
          ) : null}
          {data.kpis ? (
            <WhiteCard>
              {heading('Structure du coût')}
              <CostDonut
                currency={data.currency}
                slices={[
                  { label: 'Net à payer', value: data.kpis.net, color: colors.primary },
                  { label: 'Cotisations salariales', value: data.kpis.deductions, color: colors.arc },
                  { label: 'Impôt retenu', value: data.kpis.incomeTax, color: colors.tealText },
                  { label: 'Charges patronales', value: data.kpis.employerCharges, color: colors.heroDark },
                ]}
              />
              <InfoRow label="Coût total" value={amount(data.kpis.cost)} highlight />
            </WhiteCard>
          ) : null}
          <WhiteCard>
            {heading('Évolution du coût de la paie')}
            {data.evolution.length === 0 ? <Text style={styles.muted}>Aucun cycle calculé pour le moment</Text> : null}
            <CostBars points={data.evolution} currency={data.currency} />
          </WhiteCard>
          {heading('Actions à traiter')}
          {actions.length === 0 ? <Text style={styles.muted}>Aucune action en attente.</Text> : null}
          {actions.map(([key, count, label, path]) => (
            <LinkRow key={String(key)} testID={`todo-${key}`} title={`${count} ${label}`} onPress={() => open(String(path))} />
          ))}
          {heading('Cycles récents')}
          {data.recentRuns.map((run) => (
            <LinkRow
              key={run.id}
              title={`${run.periode} · ${RUN_STATUS[run.status] ?? run.status}`}
              detail={`${run.headcount} salariés · net ${amount(run.net)} · coût ${amount(run.cost)}`}
              onPress={() => open(`/run/${run.id}`)}
            />
          ))}
          <WhiteCard>
            {heading('Configuration et cumul')}
            <InfoRow label="Rubriques actives" value={`${data.config.payElementsActive} / ${data.config.payElementsTotal}`} />
            <InfoRow label="Barèmes progressifs" value={String(data.config.taxScalesActive)} />
            <InfoRow label="Tables forfaitaires" value={String(data.config.lookupActive)} />
            <InfoRow label="Brut cumulé" value={amount(data.ytd.gross)} />
            <InfoRow label="Charges cumulées" value={amount(data.ytd.employerCharges)} />
          </WhiteCard>
        </>
      ) : null}
    </Screen>
  );
}
