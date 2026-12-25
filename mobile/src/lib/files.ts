import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

/**
 * Hands a text file to the user through the phone's share sheet: save it to Files or Drive, or send it.
 * Returns whether it was certainly saved. Here that is never known: a phone doesn't say if the sheet was just closed.
 */
export async function saveTextFile(name: string, text: string, mimeType: string): Promise<boolean> {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(text);
  await shareAsync(file.uri, { mimeType, dialogTitle: name });
  return false;
}

/** Lets the user choose a file and returns its text, or null if they cancel. */
export async function pickTextFile(): Promise<string | null> {
  // Any type: Android often doesn't recognise .json files that came from a chat or a download
  const result = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (result.canceled) return null;
  return new File(result.assets[0].uri).text();
}
