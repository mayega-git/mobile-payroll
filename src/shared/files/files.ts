/** Files on the phone: preview, print, share, save in a chosen folder, pick a CSV. */
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { CSV_MIME_TYPES, safeFileName, type AppFile, type PickedText, type SaveFile } from './types';

export * from './types';

/** Android: lets the receiving application read our content URI (FLAG_GRANT_READ_URI_PERMISSION). */
const GRANT_READ = 1;

async function toCache(file: AppFile): Promise<File> {
  const target = new File(Paths.cache, safeFileName(file.name));
  target.create({ overwrite: true });
  await target.write(file.content);
  return target;
}

export async function shareFile(file: AppFile): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Le partage n’est pas disponible sur cet appareil.');
  const target = await toCache(file);
  await Sharing.shareAsync(target.uri, { mimeType: file.mimeType, dialogTitle: file.name });
}

/** Opens the file in the phone's viewer; falls back to the share sheet when there is none. */
export async function previewFile(file: AppFile): Promise<void> {
  if (Platform.OS === 'android') {
    const target = await toCache(file);
    try {
      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
        data: target.contentUri,
        type: file.mimeType,
        flags: GRANT_READ,
      });
      return;
    } catch {
      // No application can display it.
    }
  }
  await shareFile(file);
}

export async function printPdf(file: AppFile): Promise<void> {
  const target = await toCache(file);
  try {
    await Print.printAsync({ uri: target.uri });
  } catch (error) {
    // Closing the print dialog is not a failure.
    if (!/did not complete|cancel/i.test(String(error))) throw error;
  }
}

/** Asks for a folder once, then writes each file there. Null when the user gives up. */
export async function pickSaveFolder(): Promise<SaveFile | null> {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (error) {
    if (/cancel/i.test(String(error))) return null;
    throw error;
  }
  return async (file) => {
    await folder.createFile(safeFileName(file.name), file.mimeType).write(file.content);
  };
}

export async function pickTextFile(): Promise<PickedText | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: CSV_MIME_TYPES, copyToCacheDirectory: true });
  if (result.canceled) return null;
  const asset = result.assets[0]!;
  return { name: asset.name, size: asset.size ?? 0, text: () => new File(asset.uri).text() };
}
