import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { Button, Card, IconTile, Notice, Row, RowGroup, Screen, Section, Segmented, Text } from '@/components/ui';
import { backupFileName, fromBackup, toBackup, toCsv } from '@/lib/backup';
import { confirm } from '@/lib/confirm';
import { db } from '@/lib/db';
import { pickTextFile, saveTextFile } from '@/lib/files';
import { dayLabel, todayISO } from '@/lib/format';
import { setPrefs, usePrefs, type ThemeChoice } from '@/lib/prefs';
import { space, useTheme } from '@/lib/theme';
import { useQuery } from '@/lib/useQuery';

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The local calendar day of a saved date and time. */
function dayOf(iso: string): string {
  const d = new Date(iso);
  return dayLabel(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
}

export default function Settings() {
  const t = useTheme();
  const prefs = usePrefs();
  const { data: stats } = useQuery(() => db.stats());
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: 'accent' | 'danger'; text: string } | null>(null);

  /** Runs one action at a time and shows how it went. An action that returns nothing was cancelled. */
  async function run(name: string, action: () => Promise<string | void>) {
    setBusy(name);
    setMessage(null);
    try {
      const done = await action();
      if (done) setMessage({ tone: 'accent', text: done });
    } catch (e) {
      setMessage({ tone: 'danger', text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  }

  async function saveBackup() {
    const saved =
      (await saveTextFile(backupFileName(), toBackup(await db.exportAll()), 'application/json')) ||
      (await confirm('Was the file saved?', "The phone doesn't tell the app. Answer yes only if you chose a place for it.", 'Yes', true));
    if (!saved) throw new Error('No backup was made.');
    await setPrefs({ last_backup: new Date().toISOString() });
    return 'Backup file made. Keep it somewhere other than this device, such as a cloud drive.';
  }

  async function restoreBackup() {
    const text = await pickTextFile();
    if (text === null) return;
    const { data, exportedAt } = fromBackup(text);
    const contents = `${count(data.accounts.length, 'account')} and ${count(data.transactions.length, 'transaction')}`;
    const from = exportedAt && !Number.isNaN(Date.parse(exportedAt)) ? ` from ${dayOf(exportedAt)}` : '';
    const now = stats ? `${count(stats.accounts, 'account')} and ${count(stats.transactions, 'transaction')}` : 'data';
    const ok = await confirm('Replace everything on this device?', `The backup${from} has ${contents}. It replaces the ${now} here now. This cannot be undone.`, 'Replace');
    if (!ok) return;
    await db.importAll(data);
    return `Restored ${contents}.`;
  }

  async function exportCsv() {
    if (await saveTextFile(`finance-transactions-${todayISO()}.csv`, toCsv(await db.exportAll()), 'text/csv')) return 'Spreadsheet file made.';
  }

  async function eraseAll() {
    const ok = await confirm('Erase all data?', 'Every account, transaction, budget and category on this device is deleted. This cannot be undone.', 'Erase everything');
    if (!ok) return;
    await db.eraseAll();
    return 'Everything was erased.';
  }

  return (
    <Screen>
      {message && <Notice tone={message.tone} icon={message.tone === 'danger' ? 'alert-circle' : 'checkmark-circle'}>{message.text}</Notice>}

      <Section title="Organise">
        <RowGroup>
          <Row
            chevron
            title="Categories"
            subtitle={stats && count(stats.categories, 'category', 'categories')}
            leading={<IconTile icon="pricetags" color={t.accent} background={t.accentSoft} />}
            onPress={() => router.push('/categories')}
          />
          <Row
            chevron
            title="Repeating transactions"
            subtitle={stats && (stats.recurring ? `${stats.recurring} active` : 'Rent, salary, subscriptions')}
            leading={<IconTile icon="repeat" color={t.accent} background={t.accentSoft} />}
            onPress={() => router.push('/recurring')}
          />
        </RowGroup>
      </Section>

      <Section title="Backup">
        <Card style={{ gap: space.lg }}>
          <View style={{ gap: space.xs }}>
            <Text>{stats ? `${count(stats.accounts, 'account')}, ${count(stats.transactions, 'transaction')}, ${count(stats.budgets, 'budget')}` : ' '}</Text>
            <Text variant="caption">
              {Platform.OS === 'web'
                ? 'Saved only in this browser or desktop app. Clearing its data deletes everything.'
                : 'Saved only on this phone. Uninstalling the app deletes everything.'}{' '}
              A backup file keeps a copy, and moves your data to another device: save it here, restore it there.
            </Text>
            <Text variant="caption">{prefs.last_backup ? `Last backup: ${dayOf(prefs.last_backup)}` : 'No backup made yet on this device.'}</Text>
          </View>
          <View style={{ gap: space.sm }}>
            <Button title="Save a backup" icon="download-outline" onPress={() => run('save', saveBackup)} loading={busy === 'save'} disabled={!!busy} />
            <Button title="Restore a backup" variant="secondary" icon="folder-open-outline" onPress={() => run('restore', restoreBackup)} disabled={!!busy} />
            <Button title="Export transactions to a spreadsheet" variant="ghost" icon="grid-outline" onPress={() => run('csv', exportCsv)} disabled={!!busy} />
          </View>
        </Card>
      </Section>

      <Section title="Appearance">
        <Segmented<ThemeChoice>
          value={prefs.theme}
          onChange={(theme) => run('theme', () => setPrefs({ theme }))}
          options={[
            { value: 'system', label: 'Like the device' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
      </Section>

      <Button title="Erase all data" variant="danger" icon="trash-outline" onPress={() => run('erase', eraseAll)} disabled={!!busy} />
    </Screen>
  );
}
