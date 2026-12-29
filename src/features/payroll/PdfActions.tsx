import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { apiDownload } from '@/shared/api/client';
import { pickSaveFolder, previewFile, printPdf, shareFile, type AppFile } from '@/shared/files/files';
import { PrimaryButton } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { spacing } from '@/shared/ui/theme';

import { errorText, text, type Row } from './api';
import { styles } from './components';

/** Fetches the signed PDF of a stored payroll document. */
export async function documentFile(document: Row, fallbackName: string): Promise<AppFile> {
  const fileId = text(document, 'fileId');
  if (!fileId) throw new Error('Ce document n’a pas de fichier.');
  return {
    name: text(document, 'fileName') || fallbackName,
    mimeType: 'application/pdf',
    content: await apiDownload(`/api/files/${encodeURIComponent(fileId)}`),
  };
}

const ACTIONS = [
  ['view', 'Voir le PDF'],
  ['save', 'Télécharger'],
  ['print', 'Imprimer'],
  ['share', 'Partager'],
] as const;
type ActionKey = (typeof ACTIONS)[number][0];

/**
 * View, save, print and share one signed PDF. `getDocument` may create the document on the
 * server: it runs once, the following actions reuse its answer.
 */
export function PdfActions({
  testID,
  fallbackName,
  getDocument,
}: {
  testID: string;
  fallbackName: string;
  getDocument: () => Promise<Row>;
}) {
  const cached = useRef<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);

  const perform = async (key: ActionKey): Promise<string | void> => {
    // Folder first: nothing is generated when the user gives up.
    const write = key === 'save' ? await pickSaveFolder() : null;
    if (key === 'save' && !write) return;
    cached.current ??= await getDocument();
    const file = await documentFile(cached.current, fallbackName);
    if (write) {
      await write(file);
      return `Fichier enregistré : ${file.name}`;
    }
    if (key === 'view') return previewFile(file);
    if (key === 'print') return printPdf(file);
    return shareFile(file);
  };
  const run = async (key: ActionKey) => {
    setBusy(true);
    setMessage(null);
    try {
      const done = await perform(key);
      if (done) setMessage({ text: done, failed: false });
    } catch (error) {
      setMessage({ text: errorText(error), failed: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.gap}>
      <View style={local.grid}>
        {ACTIONS.map(([key, label]) => (
          <View key={key} style={local.cell}>
            <PrimaryButton testID={`${testID}-${key}`} label={label} variant="outline" disabled={busy} onPress={() => void run(key)} />
          </View>
        ))}
      </View>
      {busy ? <Text style={styles.muted}>Préparation du document…</Text> : null}
      {message ? (
        <Text accessibilityRole={message.failed ? 'alert' : undefined} style={message.failed ? styles.error : styles.muted}>
          {message.text}
        </Text>
      ) : null}
    </View>
  );
}

const local = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cell: { flexGrow: 1, flexBasis: '45%' },
});
