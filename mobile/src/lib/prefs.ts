/** Settings of this device. They are not financial data, so they are stored apart from it and left out of backups. */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

const KEY = 'finance.prefs';

export type ThemeChoice = 'system' | 'light' | 'dark';

export interface Prefs {
  theme: ThemeChoice;
  /** When the last backup file was made on this device, as an ISO date and time. */
  last_backup: string | null;
}

let prefs: Prefs = { theme: 'system', last_backup: null };
const listeners = new Set<() => void>();

/** Call once at startup. Unreadable settings are ignored: the defaults are fine. */
export async function initPrefs(): Promise<void> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}') as Partial<Prefs>;
    prefs = {
      theme: saved.theme === 'light' || saved.theme === 'dark' ? saved.theme : 'system',
      last_backup: typeof saved.last_backup === 'string' ? saved.last_backup : null,
    };
    listeners.forEach((l) => l());
  } catch {
    // Keep the defaults
  }
}

export async function setPrefs(patch: Partial<Prefs>): Promise<void> {
  prefs = { ...prefs, ...patch };
  listeners.forEach((l) => l());
  await AsyncStorage.setItem(KEY, JSON.stringify(prefs));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, () => prefs, () => prefs);
}
