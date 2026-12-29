/** Browser version of the file actions, used to try the screens without a phone. */
import * as DocumentPicker from 'expo-document-picker';

import { CSV_MIME_TYPES, safeFileName, type AppFile, type PickedText, type SaveFile } from './types';

export * from './types';

const objectUrl = (file: AppFile) =>
  URL.createObjectURL(new Blob([file.content as BlobPart], { type: file.mimeType }));

function download(file: AppFile) {
  const link = document.createElement('a');
  link.href = objectUrl(file);
  link.download = safeFileName(file.name);
  link.click();
  URL.revokeObjectURL(link.href);
}

export async function shareFile(file: AppFile): Promise<void> {
  download(file);
}

export async function previewFile(file: AppFile): Promise<void> {
  if (!window.open(objectUrl(file), '_blank')) download(file);
}

/** The browser prints from its own viewer. */
export const printPdf = previewFile;

export async function pickSaveFolder(): Promise<SaveFile | null> {
  return async (file) => download(file);
}

export async function pickTextFile(): Promise<PickedText | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: CSV_MIME_TYPES });
  if (result.canceled) return null;
  const asset = result.assets[0]!;
  return { name: asset.name, size: asset.size ?? 0, text: () => asset.file!.text() };
}
