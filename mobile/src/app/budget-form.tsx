import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button, ChipPicker, Field, FormScreen, Input, Notice, type IconName } from '@/components/ui';
import { confirm } from '@/lib/confirm';
import { db } from '@/lib/db';
import { centsToInput, currentMonth, monthLabel, parseAmountToCents } from '@/lib/format';
import { useLookups } from '@/lib/lookups';
import { goBack } from '@/lib/nav';
import type { Budget } from '@/lib/types';

/** Sets a category's limit for `month`. With `category_id`, edits the budget that category already has. */
export default function BudgetForm() {
  const params = useLocalSearchParams<{ month?: string; category_id?: string }>();
  const month = params.month ?? currentMonth();
  const { categories } = useLookups();

  const [existing, setExisting] = useState<Budget | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(params.category_id ? Number(params.category_id) : null);
  const [limit, setLimit] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Picking a category that already has a budget loads its limit, so saving never replaces one by surprise
  useEffect(() => {
    if (!categoryId) return;
    db.budgetFor(categoryId, month)
      .then((b) => {
        setExisting(b);
        if (b) setLimit(centsToInput(b.limit_cents));
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [categoryId, month]);

  async function save() {
    if (saving) return;
    if (!categoryId) return setError('Pick a category.');
    const cents = parseAmountToCents(limit);
    if (!cents || cents <= 0) return setError('Enter a monthly limit greater than 0.');
    setError(null);
    setSaving(true);
    try {
      await db.setBudget({ category_id: categoryId, month, limit_cents: cents });
      goBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  }

  async function remove() {
    if (existing && (await confirm('Remove budget?', 'Your transactions are not affected.', 'Remove'))) {
      try {
        await db.deleteBudget(existing.id);
        goBack();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: `Budget for ${monthLabel(month)}` }} />
      <FormScreen
        footer={
          <>
            <Button title="Save budget" onPress={save} loading={saving} />
            {existing && <Button title="Remove budget" variant="danger" icon="trash-outline" onPress={remove} disabled={saving} />}
          </>
        }>
        {error && <Notice tone="danger" icon="alert-circle">{error}</Notice>}
        <Field label="Category">
          <ChipPicker
            value={categoryId}
            onChange={setCategoryId}
            options={categories
              .filter((c) => c.kind === 'expense' && (!params.category_id || c.id === categoryId))
              .map((c) => ({ value: c.id, label: c.name, color: c.color, icon: c.icon as IconName }))}
          />
        </Field>
        <Field label="Monthly limit in euros">
          <Input value={limit} onChangeText={setLimit} onSubmitEditing={save} accessibilityLabel="Monthly limit in euros" placeholder="0,00" keyboardType="decimal-pad" autoFocus />
        </Field>
      </FormScreen>
    </>
  );
}
