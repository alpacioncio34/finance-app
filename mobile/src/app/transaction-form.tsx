import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { DateField } from '@/components/DateField';
import { Button, ChipPicker, Field, FormScreen, Input, Loader, Notice, Segmented, type IconName } from '@/components/ui';
import { confirm } from '@/lib/confirm';
import { PERIODS } from '@/lib/constants';
import { db } from '@/lib/db';
import { centsToInput, dayLabel, formatMoney, parseAmountToCents, todayISO } from '@/lib/format';
import { useLookups } from '@/lib/lookups';
import { goBack } from '@/lib/nav';
import { nextAfter } from '@/lib/recurring';
import { font, useTheme } from '@/lib/theme';
import type { Every, TxKind } from '@/lib/types';

/** New transaction, or edit one (`id`), or edit a repeating one (`rule`). `kind` preselects the kind of a new one. */
export default function TransactionForm() {
  const t = useTheme();
  const params = useLocalSearchParams<{ id?: string; rule?: string; kind?: TxKind }>();
  const editingId = params.id ? Number(params.id) : null;
  const ruleId = params.rule ? Number(params.rule) : null;
  const isNew = !editingId && !ruleId;
  const { accounts, categories, loading: lookupsLoading } = useLookups();

  const [ready, setReady] = useState(false);
  const [kind, setKind] = useState<TxKind>(params.kind ?? 'expense');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(todayISO());
  const [accountId, setAccountId] = useState<number | null>(null);
  const [toAccountId, setToAccountId] = useState<number | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [every, setEvery] = useState<Every | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Fill the form: from the row being edited, or with the account used last
  useEffect(() => {
    async function load() {
      if (editingId || ruleId) {
        const row = editingId ? await db.transaction(editingId) : await db.recurringOne(ruleId!);
        setKind(row.kind);
        setAmount(centsToInput(row.amount_cents));
        setDescription(row.description);
        setAccountId(row.account_id);
        setToAccountId(row.to_account_id);
        setCategoryId(row.category_id);
        if ('every' in row) {
          setEvery(row.every);
          setDate(row.next_date);
        } else {
          setDate(row.date);
        }
      } else {
        setAccountId(await db.lastUsedAccountId());
      }
      setReady(true);
    }
    load().catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [editingId, ruleId]);

  const noAccounts = isNew && !lookupsLoading && accounts.length === 0;
  const canTransfer = accounts.length > 1 || kind === 'transfer';
  const cents = parseAmountToCents(amount);
  const showForm = ready && !noAccounts;

  function changeKind(k: TxKind) {
    setKind(k);
    setCategoryId(null);
    setAccountError(null);
  }

  async function save() {
    setError(null);
    const badAmount = !cents || cents <= 0;
    const badAccounts = !accountId || (kind === 'transfer' && (!toAccountId || toAccountId === accountId));
    setAmountError(badAmount ? 'Enter an amount greater than 0, for example 12,50.' : null);
    setAccountError(badAccounts ? (kind === 'transfer' ? 'Pick a different account for each side.' : 'Pick an account.') : null);
    if (badAmount || badAccounts || saving) return;

    setSaving(true);
    const movement = {
      kind,
      account_id: accountId,
      to_account_id: kind === 'transfer' ? toAccountId : null,
      category_id: kind === 'transfer' ? null : categoryId,
      amount_cents: cents,
      description,
    };
    try {
      if (editingId) await db.updateTransaction(editingId, { ...movement, date });
      else if (ruleId) await db.updateRecurring(ruleId, { ...movement, every: every ?? 'month', next_date: date });
      else await db.createTransaction({ ...movement, date }, every ?? undefined);
      goBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  }

  async function remove() {
    const ok = ruleId
      ? await confirm('Stop repeating?', 'Transactions it already added are kept.', 'Stop')
      : await confirm('Delete transaction?', 'This cannot be undone.');
    if (!ok) return;
    try {
      if (ruleId) await db.deleteRecurring(ruleId);
      else if (editingId) await db.deleteTransaction(editingId);
      goBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const accountOptions = accounts.map((a) => ({ value: a.id, label: a.name }));
  const title = ruleId ? 'Repeating transaction' : editingId ? 'Edit transaction' : 'New transaction';

  return (
    <>
      <Stack.Screen options={{ title }} />
      <FormScreen
        footer={
          showForm && (
            <>
              <Button title={isNew ? 'Add transaction' : 'Save changes'} onPress={save} loading={saving} />
              {editingId && <Button title="Delete transaction" variant="danger" icon="trash-outline" onPress={remove} disabled={saving} />}
              {ruleId && <Button title="Stop repeating" variant="danger" icon="stop-circle-outline" onPress={remove} disabled={saving} />}
            </>
          )
        }>
        {error && <Notice tone="danger" icon="alert-circle">{error}</Notice>}
        {!ready && !error && <Loader />}

        {noAccounts && (
          <Notice
            tone="accent"
            icon="wallet-outline"
            title="You need an account first"
            action={<Button title="Add an account" size="small" icon="add" onPress={() => router.replace('/account-form')} />}>
            A transaction belongs to an account, such as your wallet or your current account.
          </Notice>
        )}

        {showForm && (
          <>
            <Segmented<TxKind>
              value={kind}
              onChange={changeKind}
              options={[
                { value: 'expense', label: 'Spent', color: t.expense },
                { value: 'income', label: 'Income', color: t.income },
                ...(canTransfer ? [{ value: 'transfer' as const, label: 'Transfer', color: t.accent }] : []),
              ]}
            />

            {/* From a thousand up, show the amount back: it makes clear how "1.500" was understood */}
            <Field label="Amount in euros" error={amountError} hint={cents && cents >= 100_000 ? formatMoney(cents) : undefined}>
              <Input
                value={amount}
                onChangeText={setAmount}
                onSubmitEditing={save}
                placeholder="0,00"
                accessibilityLabel="Amount in euros"
                keyboardType="decimal-pad"
                autoFocus={isNew}
                invalid={!!amountError}
                style={{ fontFamily: font.displayHeavy, fontSize: 30, color: kind === 'income' ? t.income : t.text }}
              />
            </Field>

            <Field label="Description">
              <Input
                value={description}
                onChangeText={setDescription}
                onSubmitEditing={save}
                accessibilityLabel="Description"
                placeholder={kind === 'transfer' ? 'e.g. Monthly savings' : 'e.g. Mercadona'}
                maxLength={200}
              />
            </Field>

            {kind !== 'transfer' && (
              <Field label="Category" hint="Tap the selected one again to leave it without a category.">
                <ChipPicker
                  value={categoryId}
                  onChange={(v) => (v === NEW_CATEGORY ? router.push({ pathname: '/category-form', params: { kind } }) : setCategoryId(v === categoryId ? null : v))}
                  options={[
                    ...categories.filter((c) => c.kind === kind).map((c) => ({ value: c.id, label: c.name, color: c.color, icon: c.icon as IconName })),
                    { value: NEW_CATEGORY, label: 'New category', icon: 'add' as const },
                  ]}
                />
              </Field>
            )}

            <Field label={kind === 'transfer' ? 'From' : 'Account'} error={kind === 'transfer' ? null : accountError}>
              <ChipPicker value={accountId} onChange={setAccountId} options={accountOptions} />
            </Field>
            {kind === 'transfer' && (
              <Field label="To" error={accountError} hint="Transfers don't count as income or spending.">
                <ChipPicker value={toAccountId} onChange={setToAccountId} options={accountOptions.filter((a) => a.value !== accountId)} />
              </Field>
            )}

            <DateField label={ruleId ? 'Next date' : 'Date'} value={date} onChange={setDate} shortcuts={ruleId ? 'none' : 'past'} />

            {!editingId && (
              <Field
                label="Repeat"
                hint={
                  ruleId
                    ? 'Changes apply from the next date on.'
                    : every
                      ? `Added again by itself on ${dayLabel(nextAfter(date, every, date))}, and so on. Manage it in Settings.`
                      : undefined
                }>
                <ChipPicker<Every | 'never'>
                  value={every ?? 'never'}
                  onChange={(v) => setEvery(v === 'never' ? null : v)}
                  options={[...(ruleId ? [] : [{ value: 'never' as const, label: 'Never' }]), ...PERIODS]}
                />
              </Field>
            )}
          </>
        )}
      </FormScreen>
    </>
  );
}

const NEW_CATEGORY = 0;
