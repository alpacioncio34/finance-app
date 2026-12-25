import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Card, ChipPicker, Field, MonthSwitcher, Text } from '@/components/ui';
import { dayLabel, shiftDay, todayISO } from '@/lib/format';
import { font, radius, space, useTheme } from '@/lib/theme';

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

/** Pick a date: shortcuts for the common ones, and a calendar that opens in place. Works the same on phones and the web. */
export function DateField({ label, value, onChange, hint, shortcuts = 'past' }: { label: string; value: string; onChange: (iso: string) => void; hint?: string; shortcuts?: 'past' | 'none' }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const today = todayISO();

  return (
    <Field label={label} hint={hint}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${dayLabel(value)}. ${open ? 'Close' : 'Open'} calendar`}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(!open)}
          style={{
            flexGrow: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.sm,
            minHeight: 48,
            paddingHorizontal: space.md,
            borderRadius: radius.control,
            borderWidth: open ? 2 : 1,
            borderColor: open ? t.accent : t.border,
            backgroundColor: t.card,
          }}>
          <Ionicons name="calendar-outline" size={18} color={t.accent} />
          <Text style={{ flex: 1, fontSize: 16 }}>{dayLabel(value)}</Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={t.muted} />
        </Pressable>
        {shortcuts === 'past' && (
          <ChipPicker
            value={value}
            onChange={onChange}
            options={[
              { value: today, label: 'Today' },
              { value: shiftDay(today, -1), label: 'Yesterday' },
            ]}
          />
        )}
      </View>
      {open && (
        <Calendar
          value={value}
          onPick={(iso) => {
            onChange(iso);
            setOpen(false);
          }}
        />
      )}
    </Field>
  );
}

function Calendar({ value, onPick }: { value: string; onPick: (iso: string) => void }) {
  const t = useTheme();
  const [month, setMonth] = useState(value.slice(0, 7));
  const today = todayISO();
  const first = `${month}-01`;
  const [y, m] = month.split('-').map(Number);
  const blanks = (new Date(y, m - 1, 1).getDay() + 6) % 7; // weeks start on Monday
  const days = new Date(y, m, 0).getDate();
  // Always six weeks, so the calendar keeps its height when the month changes
  const cells = Array.from({ length: 42 }, (_, i) => (i < blanks || i >= blanks + days ? null : shiftDay(first, i - blanks)));

  return (
    <Card style={{ gap: space.sm, marginTop: space.xs }}>
      <MonthSwitcher month={month} onChange={setMonth} />
      <View style={{ flexDirection: 'row' }}>
        {WEEKDAYS.map((d) => (
          <Text key={d} variant="caption" style={{ flex: 1, textAlign: 'center' }}>{d}</Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((iso, i) => {
          const selected = iso === value;
          return (
            <View key={i} style={{ width: `${100 / 7}%`, height: 42, alignItems: 'center', justifyContent: 'center' }}>
              {iso && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={dayLabel(iso)}
                  accessibilityState={{ selected }}
                  onPress={() => onPick(iso)}
                  style={({ pressed }) => ({
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: selected ? t.accent : pressed ? t.track : 'transparent',
                    borderWidth: iso === today && !selected ? 1 : 0,
                    borderColor: t.accent,
                  })}>
                  <Text color={selected ? t.onAccent : t.text} style={{ fontFamily: selected ? font.semi : font.body }}>{Number(iso.slice(8))}</Text>
                </Pressable>
              )}
            </View>
          );
        })}
      </View>
    </Card>
  );
}
