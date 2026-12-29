export type AppFile = { name: string; mimeType: string; content: Uint8Array | string };
export type SaveFile = (file: AppFile) => Promise<void>;
export type PickedText = { name: string; size: number; text: () => Promise<string> };

/** Android file managers label CSV files in several ways. */
export const CSV_MIME_TYPES = [
  'text/csv',
  'text/comma-separated-values',
  'application/csv',
  'application/vnd.ms-excel',
  'text/plain',
];

export const safeFileName = (name: string): string =>
  name.replace(/[\\/:*?"<>|]+/g, '_').replace(/^\.+/, '').trim() || 'document';

/** Excel reads accented UTF-8 correctly only with this mark, as the web download adds it. */
export const csvFile = (name: string, csv: string): AppFile => ({
  name,
  mimeType: 'text/csv',
  content: `\uFEFF${csv}`,
});

/** Fastify refuses JSON bodies above 1 MiB: stop earlier with a clear message. */
export const MAX_CSV_BYTES = 900_000;

/** Returns the usable content, or throws what the user must fix. */
export function checkCsv(content: string): { csv: string; lines: number } {
  const csv = content.replace(/^\uFEFF/, '');
  if (csv.includes('\uFFFD')) {
    throw new Error('Caractères illisibles : enregistrez le fichier au format CSV UTF-8.');
  }
  const lines = csv.split('\n').filter((line) => line.trim()).length - 1;
  if (lines < 1) throw new Error('Le fichier ne contient aucune ligne sous l’en-tête.');
  return { csv, lines };
}
