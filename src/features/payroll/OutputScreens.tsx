import { router, type Href } from 'expo-router';
import React, { useState } from 'react';

import { useCan, useSession } from '@/features/auth';
import { apiRequest } from '@/shared/api/client';
import { csvFile, shareFile } from '@/shared/files/files';
import { Badge } from '@/shared/ui/Badge';
import { HeroDarkCard, InfoRow, PillTabs, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text, TextInput } from '@/shared/ui/Text';

import { errorText, employeeName, money, post, text, useResource, type Row } from './api';
import { attempt, confirm, FormSheet, LinkRow, Screen, Status, styles, toBody, type Field } from './components';
import { PdfActions } from './PdfActions';
import { useEmployees } from './resources';

const DECLARATIONS = [
  { id: 'CNPS', label: 'CNPS', name: 'Déclaration CNPS', description: 'Cotisations de sécurité sociale, parts salariale et patronale.' },
  { id: 'DIPE', label: 'DIPE', name: 'Déclaration individuelle et périodique des employés', description: 'Déclaration des salariés à la CNPS, une ligne par salarié.' },
  { id: 'IRPP_CAC', label: 'IRPP / CAC', name: 'Déclaration IRPP et CAC', description: 'Impôt sur le revenu et centimes additionnels communaux retenus.' },
] as const;

export function DeclarationsScreen({ runId }: { runId?: string }) {
  const runs = useResource<Row[]>('/api/payroll/runs');
  const [picked, setRun] = useState<string | null>(runId ?? null);
  const [type, setType] = useState<(typeof DECLARATIONS)[number]['id']>('CNPS');
  // Declarations only exist for calculated runs; open on the latest one, as the web does.
  const calculated = (runs.data ?? [])
    .filter((r) => r.status !== 'DRAFT')
    .sort((a, b) => text(b, 'periode').localeCompare(text(a, 'periode')));
  const run = picked ?? (calculated[0] ? String(calculated[0].id) : null);
  const resource = useResource<Row>(run ? `/api/payroll/declarations?type=${type}&runId=${run}` : null);
  const declaration = resource.data && 'grandTotal' in resource.data ? resource.data : null;
  const kind = DECLARATIONS.find((d) => d.id === type)!;
  const [error, setError] = useState<string | null>(null);

  const exportCsv = async () => {
    setError(null);
    try {
      const { csv } = await apiRequest<{ csv: string }>(`/api/payroll/declarations/csv?type=${type}&runId=${run}`);
      const period = text(calculated.find((r) => String(r.id) === run), 'periode');
      await shareFile(csvFile(`${type}-${period || run}.csv`, csv));
    } catch (failure) {
      setError(errorText(failure));
    }
  };

  return (
    <Screen title="Déclarations" subtitle="Déclarations sociales et fiscales" back testID="declarations-screen">
      <Text style={styles.title}>Période (cycle de paie)</Text>
      <Status resource={runs} empty={runs.data !== null && calculated.length === 0 && 'Aucun cycle calculé. Calculez d’abord la paie.'} />
      {calculated.length > 0 ? (
        <PillTabs
          value={run ?? ''}
          onChange={setRun}
          options={calculated.map((r) => ({ id: String(r.id), label: text(r, 'periode') }))}
        />
      ) : null}
      <PillTabs value={type} onChange={setType} options={DECLARATIONS.map((d) => ({ id: d.id, label: d.label }))} />
      <WhiteCard>
        <Text style={styles.title}>{kind.name}</Text>
        <Text style={styles.muted}>{kind.description}</Text>
      </WhiteCard>
      <Status resource={resource} />
      {declaration ? (
        <>
          <HeroDarkCard>
            <InfoRow label="Employés déclarés" value={text(declaration, 'employeeCount') || '0'} />
            <InfoRow label="Base totale" value={money(declaration.totalGrossBase)} />
            <InfoRow label="Part salariale" value={money(declaration.totalEmployee)} />
            <InfoRow label="Part patronale" value={money(declaration.totalEmployer)} />
            <InfoRow label="Total à reverser" value={money(declaration.grandTotal)} highlight />
          </HeroDarkCard>
          <PrimaryButton testID="declaration-csv" label="Exporter en CSV" variant="outline" onPress={() => void exportCsv()} />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Text style={styles.title}>Détail par employé</Text>
          {((declaration.items as Row[] | undefined) ?? []).map((item, i) => (
            <WhiteCard key={text(item, 'employeeId') || i}>
              <Text style={styles.title}>{text(item, 'employeeName') || text(item, 'matricule')}</Text>
              <InfoRow label="N° sécurité sociale" value={text(item, 'socialSecurityNo') || '—'} />
              <InfoRow label="Base" value={money(item.grossBase)} />
              <InfoRow label="Part salariale" value={money(item.employeeContribution)} />
              <InfoRow label="Part patronale" value={money(item.employerContribution)} />
            </WhiteCard>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

const DOCUMENT_TYPES: Record<string, string> = {
  PAYSLIP: 'Bulletin de paie',
  FINAL_SETTLEMENT: 'Solde de tout compte',
  WORK_CERTIFICATE: 'Certificat de travail',
};

export function DocumentsScreen() {
  const { resource: list, employees } = useEmployees();
  const canRun = useCan('hrm:payroll:run');
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [picking, setPicking] = useState<'payslip' | 'settlement' | null>(null);
  const [checks, setChecks] = useState<Record<string, string>>({});
  const resource = useResource<Row[]>(employeeId ? `/api/payroll/documents?employeeId=${employeeId}` : null);
  const runs = useResource<Row[]>(picking === 'payslip' ? '/api/payroll/runs' : null);
  const settlements = useResource<Row[]>(picking === 'settlement' ? '/api/payroll/final-settlements' : null);
  const position = text(employees.find((e) => e.id === employeeId), 'position');
  const documents = resource.data ?? [];
  const needle = search.trim().toLowerCase();

  const generate = (path: string) =>
    void attempt(
      () => post(path),
      () => {
        setPicking(null);
        resource.reload();
      },
    );
  const payslip = (runId: string) =>
    void attempt(
      async () => {
        const entries = await apiRequest<Row[]>(`/api/payroll/runs/${runId}/entries`);
        const entry = entries.find((e) => e.employeeId === employeeId);
        if (!entry) throw new Error('Ce salarié n’a pas de bulletin dans ce cycle.');
        await post(`/api/payroll/documents/payslip?entryId=${entry.id}`);
      },
      () => {
        setPicking(null);
        resource.reload();
      },
    );
  const verify = async (id: string) => {
    try {
      const result = await apiRequest<{ valid?: boolean }>(`/api/payroll/documents/${id}/verify`);
      setChecks((c) => ({ ...c, [id]: result.valid ? 'Signature valide' : 'Signature INVALIDE' }));
    } catch {
      setChecks((c) => ({ ...c, [id]: 'Vérification impossible' }));
    }
  };

  return (
    <Screen title="Documents" subtitle="Bulletins, certificats et soldes scellés" back testID="documents-screen">
      <Text style={styles.title}>Employé</Text>
      <TextInput accessibilityLabel="Rechercher un employé" placeholder="Rechercher…" value={search} onChangeText={setSearch} style={styles.search} />
      <Status resource={list} empty={list.data?.length === 0 && 'Aucun salarié en paie.'} />
      {employees
        .filter((e) => (employeeId ? e.id === employeeId || needle : true))
        .filter((e) => !needle || employeeName(e).toLowerCase().includes(needle))
        .map((e) => (
          <PrimaryButton
            key={e.id}
            testID={`document-employee-${e.id}`}
            label={employeeName(e)}
            variant={employeeId === e.id ? 'primary' : 'outline'}
            onPress={() => {
              setEmployeeId(employeeId === e.id ? null : String(e.id));
              setPicking(null);
              setSearch('');
            }}
          />
        ))}
      {!employeeId ? <Text style={styles.muted}>Choisissez un employé pour consulter ses documents scellés.</Text> : null}
      {employeeId && canRun ? (
        <>
          <PrimaryButton testID="generate-payslip" label="Générer un bulletin" onPress={() => setPicking('payslip')} />
          <PrimaryButton
            testID="work-certificate"
            label="Certificat de travail"
            variant="outline"
            onPress={() =>
              confirm('Certificat de travail', 'Un document signé sera créé.', () =>
                generate(`/api/payroll/documents/work-certificate?employeeId=${employeeId}${position ? `&position=${encodeURIComponent(position)}` : ''}`),
              )
            }
          />
          <PrimaryButton label="Solde de tout compte" variant="outline" onPress={() => setPicking('settlement')} />
        </>
      ) : null}
      {picking === 'payslip' ? (
        <>
          <Status resource={runs} empty={runs.data?.length === 0 && 'Aucun cycle de paie.'} />
          {(runs.data ?? []).map((r) => (
            <LinkRow key={r.id} testID={`payslip-run-${r.id}`} title={`Cycle ${text(r, 'periode')}`} onPress={() => payslip(String(r.id))} />
          ))}
        </>
      ) : null}
      {picking === 'settlement' ? (
        <>
          <Status resource={settlements} />
          {settlements.data?.filter((x) => x.employeeId === employeeId).length === 0 ? (
            <Text style={styles.muted}>Aucun solde de tout compte calculé pour cet employé.</Text>
          ) : null}
          {(settlements.data ?? [])
            .filter((x) => x.employeeId === employeeId)
            .map((x) => (
              <LinkRow
                key={x.id}
                title={`Départ ${text(x, 'departureDate')}`}
                detail={money(x.netSettlement, text(x, 'currency'))}
                onPress={() => generate(`/api/payroll/documents/final-settlement?settlementId=${x.id}`)}
              />
            ))}
        </>
      ) : null}
      {employeeId ? (
        <>
          <HeroDarkCard>
            <InfoRow label="Total documents" value={String(documents.length)} />
            {Object.entries(DOCUMENT_TYPES).map(([id, name]) => (
              <InfoRow key={id} label={name} value={String(documents.filter((d) => d.type === id).length)} />
            ))}
          </HeroDarkCard>
          <Status resource={resource} empty={resource.data?.length === 0 && 'Aucun document pour cet employé.'} />
          {documents.map((doc) => (
            <WhiteCard key={doc.id}>
              <Text style={styles.title}>{DOCUMENT_TYPES[text(doc, 'type')] ?? text(doc, 'type')}</Text>
              <InfoRow label="Période" value={text(doc, 'periode') || '—'} />
              <InfoRow label="Signé le" value={text(doc, 'signedAt').slice(0, 10) || '—'} />
              <InfoRow label="Code de vérification" value={text(doc, 'verificationCode')} />
              <Badge label={checks[String(doc.id)] ?? 'Non vérifié'} />
              <PrimaryButton testID={`verify-${doc.id}`} label="Vérifier" variant="outline" onPress={() => void verify(String(doc.id))} />
              {doc.fileId ? (
                <PdfActions testID={`pdf-${doc.id}`} fallbackName={`document-${doc.id}.pdf`} getDocument={async () => doc} />
              ) : null}
            </WhiteCard>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

const PASSWORD: Field[] = [
  { key: 'currentPassword', label: 'Mot de passe actuel', type: 'secret', required: true },
  { key: 'newPassword', label: 'Nouveau mot de passe', type: 'secret', required: true },
];

export function AccountScreen() {
  const { session } = useSession();
  const [changing, setChanging] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <Screen title="Mon compte" back testID="account-screen">
      <WhiteCard>
        <InfoRow label="Nom" value={session?.user.fullName ?? ''} />
        <InfoRow label="Adresse e-mail" value={session?.user.email ?? ''} />
        <InfoRow label="Organisation" value={session?.workspace?.organizationName ?? '—'} />
      </WhiteCard>
      <LinkRow testID="change-password" title="Changer mon mot de passe" onPress={() => setChanging(true)} />
      {done ? <Text style={styles.muted}>Mot de passe modifié.</Text> : null}
      <LinkRow testID="open-help" title="À propos et aide" onPress={() => router.push('/help' as Href)} />
      <FormSheet
        visible={changing}
        title="Changer mon mot de passe"
        fields={PASSWORD}
        onClose={() => setChanging(false)}
        onSubmit={async (values) => {
          await post('/api/payroll/account/password', toBody(PASSWORD, values));
          setDone(true);
        }}
      />
    </Screen>
  );
}
