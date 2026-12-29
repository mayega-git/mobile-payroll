import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import { useCan, useSession } from '@/features/auth';
import { apiRequest } from '@/shared/api/client';
import { HeroDarkCard, InfoRow, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';

import { employeeName, money, post, text, useResource, type Row } from './api';
import { Screen, Status, styles } from './components';
import { PdfActions } from './PdfActions';
import { useEmployees } from './resources';

export const CHANNELS: Record<string, string> = {
  BANK_TRANSFER: 'Virement bancaire',
  MTN_MOBILE_MONEY: 'MTN Mobile Money',
  ORANGE_MONEY: 'Orange Money',
  CASH: 'Espèces',
};

const rate = (value: unknown) =>
  value === null || value === undefined || value === ''
    ? ''
    : `${(Number(value) * 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %`;

const frenchDate = (value: string) => (value ? value.slice(0, 10).split('-').reverse().join('/') : '');

const period = (value: string) => {
  const [year, month] = value.split('-').map(Number);
  return year && month
    ? new Date(year, month - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
    : value;
};

const heading = (label: string) => (
  <Text accessibilityRole="header" style={styles.title}>
    {label}
  </Text>
);

/** Rows of the paper payslip: empty values are left out. */
const rows = (entries: [string, string][]) =>
  entries.filter(([, value]) => value).map(([label, value]) => <InfoRow key={label} label={label} value={value} />);

function Lines({ lines, currency }: { lines: Row[]; currency: string }) {
  return (
    <>
      {lines.map((line, index) => {
        const detail = [line.base !== null && line.base !== undefined ? `Base ${money(line.base, currency)}` : '', rate(line.taux) ? `Taux ${rate(line.taux)}` : '']
          .filter(Boolean)
          .join(' · ');
        return (
          <View key={line.id ?? index}>
            <InfoRow label={text(line, 'libelle') || text(line, 'payElementCode')} value={money(line.montant, currency)} />
            {detail ? <Text style={styles.muted}>{detail}</Text> : null}
          </View>
        );
      })}
    </>
  );
}

/** Real running totals of the year, up to the month shown. */
function YearTotals({ employeeId, periode, currency }: { employeeId: string; periode: string; currency: string }) {
  const runs = useResource<Row[]>('/api/payroll/runs');
  const [totals, setTotals] = useState<{ brut: number; net: number } | null>(null);
  useEffect(() => {
    if (!runs.data) return;
    let alive = true;
    const ofYear = runs.data.filter((r) => text(r, 'periode').startsWith(periode.slice(0, 4)) && text(r, 'periode') <= periode && text(r, 'status') !== 'CANCELLED');
    Promise.all(ofYear.map((r) => apiRequest<Row[]>(`/api/payroll/runs/${r.id}/entries`))).then(
      (lists) => {
        if (!alive) return;
        const own = lists.flatMap((list) => list ?? []).filter((e) => String(e.employeeId) === employeeId);
        setTotals({
          brut: own.reduce((sum, e) => sum + Number(e.brut ?? 0), 0),
          net: own.reduce((sum, e) => sum + Number(e.net ?? 0), 0),
        });
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [runs.data, employeeId, periode]);
  return totals ? (
    <WhiteCard>
      {heading(`Cumuls ${periode.slice(0, 4)}`)}
      <InfoRow label="Cumul brut" value={money(totals.brut, currency)} />
      <InfoRow label="Cumul net" value={money(totals.net, currency)} />
    </WhiteCard>
  ) : null;
}

/** The payslip laid out as on the web, then the signed PDF actions. */
export function PayslipScreen({ entryId, runId }: { entryId: string; runId?: string }) {
  const lines = useResource<Row | Row[]>(`/api/payroll/entries/${entryId}`);
  const run = useResource<Row>(runId ? `/api/payroll/runs/${runId}` : null);
  const entries = useResource<Row[]>(runId ? `/api/payroll/runs/${runId}/entries` : null);
  const organization = useResource<Row>('/api/payroll/organization');
  const { employees } = useEmployees();
  const { session } = useSession();
  const canRun = useCan('hrm:payroll:run');

  const data = lines.data;
  const all: Row[] = Array.isArray(data) ? data : ((data?.lines as Row[] | undefined) ?? []);
  const ordered = [...all].sort((a, b) => Number(a.ordreAffichage ?? 0) - Number(b.ordreAffichage ?? 0));
  const pay = ordered.filter((line) => line.type !== 'EMPLOYER_INFO');
  const employer = ordered.filter((line) => line.type === 'EMPLOYER_INFO');
  const entry = entries.data?.find((e) => String(e.id) === entryId);
  const employee = employees.find((e) => e.id === entry?.employeeId);
  const org = organization.data;
  const currency = text(entry, 'currency') || 'XAF';
  const periode = text(run.data, 'periode');
  const capital = Number(org?.capitalShare ?? 0);

  return (
    <Screen title="Bulletin de paie" subtitle={periode ? period(periode) : undefined} back testID="payroll-entry-screen">
      <Status resource={lines} empty={data !== null && all.length === 0 && 'Aucune ligne.'} />
      {all.length > 0 ? (
        <>
          <WhiteCard>
            {heading('Employeur')}
            {rows([
              ['Raison sociale', text(org, 'legalName') || text(org, 'longName') || text(org, 'shortName') || (session?.workspace?.organizationName ?? '')],
              ['Forme juridique', [text(org, 'legalForm'), capital ? `au capital de ${money(capital)}` : ''].filter(Boolean).join(' ')],
              ['Adresse e-mail', text(org, 'email')],
              ['RCCM', text(org, 'businessRegistrationNumber')],
              ['N° contribuable', text(org, 'taxNumber')],
            ])}
          </WhiteCard>
          {entry ? (
            <WhiteCard>
              {heading('Salarié')}
              {rows([
                ['Nom', employeeName(employee)],
                ['Matricule', text(employee, 'matricule')],
                ['N° CNPS', text(employee, 'numCnps') || text(employee, 'socialSecurityNo')],
                ['Catégorie / échelon', [text(employee, 'categorie'), text(employee, 'echelon')].filter(Boolean).join(' / ')],
                ['Date d’embauche', frenchDate(text(employee, 'dateEmbauche') || text(employee, 'hireDate'))],
              ])}
            </WhiteCard>
          ) : null}
          <WhiteCard>
            {heading('Détail des éléments de paie')}
            <Lines lines={pay} currency={currency} />
            {entry ? (
              <>
                <InfoRow label="Salaire brut" value={money(entry.brut, currency)} highlight />
                <InfoRow label="Total des retenues salariales" value={money(entry.totalDeductions, currency)} />
                {Number(entry.incomeTax ?? 0) > 0 ? <InfoRow label="dont impôt sur le revenu" value={money(entry.incomeTax, currency)} /> : null}
              </>
            ) : null}
          </WhiteCard>
          {entry ? (
            <HeroDarkCard>
              <InfoRow label="Net à payer" value={money(entry.net, currency)} highlight />
            </HeroDarkCard>
          ) : null}
          {employer.length > 0 ? (
            <WhiteCard>
              {heading('Charges patronales')}
              <Lines lines={employer} currency={currency} />
              {entry ? <InfoRow label="Total des charges patronales" value={money(entry.employerCharges, currency)} highlight /> : null}
            </WhiteCard>
          ) : null}
          {entry && periode ? <YearTotals employeeId={String(entry.employeeId)} periode={periode} currency={currency} /> : null}
          {entry?.paymentChannel ? (
            <WhiteCard>
              {heading('Mode de paiement')}
              {rows([
                ['Canal', CHANNELS[text(entry, 'paymentChannel')] ?? text(entry, 'paymentChannel')],
                ['Référence', text(entry, 'accountRef')],
              ])}
            </WhiteCard>
          ) : null}
          {entry ? (
            <Text style={styles.muted}>Arrêté le présent bulletin à la somme nette de {money(entry.net, currency)}.</Text>
          ) : null}
        </>
      ) : null}
      {canRun && data !== null ? (
        <>
          {heading('Bulletin signé (PDF)')}
          <PdfActions
            testID="entry-pdf"
            fallbackName={`bulletin-${periode || entryId}.pdf`}
            getDocument={() => post<Row>(`/api/payroll/documents/payslip?entryId=${entryId}`)}
          />
        </>
      ) : null}
    </Screen>
  );
}
