import React, { useState } from 'react';
import { Share } from 'react-native';

import { useCan, useIsStandalone } from '@/features/auth';
import { apiRequest } from '@/shared/api/client';
import { HeroDarkCard, InfoRow, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';

import { employeeName, errorText, money, post, remove, text, useResource, type Row } from './api';
import { attempt, confirm, FormSheet, LinkRow, Screen, Status, styles, toBody, type Field } from './components';

const FIELDS: Field[] = [
  { key: 'matricule', label: 'Matricule', required: true },
  { key: 'displayName', label: 'Nom complet', required: true },
  { key: 'email', label: 'E-mail' },
  { key: 'hireDate', label: 'Date d’embauche', type: 'date', required: true },
  { key: 'baseSalary', label: 'Salaire de base', type: 'number', required: true },
  { key: 'benefitsInKind', label: 'Avantages en nature', type: 'number' },
  { key: 'position', label: 'Poste' },
  { key: 'departmentCode', label: 'Département' },
  { key: 'categorie', label: 'Catégorie', type: 'number' },
  { key: 'echelon', label: 'Échelon' },
  { key: 'socialSecurityNo', label: 'Numéro CNPS' },
  {
    key: 'maritalStatus',
    label: 'Situation familiale',
    options: [
      { value: 'SINGLE', label: 'Célibataire' },
      { value: 'MARRIED', label: 'Marié(e)' },
      { value: 'DIVORCED', label: 'Divorcé(e)' },
      { value: 'WIDOWED', label: 'Veuf ou veuve' },
    ],
  },
  { key: 'dependentChildren', label: 'Enfants à charge', type: 'number' },
  {
    key: 'paymentChannel',
    label: 'Mode de paiement',
    options: [
      { value: 'BANK_TRANSFER', label: 'Virement' },
      { value: 'MTN_MOBILE_MONEY', label: 'MTN Mobile Money' },
      { value: 'ORANGE_MONEY', label: 'Orange Money' },
      { value: 'CASH', label: 'Espèces' },
    ],
  },
  { key: 'accountRef', label: 'Compte ou numéro de paiement' },
];

const CSV: Field[] = [{ key: 'csv', label: 'Contenu CSV (en-têtes inclus)', type: 'multiline', required: true }];

export function EmployeesScreen() {
  const standalone = useIsStandalone();
  // HRM organizations manage their people in the HRM application: read only here.
  const resource = useResource<Row[]>(standalone ? '/api/payroll/employees' : '/api/payroll/roster');
  const canRun = useCan('hrm:payroll:run') && standalone;
  const [sheet, setSheet] = useState<'create' | 'import' | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const [template, setTemplate] = useState('');

  const openImport = async () => {
    try {
      const data = await apiRequest<{ csv: string }>('/api/payroll/employees/template');
      // Header line only: the template ships example people that must not be imported.
      setTemplate(`${data.csv.split('\n')[0]?.trim() ?? ''}\n`);
    } catch (error) {
      setReport(errorText(error));
    }
    setSheet('import');
  };

  const shareTemplate = async () => {
    try {
      const { csv } = await apiRequest<{ csv: string }>('/api/payroll/employees/template');
      await Share.share({ message: csv, title: 'modele-employes.csv' });
    } catch (error) {
      setReport(errorText(error));
    }
  };

  return (
    <Screen title="Employés paie" testID="payroll-employees-screen">
      {resource.data ? (
        <HeroDarkCard>
          <InfoRow label="Source" value={standalone ? 'Données de paie locales' : 'Module des Ressources Humaines'} />
          <InfoRow label="Total" value={String(resource.data.length)} />
          <InfoRow label="Actifs" value={String(resource.data.filter((e) => e.active !== false).length)} />
        </HeroDarkCard>
      ) : null}
      {canRun ? (
        <>
          <PrimaryButton testID="new-employee" label="Ajouter un employé" icon="add" onPress={() => setSheet('create')} />
          <PrimaryButton label="Importer un CSV" variant="outline" onPress={() => void openImport()} />
          <PrimaryButton label="Télécharger le modèle" variant="outline" onPress={() => void shareTemplate()} />
        </>
      ) : null}
      {standalone ? null : (
        <Text style={styles.muted}>Les salariés de cette organisation se gèrent dans l’application HRM.</Text>
      )}
      {report ? <Text style={styles.muted}>{report}</Text> : null}
      <Status resource={resource} empty={resource.data?.length === 0 && 'Aucun salarié en paie.'} />
      {(resource.data ?? []).map((e) => (
        <React.Fragment key={e.id}>
          <LinkRow
            testID={`employee-${e.id}`}
            title={`${employeeName(e)}${e.active === false ? ' (inactif)' : ''}`}
            detail={[text(e, 'matricule'), money(e.baseSalary)].filter(Boolean).join(' · ')}
            onPress={() => setSelected(selected === e.id ? null : String(e.id))}
          />
          {selected === e.id ? (
            <WhiteCard>
              <InfoRow label="Adresse e-mail" value={text(e, 'email') || '—'} />
              <InfoRow label="Poste" value={text(e, 'position') || '—'} />
              <InfoRow label="Département" value={text(e, 'departmentCode') || '—'} />
              <InfoRow label="Date d’embauche" value={text(e, 'hireDate') || '—'} />
              <InfoRow label="Salaire de base" value={money(e.baseSalary)} />
              <InfoRow label="Paiement" value={[text(e, 'paymentChannel'), text(e, 'accountRef')].filter(Boolean).join(' · ') || '—'} />
              <InfoRow label="Statut" value={e.active === false ? 'Inactif' : 'Actif'} />
              {canRun && e.active !== false ? (
                <PrimaryButton
                  testID={`deactivate-${e.id}`}
                  label="Désactiver"
                  variant="outline"
                  onPress={() =>
                    confirm('Désactiver', `${employeeName(e)} ne sera plus inclus dans les prochains cycles.`, () =>
                      void attempt(() => remove(`/api/payroll/employees/${e.id}`), resource.reload),
                    )
                  }
                />
              ) : null}
            </WhiteCard>
          ) : null}
        </React.Fragment>
      ))}
      <FormSheet
        visible={sheet === 'create'}
        title="Ajouter un employé"
        fields={FIELDS}
        onClose={() => setSheet(null)}
        onSubmit={async (values) => {
          await post('/api/payroll/employees', toBody(FIELDS, values));
          resource.reload();
        }}
      />
      <FormSheet
        visible={sheet === 'import'}
        title="Importer un CSV"
        submitLabel="Importer"
        fields={[{ ...CSV[0]!, initial: template }]}
        onClose={() => setSheet(null)}
        onSubmit={async (values) => {
          const result = await post<{ created: number; updated: number; errors: unknown[] }>(
            '/api/payroll/employees/import',
            { csv: values.csv },
          );
          const errors = result.errors.length ? ` Erreurs : ${JSON.stringify(result.errors)}` : '';
          setReport(`Import terminé : ${result.created} créé(s), ${result.updated} mis à jour.${errors}`);
          resource.reload();
        }}
      />
    </Screen>
  );
}
