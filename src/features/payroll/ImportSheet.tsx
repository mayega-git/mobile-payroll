import React, { useState } from 'react';

import { checkCsv, MAX_CSV_BYTES, pickTextFile } from '@/shared/files/files';
import { InfoRow, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';

import { errorText, post, type Row } from './api';
import { PageBody, styles } from './components';

type Picked = { name: string; csv: string; lines: number };
type Report = { total?: number; created: number; updated: number; errors: Row[] };

function ImportForm({ columns, onImported, onClose }: { columns: Row[]; onImported: () => void; onClose: () => void }) {
  const [file, setFile] = useState<Picked | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  };
  const choose = () =>
    run(async () => {
      const picked = await pickTextFile();
      if (!picked) return;
      setFile(null);
      setReport(null);
      if (picked.size > MAX_CSV_BYTES) throw new Error('Fichier trop volumineux : découpez-le en plusieurs imports.');
      setFile({ name: picked.name, ...checkCsv(await picked.text()) });
    });
  const submit = () =>
    run(async () => {
      setReport(await post<Report>('/api/payroll/employees/import', { csv: file!.csv }));
      setFile(null);
      onImported();
    });

  const required = columns.filter((c) => c.required).map((c) => String(c.header));
  return (
    <>
      <Text style={styles.muted}>
        En-tête puis une ligne par employé, séparateur virgule ou point-virgule, encodage UTF-8.
        {required.length ? ` Colonnes requises : ${required.join(', ')}.` : ''}
      </Text>
      <PrimaryButton testID="csv-pick" label="Choisir un fichier CSV" variant="outline" disabled={busy} onPress={() => void choose()} />
      {file ? (
        <WhiteCard>
          <InfoRow label="Fichier" value={file.name} />
          <InfoRow label="Lignes détectées" value={String(file.lines)} />
          <PrimaryButton testID="csv-import" label="Importer" disabled={busy} onPress={() => void submit()} />
        </WhiteCard>
      ) : null}
      {busy ? <Text style={styles.muted}>Traitement en cours…</Text> : null}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {report ? (
        <WhiteCard>
          <Text style={styles.title}>Rapport d’import</Text>
          <InfoRow label="Créés" value={String(report.created)} />
          <InfoRow label="Mis à jour" value={String(report.updated)} />
          <InfoRow label="Erreurs" value={String(report.errors.length)} />
          {report.errors.map((e, i) => (
            <Text key={i} style={styles.error}>
              {[e.line !== undefined ? `Ligne ${e.line}` : '', e.matricule, e.message].filter(Boolean).join(' · ')}
            </Text>
          ))}
          <PrimaryButton label="Fermer" variant="outline" onPress={onClose} />
        </WhiteCard>
      ) : null}
    </>
  );
}

/** CSV import of payroll employees from a file of the phone, as on the web. */
export function ImportSheet({
  visible,
  ...form
}: {
  visible: boolean;
  title: string;
  columns: Row[];
  onImported: () => void;
  onClose: () => void;
}) {
  return visible ? (
    <PageBody onClose={form.onClose}>
      <ImportForm {...form} />
    </PageBody>
  ) : null;
}
ImportSheet.isPage = true;
