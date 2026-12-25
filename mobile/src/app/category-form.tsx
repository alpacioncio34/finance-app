import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Field, FormScreen, IconTile, Input, Loader, Notice, Segmented, type IconName } from '@/components/ui';
import { confirm } from '@/lib/confirm';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '@/lib/constants';
import { db } from '@/lib/db';
import { goBack } from '@/lib/nav';
import { radius, space, useTheme } from '@/lib/theme';
import type { CategoryKind } from '@/lib/types';

/** New category (`kind` preselects its kind), or edit an existing one (`id`). */
export default function CategoryForm() {
  const t = useTheme();
  const params = useLocalSearchParams<{ id?: string; kind?: CategoryKind }>();
  const editingId = params.id ? Number(params.id) : null;

  const [ready, setReady] = useState(!editingId);
  const [uses, setUses] = useState(0);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<CategoryKind>(params.kind === 'income' ? 'income' : 'expense');
  const [color, setColor] = useState(CATEGORY_COLORS[6]);
  const [icon, setIcon] = useState<string>(CATEGORY_ICONS[0]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editingId) return;
    db.category(editingId)
      .then((c) => {
        setName(c.name);
        setKind(c.kind);
        setColor(c.color);
        setIcon(c.icon);
        setUses(c.uses);
        setReady(true);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [editingId]);

  async function save() {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      if (editingId) await db.updateCategory(editingId, { name, color, icon });
      else await db.createCategory({ name, kind, color, icon });
      goBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  }

  async function remove() {
    const kept = uses ? `${uses} transaction${uses === 1 ? ' stays' : 's stay'}, without a category. ` : '';
    if (!editingId || !(await confirm(`Delete "${name}"?`, `${kept}Its budgets are deleted.`))) return;
    try {
      await db.deleteCategory(editingId);
      goBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  // Colours and icons already in use stay available even if they aren't in the lists
  const colors = CATEGORY_COLORS.includes(color) ? CATEGORY_COLORS : [color, ...CATEGORY_COLORS];
  const icons = CATEGORY_ICONS.includes(icon as IconName) ? CATEGORY_ICONS : [icon as IconName, ...CATEGORY_ICONS];

  return (
    <>
      <Stack.Screen options={{ title: editingId ? 'Edit category' : 'New category' }} />
      <FormScreen
        footer={
          ready && (
            <>
              <Button title={editingId ? 'Save changes' : 'Create category'} onPress={save} loading={saving} />
              {editingId && <Button title="Delete category" variant="danger" icon="trash-outline" onPress={remove} disabled={saving} />}
            </>
          )
        }>
        {error && <Notice tone="danger" icon="alert-circle">{error}</Notice>}
        {!ready && !error && <Loader />}
        {ready && (
          <>
            {!editingId && (
              <Segmented<CategoryKind>
                value={kind}
                onChange={setKind}
                options={[
                  { value: 'expense', label: 'Spending', color: t.expense },
                  { value: 'income', label: 'Income', color: t.income },
                ]}
              />
            )}
            <Field label="Name">
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <IconTile icon={icon} color={color} size={48} />
                <View style={{ flex: 1 }}>
                  <Input value={name} onChangeText={setName} onSubmitEditing={save} accessibilityLabel="Name" placeholder="e.g. Pets" maxLength={40} autoFocus={!editingId} />
                </View>
              </View>
            </Field>
            <Field label="Colour">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {colors.map((c, i) => (
                  <Pressable
                    key={c}
                    accessibilityRole="button"
                    accessibilityLabel={`Colour ${i + 1}`}
                    accessibilityState={{ selected: c === color }}
                    onPress={() => setColor(c)}
                    style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c, alignItems: 'center', justifyContent: 'center' }}>
                    {c === color && <Ionicons name="checkmark" size={22} color="#FFFFFF" />}
                  </Pressable>
                ))}
              </View>
            </Field>
            <Field label="Icon">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {icons.map((name) => {
                  const active = name === icon;
                  return (
                    <Pressable
                      key={name}
                      accessibilityRole="button"
                      accessibilityLabel={name.replace(/-/g, ' ')}
                      accessibilityState={{ selected: active }}
                      onPress={() => setIcon(name)}
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: radius.control,
                        borderWidth: active ? 2 : 1,
                        borderColor: active ? color : t.border,
                        backgroundColor: active ? color + '22' : t.card,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                      <Ionicons name={name} size={20} color={active ? color : t.muted} />
                    </Pressable>
                  );
                })}
              </View>
            </Field>
          </>
        )}
      </FormScreen>
    </>
  );
}
