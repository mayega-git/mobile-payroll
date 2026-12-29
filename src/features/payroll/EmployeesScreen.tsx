import React, { useState } from 'react';

import { useWebMessages } from '@/shared/i18n/useWebMessages';
import { useCan, useIsStandalone } from '@/features/auth';
import { apiRequest } from '@/shared/api/client';
import { csvFile, pickSaveFolder, shareFile } from '@/shared/files/files';
import { HeroDarkCard, InfoRow, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';

import { errorText, employeeName, money, post, remove, text, useResource, type Row } from './api';
import { attempt, confirm, FormSheet, LinkRow, Screen, Status, styles, toBody, type Field } from './components';
import { ImportSheet } from './ImportSheet';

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

export function EmployeesScreen() {
  const say = useWebMessages('payroll');
  const standalone = useIsStandalone();
  // HRM organizations manage their people in the HRM application: read only here.
  const resource = useResource<Row[]>(standalone ? '/api/payroll/employees' : null);
  const canRun = useCan('hrm:payroll:run') && standalone;
  const [sheet, setSheet] = useState<'create' | 'import' | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const template = useResource<{ csv: string; columns?: Row[] }>(canRun ? '/api/payroll/employees/template' : null);

  const saveTemplate = async (action: 'save' | 'share') => {
    setReport(null);
    try {
      const write = action === 'save' ? await pickSaveFolder() : shareFile;
      if (!write) return;
      const { csv } = await apiRequest<{ csv: string }>('/api/payroll/employees/template');
      await write(csvFile('modele-employes-paie.csv', csv));
      if (action === 'save') setReport('Modèle enregistré : modele-employes-paie.csv');
    } catch (error) {
      setReport(errorText(error));
    }
  };

  if (!standalone) {
    return (
      <Screen title="Employés paie" testID="payroll-employees-screen">
        <WhiteCard>
          <Text style={styles.title}>{say('localEmployees.hrmManaged.title')}</Text>
          <Text style={styles.muted}>{say('localEmployees.hrmManaged.body')}</Text>
        </WhiteCard>
      </Screen>
    );
  }
  return (
    <Screen title="Employés paie" testID="payroll-employees-screen">
      {resource.data ? (
        <HeroDarkCard>
          <InfoRow label="Source" value="Données de paie locales" />
          <InfoRow label="Total" value={String(resource.data.length)} />
          <InfoRow label="Actifs" value={String(resource.data.filter((e) => e.active !== false).length)} />
        </HeroDarkCard>
      ) : null}
      {canRun ? (
        <>
          <PrimaryButton testID="new-employee" label="Ajouter un employé" icon="add" onPress={() => setSheet('create')} />
          <PrimaryButton testID="open-import" label="Importer un CSV" variant="outline" onPress={() => setSheet('import')} />
          <PrimaryButton label="Télécharger le modèle" variant="outline" onPress={() => void saveTemplate('save')} />
          <PrimaryButton label="Partager le modèle" variant="outline" onPress={() => void saveTemplate('share')} />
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
      <ImportSheet
        visible={sheet === 'import'}
        title="Importer un CSV"
        columns={template.data?.columns ?? []}
        onClose={() => setSheet(null)}
        onImported={resource.reload}
      />
    </Screen>
  );
}
