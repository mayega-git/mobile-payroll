import React, { useState } from 'react';
import { router, type Href } from 'expo-router';
import { View } from 'react-native';

import { useCan, useSession } from '@/features/auth';
import { Badge } from '@/shared/ui/Badge';
import { HeroDarkCard, InfoRow, PillTabs, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text, TextInput } from '@/shared/ui/Text';

import { employeeName, money, post, remove, text, useResource, type Row } from './api';
import { attempt, confirm, FormSheet, Screen, Status, styles, toBody, type Field, type Option, type Values } from './components';

type Context = { employees: Row[]; employeeOptions: Option[]; nameOf: (id: unknown) => string };

type RowAction = {
  label: string;
  /** Permission needed; defaults to payroll run. */
  permission?: string;
  when?: (row: Row) => boolean;
  confirm: string;
  run: (row: Row) => Promise<unknown>;
};

type Section = {
  title: string;
  subtitle?: string;
  path: string;
  empty: string;
  /** Rows depend on a legislation chosen on screen. */
  byCountry?: boolean;
  /** Inactive rows are hidden until asked for. */
  hideInactive?: boolean;
  /** Sibling screens reached by pills, when the web shows them on one page. */
  tabs?: [string, string][];
  filter?: { key: string; options: Record<string, string> };
  stats?: (rows: Row[]) => [string, string][];
  row: (row: Row, ctx: Context) => { title: string; badge?: string; lines: [string, string][] };
  actions?: RowAction[];
  form?: { button: string; fields: (ctx: Context) => Field[]; submit: (values: Values, fields: Field[]) => Promise<unknown> };
};

const COUNTRIES: [string, string][] = [
  ['CM', 'Cameroun'],
  ['GA', 'Gabon'],
  ['CI', 'Côte d’Ivoire'],
  ['SN', 'Sénégal'],
  ['TD', 'Tchad'],
  ['CG', 'Congo'],
];

const CATEGORIES = { EARNING: 'Gain', DEDUCTION: 'Retenue salariale', EMPLOYER_CHARGE: 'Charge patronale', INFORMATIONAL: 'Informatif' };
const METHODS = { RATE: 'Taux', BRACKET: 'Barème', FLAT: 'Forfait', LOOKUP_TABLE: 'Grille', FORMULA: 'Formule' };
const REASONS = {
  RESIGNATION: 'Démission',
  DISMISSAL: 'Licenciement',
  DISMISSAL_GROSS_MISCONDUCT: 'Licenciement (faute lourde)',
  END_OF_CONTRACT: 'Fin de CDD',
  RETIREMENT: 'Départ à la retraite',
  MUTUAL_AGREEMENT: 'Rupture conventionnelle',
  DEATH: 'Décès',
};
const RETRO_STATUS: Record<string, string> = { PENDING: 'En attente', APPLIED: 'Appliquée', CANCELLED: 'Annulée' };
const SETTLEMENT_STATUS: Record<string, string> = { CALCULATED: 'Calculé', PAID: 'Payé' };
const GARNISH_STATUS: Record<string, string> = { ACTIVE: 'Active', SUSPENDED: 'Suspendue', COMPLETED: 'Soldée', CANCELLED: 'Annulée' };
const GARNISH_TYPES: Record<string, string> = { ALIMONY: 'Pension alimentaire', TAX_LEVY: 'Avis à tiers détenteur', CREDITOR: 'Créancier' };

const label = (map: Record<string, string>, value: unknown) => map[String(value)] ?? String(value ?? '');
const options = (map: Record<string, string>): Option[] => Object.entries(map).map(([value, name]) => ({ value, label: name }));
const total = (rows: Row[], key: string) => money(rows.reduce((sum, row) => sum + Number(row[key] ?? 0), 0));
const count = (rows: Row[], keep: (row: Row) => boolean) => String(rows.filter(keep).length);

const activate = (resource: string): RowAction => ({
  label: 'Activer',
  when: (r) => r.active !== true,
  confirm: 'Cet élément sera utilisé par les prochains calculs.',
  run: (r) => post(`/api/payroll/${resource}/${r.id}/activate`),
});

const deactivate = (resource: string): RowAction => ({
  label: 'Désactiver',
  when: (r) => r.active === true,
  confirm: 'Cet élément ne sera plus appliqué aux prochains cycles de paie.',
  run: (r) => remove(`/api/payroll/${resource}/${r.id}`),
});

const employeeField = (ctx: Context): Field => ({
  key: 'employeeId',
  label: 'Salarié',
  options: ctx.employeeOptions,
  required: true,
});
const choices = (...values: [string, string][]): Option[] => values.map(([value, label]) => ({ value, label }));

/** One numbered line per row: "min;max;value" (max may be left empty). */
export function parseBands(input: string, valueKey: 'rate' | 'amount') {
  return input
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const [lower = '', upper = '', value = ''] = line.split(';').map((part) => part.trim());
      if (!Number.isFinite(Number(lower)) || !value || !Number.isFinite(Number(value))) {
        throw new Error(`Ligne ${index + 1} : attendu « min;max;valeur ».`);
      }
      return {
        ordre: index + 1,
        lowerBound: Number(lower),
        upperBound: upper ? Number(upper) : null,
        [valueKey]: Number(value),
      };
    });
}

/** Rates are typed and shown in percent as on the web; the server stores fractions. */
export const toFraction = (percent: number) => Number((percent / 100).toFixed(8));
const percent = (fraction: unknown) =>
  fraction === null || fraction === undefined || fraction === ''
    ? ''
    : `${(Number(fraction) * 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %`;

const tableFields = (bandsLabel: string): Field[] => [
  { key: 'code', label: 'Code', required: true },
  { key: 'label', label: 'Libellé', required: true },
  { key: 'countryCode', label: 'Pays', required: true, initial: 'CM' },
  { key: 'effectiveFrom', label: 'Applicable à partir du', type: 'date', required: true },
  { key: 'effectiveTo', label: 'Applicable jusqu’au (vide : sans fin)', type: 'date' },
  { key: 'bands', label: bandsLabel, type: 'bands', required: true },
];

const tableSection = (resource: 'tax-brackets' | 'lookup-tables', title: string): Section => {
  const rows = resource === 'tax-brackets' ? 'brackets' : 'entries';
  const valueKey = resource === 'tax-brackets' ? 'rate' : 'amount';
  return {
    title: 'Barèmes fiscaux',
    subtitle: title,
    path: `/api/payroll/${resource}`,
    empty: resource === 'tax-brackets' ? 'Aucun barème progressif pour cette législation.' : 'Aucune grille forfaitaire pour cette législation.',
    byCountry: true,
    hideInactive: true,
    tabs: [
      ['tax-brackets', 'Barèmes progressifs'],
      ['lookup-tables', 'Grilles forfaitaires'],
    ],
    row: (r) => ({
      title: `${text(r, 'code')} · ${text(r, 'label')}`,
      badge: r.active === true ? 'Actif' : 'Inactif',
      lines: ((r[rows] as Row[] | undefined) ?? []).map((band) => [
        `${money(band.lowerBound)} à ${band.upperBound === null || band.upperBound === undefined ? 'plus' : money(band.upperBound)}`,
        valueKey === 'rate' ? `taux ${percent(band.rate)}` : money(band.amount),
      ]),
    }),
    actions: [activate(resource), deactivate(resource)],
    form: {
      button: resource === 'tax-brackets' ? 'Nouveau barème' : 'Nouvelle grille',
      fields: () => tableFields(`Tranches (De, À, ${valueKey === 'rate' ? 'taux en % : 10 pour 10 %' : 'montant'})`),
      submit: (values, fields) => {
        const { bands, ...body } = toBody(fields, values);
        const parsed = parseBands(String(bands), valueKey);
        return post(`/api/payroll/${resource}`, {
          ...body,
          [rows]: valueKey === 'rate' ? parsed.map((band) => ({ ...band, rate: toFraction(Number(band.rate)) })) : parsed,
        });
      },
    },
  };
};

export const SECTIONS: Record<string, Section> = {
  'pay-elements': {
    title: 'Rubriques de paie',
    subtitle: 'Éléments de calcul : gains, retenues et charges',
    path: '/api/payroll/pay-elements',
    empty: 'Aucune rubrique configurée pour cette législation.',
    byCountry: true,
    hideInactive: true,
    filter: { key: 'category', options: CATEGORIES },
    stats: (rows) => [
      ['Rubriques actives', count(rows, (r) => r.active === true)],
      ['Gains', count(rows, (r) => r.category === 'EARNING')],
      ['Retenues salariales', count(rows, (r) => r.category === 'DEDUCTION')],
      ['Charges patronales', count(rows, (r) => r.category === 'EMPLOYER_CHARGE')],
    ],
    row: (r) => ({
      title: `${text(r, 'code')} · ${text(r, 'label')}`,
      badge: r.active === true ? 'Active' : 'Inactive',
      lines: [
        ['Catégorie', label(CATEGORIES, r.category)],
        ['Méthode', label(METHODS, r.method)],
        ['Base', text(r, 'baseReference') || '—'],
        ['Taux / montant', percent(r.rate) || money(r.flatAmount)],
        ['Fiscal', [r.taxable ? 'Imposable' : '', r.socialContributable ? 'Cotisable' : ''].filter(Boolean).join(' · ') || '—'],
        ['Effet', [text(r, 'effectiveFrom') || '—', text(r, 'effectiveTo')].filter(Boolean).join(' → ')],
      ],
    }),
    actions: [activate('pay-elements'), deactivate('pay-elements')],
    form: {
      button: 'Nouvelle rubrique',
      fields: () => [
        { key: 'code', label: 'Code', required: true },
        { key: 'label', label: 'Libellé', required: true },
        {
          key: 'category',
          label: 'Catégorie',
          required: true,
          options: choices(['EARNING', 'Gain'], ['DEDUCTION', 'Retenue'], ['EMPLOYER_CHARGE', 'Charge patronale'], ['INFORMATIONAL', 'Information']),
        },
        {
          key: 'method',
          label: 'Méthode de calcul',
          required: true,
          options: choices(['RATE', 'Taux'], ['FLAT', 'Forfait'], ['BRACKET', 'Barème'], ['LOOKUP_TABLE', 'Table'], ['FORMULA', 'Formule']),
        },
        { key: 'baseReference', label: 'Base de calcul (code)' },
        { key: 'rate', label: 'Taux en % (4,2 pour 4,2 %)', type: 'number' },
        { key: 'flatAmount', label: 'Montant forfaitaire', type: 'number' },
        { key: 'ceiling', label: 'Plafond', type: 'number' },
        { key: 'floor', label: 'Plancher', type: 'number' },
        { key: 'exemptionThreshold', label: 'Seuil d’exonération', type: 'number' },
        { key: 'bracketTableCode', label: 'Code du barème d’impôt' },
        { key: 'lookupTableCode', label: 'Code de la table' },
        { key: 'taxable', label: 'Imposable', required: true, initial: 'true', options: choices(['true', 'Oui'], ['false', 'Non']) },
        { key: 'socialContributable', label: 'Soumis aux cotisations', required: true, initial: 'true', options: choices(['true', 'Oui'], ['false', 'Non']) },
        { key: 'countryCode', label: 'Pays', required: true, initial: 'CM' },
        { key: 'displayOrder', label: 'Ordre d’affichage', type: 'number', initial: '100' },
        { key: 'effectiveFrom', label: 'Applicable à partir du', type: 'date', required: true },
        { key: 'effectiveTo', label: 'Applicable jusqu’au (vide : sans fin)', type: 'date' },
      ],
      submit: (values, fields) => {
        const body = toBody(fields, values);
        return post('/api/payroll/pay-elements', {
          ...body,
          ...(body.rate !== undefined ? { rate: toFraction(Number(body.rate)) } : {}),
          displayOrder: body.displayOrder ?? 0,
          taxable: values.taxable === 'true',
          socialContributable: values.socialContributable === 'true',
        });
      },
    },
  },
  'tax-brackets': tableSection('tax-brackets', 'Barèmes d’impôt'),
  'lookup-tables': tableSection('lookup-tables', 'Tables forfaitaires'),
  retroactive: {
    title: 'Régularisations',
    subtitle: 'Rappels de salaire : recalcul d’une période passée',
    path: '/api/payroll/retroactive',
    empty: 'Aucune régularisation pour cette organisation.',
    stats: (rows) => [
      ['En attente', count(rows, (r) => r.status === 'PENDING')],
      ['Appliquées', count(rows, (r) => r.status === 'APPLIED')],
      ['Net à régulariser', total(rows.filter((r) => r.status === 'PENDING'), 'deltaNet')],
    ],
    row: (r, ctx) => ({
      title: ctx.nameOf(r.employeeId),
      badge: label(RETRO_STATUS, r.status),
      lines: [
        ['Origine → Cible', `${text(r, 'originPeriod')} → ${text(r, 'targetPeriod')}`],
        ['Δ Brut', money(r.deltaGross, text(r, 'currency'))],
        ['Δ Net', money(r.deltaNet, text(r, 'currency'))],
        ['Motif', text(r, 'reason')],
      ],
    }),
    actions: [
      {
        label: 'Appliquer',
        when: (r) => r.status === 'PENDING',
        confirm: 'L’écart sera intégré à la paie de la période cible. Cette action est définitive.',
        run: (r) => post(`/api/payroll/retroactive/${r.id}/apply`),
      },
      {
        label: 'Annuler',
        when: (r) => r.status === 'PENDING',
        confirm: 'La régularisation sera annulée et ne sera pas payée.',
        run: (r) => remove(`/api/payroll/retroactive/${r.id}`),
      },
    ],
    form: {
      button: 'Nouvelle régularisation',
      fields: (ctx) => [
        employeeField(ctx),
        { key: 'originPeriod', label: 'Période d’origine', type: 'month', required: true },
        { key: 'targetPeriod', label: 'Période de paiement', type: 'month', required: true },
        { key: 'newBaseSalary', label: 'Nouveau salaire de base', type: 'number', required: true },
        { key: 'reason', label: 'Motif', required: true },
      ],
      submit: (values, fields) => post('/api/payroll/retroactive', toBody(fields, values)),
    },
  },
  'final-settlements': {
    title: 'Soldes de tout compte',
    subtitle: 'Indemnités de départ et déduction des prêts',
    path: '/api/payroll/final-settlements',
    empty: 'Aucun solde de tout compte pour cette organisation.',
    stats: (rows) => [
      ['Calculés (en attente)', count(rows, (r) => r.status === 'CALCULATED')],
      ['Payés', count(rows, (r) => r.status === 'PAID')],
      ['Net à payer', total(rows.filter((r) => r.status === 'CALCULATED'), 'netSettlement')],
    ],
    row: (r, ctx) => ({
      title: ctx.nameOf(r.employeeId),
      badge: label(SETTLEMENT_STATUS, r.status),
      lines: [
        ['Date de départ', text(r, 'departureDate')],
        ['Motif', label(REASONS, r.reason)],
        ['Ancienneté (années)', text(r, 'seniorityYears') || '0'],
        ['Salaire proratisé', money(r.proratedSalary, text(r, 'currency'))],
        ['Congés non pris', money(r.leaveCompensation, text(r, 'currency'))],
        ['Préavis', money(r.noticeIndemnity, text(r, 'currency'))],
        ['Licenciement', money(r.severanceIndemnity, text(r, 'currency'))],
        ['Gratification', money(r.gratification, text(r, 'currency'))],
        ['Brut', money(r.grossSettlement, text(r, 'currency'))],
        ['Prêts déduits', money(r.loanDeducted, text(r, 'currency'))],
        ['Net à payer', money(r.netSettlement, text(r, 'currency'))],
      ],
    }),
    actions: [
      {
        label: 'Marquer payé',
        when: (r) => r.status !== 'PAID',
        confirm: 'Le solde de tout compte sera marqué comme payé. Cette action est définitive.',
        run: (r) => post(`/api/payroll/final-settlements/${r.id}/pay`),
      },
    ],
    form: {
      button: 'Nouveau solde',
      fields: (ctx) => [
        employeeField(ctx),
        { key: 'departureDate', label: 'Date de départ', type: 'date', required: true },
        { key: 'reason', label: 'Motif du départ', required: true, options: options(REASONS) },
        { key: 'unusedLeaveDays', label: 'Jours de congés non pris', type: 'number', initial: '0' },
        { key: 'noticeMonths', label: 'Mois de préavis non effectués', type: 'number', initial: '0' },
        { key: 'accruedGratification', label: 'Gratification acquise (prorata)', type: 'number', initial: '0' },
      ],
      submit: (values, fields) => post('/api/payroll/final-settlements', { noticeMonths: 0, ...toBody(fields, values) }),
    },
  },
  garnishments: {
    title: 'Saisies sur salaire',
    subtitle: 'Pension alimentaire, avis à tiers détenteur, créanciers',
    path: '/api/payroll/garnishments',
    empty: 'Aucune saisie pour cette organisation.',
    stats: (rows) => [
      ['Saisies actives', count(rows, (r) => r.status === 'ACTIVE')],
      ['Reste à recouvrer', total(rows.filter((r) => r.status === 'ACTIVE'), 'remainingBalance')],
      ['Retenue mensuelle', total(rows.filter((r) => r.status === 'ACTIVE'), 'monthlyAmount')],
    ],
    row: (r, ctx) => ({
      title: ctx.nameOf(r.employeeId),
      badge: label(GARNISH_STATUS, r.status),
      lines: [
        ['Type', label(GARNISH_TYPES, r.type)],
        ['Bénéficiaire', text(r, 'beneficiary')],
        ...(text(r, 'reference') ? [['Référence', text(r, 'reference')] as [string, string]] : []),
        ...(Number(r.totalAmount) > 0
          ? [['Progression', `${Math.round((1 - Number(r.remainingBalance ?? 0) / Number(r.totalAmount)) * 100)} % retenu`] as [string, string]]
          : []),
        ['Retenue / mois', money(r.monthlyAmount)],
        ['Reste à retenir', money(r.remainingBalance)],
      ],
    }),
    actions: [
      {
        label: 'Suspendre',
        when: (r) => r.status === 'ACTIVE',
        confirm: 'La retenue ne sera plus prélevée.',
        run: (r) => post(`/api/payroll/garnishments/${r.id}/suspend`),
      },
      {
        label: 'Reprendre',
        when: (r) => r.status === 'SUSPENDED',
        confirm: 'La retenue sera de nouveau prélevée.',
        run: (r) => post(`/api/payroll/garnishments/${r.id}/resume`),
      },
      {
        label: 'Annuler',
        when: (r) => r.status === 'ACTIVE' || r.status === 'SUSPENDED',
        confirm: 'L’ordre de saisie sera annulé et ne sera plus retenu sur les prochaines paies.',
        run: (r) => remove(`/api/payroll/garnishments/${r.id}`),
      },
    ],
    form: {
      button: 'Nouvelle saisie',
      fields: (ctx) => [
        employeeField(ctx),
        { key: 'type', label: 'Type', required: true, options: options(GARNISH_TYPES) },
        { key: 'beneficiary', label: 'Bénéficiaire', required: true },
        { key: 'reference', label: 'Référence' },
        { key: 'totalAmount', label: 'Montant total', type: 'number', required: true },
        { key: 'monthlyAmount', label: 'Retenue mensuelle', type: 'number', required: true },
      ],
      submit: (values, fields) => post('/api/payroll/garnishments', toBody(fields, values)),
    },
  },
};

export function useEmployees() {
  const resource = useResource<Row[]>('/api/payroll/roster');
  const employees = resource.data ?? [];
  return {
    resource,
    employees,
    employeeOptions: employees.map((e) => ({ value: String(e.id), label: employeeName(e) })),
    nameOf: (id: unknown) => employeeName(employees.find((e) => e.id === id)),
  };
}

export function SectionScreen({ sectionKey }: { sectionKey: string }) {
  const section = SECTIONS[sectionKey];
  const [country, setCountry] = useState('CM');
  const [filter, setFilter] = useState('all');
  const [showInactive, setShowInactive] = useState(false);
  const [search, setSearch] = useState('');
  const path = section ? `${section.path}${section.byCountry ? `?countryCode=${country}` : ''}` : null;
  const resource = useResource<Row[]>(path);
  const { resource: employeeList, ...context } = useEmployees();
  const canRun = useCan('hrm:payroll:run');
  const { session } = useSession();
  const [creating, setCreating] = useState(false);
  const all = resource.data ?? [];

  if (!section) {
    return (
      <Screen title="Page introuvable" back>
        <Text style={styles.muted}>Cette rubrique n’existe pas.</Text>
      </Screen>
    );
  }
  const permissions = session?.user.permissions ?? [];
  const fields = section.form?.fields(context) ?? [];
  const needle = search.trim().toLowerCase();
  const rows = all.filter(
    (row) =>
      (!section.hideInactive || showInactive || row.active === true) &&
      (filter === 'all' || row[section.filter?.key ?? ''] === filter) &&
      (!needle || section.row(row, context).title.toLowerCase().includes(needle)),
  );

  return (
    <Screen title={section.title} subtitle={section.subtitle} back testID={`section-${sectionKey}`}>
      {section.tabs ? (
        <PillTabs
          value={sectionKey}
          onChange={(next: string) => router.replace(`/section/${next}` as Href)}
          options={section.tabs.map(([id, name]) => ({ id, label: name }))}
        />
      ) : null}
      {section.byCountry ? (
        <PillTabs value={country} onChange={setCountry} options={COUNTRIES.map(([id, name]) => ({ id, label: name }))} />
      ) : null}
      {section.stats && all.length > 0 ? (
        <HeroDarkCard>
          {section.stats(all).map(([name, value]) => (
            <InfoRow key={name} label={name} value={value} />
          ))}
        </HeroDarkCard>
      ) : null}
      {section.form && canRun ? (
        <PrimaryButton testID="section-create" label={section.form.button} icon="add" onPress={() => setCreating(true)} />
      ) : null}
      {section.filter ? (
        <PillTabs
          value={filter}
          onChange={setFilter}
          options={[{ id: 'all', label: 'Toutes' }, ...Object.entries(section.filter.options).map(([id, name]) => ({ id, label: name }))]}
        />
      ) : null}
      {section.hideInactive ? (
        <PrimaryButton
          testID="toggle-inactive"
          label={showInactive ? 'Masquer les inactives' : 'Afficher les inactives'}
          variant="outline"
          onPress={() => setShowInactive(!showInactive)}
        />
      ) : null}
      {all.length > 8 ? (
        <TextInput accessibilityLabel="Rechercher" placeholder="Rechercher…" value={search} onChangeText={setSearch} style={styles.search} />
      ) : null}
      <Status resource={resource} empty={resource.data !== null && rows.length === 0 && section.empty} />
      {rows.map((row, index) => {
        const view = section.row(row, context);
        return (
          <WhiteCard key={row.id ?? index}>
            <View style={styles.linkRow}>
              <Text style={[styles.title, styles.flex]}>{view.title}</Text>
              {view.badge ? <Badge label={view.badge} /> : null}
            </View>
            {view.lines.map(([name, value]) => (
              <InfoRow key={name} label={name} value={value} />
            ))}
            {section.actions
              ?.filter(
                (action) =>
                  (action.when?.(row) ?? true) &&
                  permissions.some((p) => p.startsWith(action.permission ?? 'hrm:payroll:run')),
              )
              .map((action) => (
                <PrimaryButton
                  key={action.label}
                  testID={`action-${action.label}-${row.id}`}
                  label={action.label}
                  variant="outline"
                  onPress={() => confirm(action.label, action.confirm, () => void attempt(() => action.run(row), resource.reload))}
                />
              ))}
          </WhiteCard>
        );
      })}
      {section.form ? (
        <FormSheet
          visible={creating}
          title={section.form.button}
          fields={fields}
          onClose={() => setCreating(false)}
          onSubmit={async (values) => {
            await section.form!.submit(values, fields);
            resource.reload();
          }}
        />
      ) : null}
      {employeeList.error ? <Text style={styles.error}>Salariés indisponibles : {employeeList.error}</Text> : null}
    </Screen>
  );
}
