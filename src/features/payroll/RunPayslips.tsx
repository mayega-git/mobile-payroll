import React, { useRef, useState } from 'react';

import { pickSaveFolder } from '@/shared/files/files';
import { PrimaryButton } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';

import { errorText, post, type Row } from './api';
import { styles } from './components';
import { documentFile } from './PdfActions';

/** Web "download the cycle": one signed PDF per payslip, saved in a folder chosen once. */
export function RunPayslips({ entries, periode }: { entries: Row[]; periode: string }) {
  const busy = useRef(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const download = async () => {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    let saved = 0;
    try {
      const write = await pickSaveFolder();
      if (!write) return;
      for (const entry of entries) {
        setProgress(`Bulletin ${saved + 1} sur ${entries.length}…`);
        const document = await post<Row>(`/api/payroll/documents/payslip?entryId=${entry.id}`);
        await write(await documentFile(document, `bulletin-${periode}-${String(entry.id).slice(0, 6)}.pdf`));
        saved += 1;
      }
      setProgress(`${saved} bulletin(s) enregistré(s).`);
    } catch (failure) {
      setProgress(null);
      setError(`Arrêt après ${saved} bulletin(s) sur ${entries.length} : ${errorText(failure)}`);
    } finally {
      busy.current = false;
    }
  };

  return (
    <>
      <PrimaryButton testID="run-download" label="Télécharger tous les bulletins" variant="outline" onPress={() => void download()} />
      {progress ? <Text style={styles.muted}>{progress}</Text> : null}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </>
  );
}
