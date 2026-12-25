import { router } from 'expo-router';

import { Button, IconTile, Row, RowGroup, Screen, Section } from '@/components/ui';
import { useLookups } from '@/lib/lookups';
import type { CategoryKind } from '@/lib/types';

const GROUPS: { kind: CategoryKind; title: string }[] = [
  { kind: 'expense', title: 'Spending' },
  { kind: 'income', title: 'Income' },
];

export default function Categories() {
  const { categories } = useLookups();
  return (
    <Screen>
      {GROUPS.map(({ kind, title }) => (
        <Section
          key={kind}
          title={title}
          action={<Button title="Add" variant="secondary" size="small" icon="add" onPress={() => router.push({ pathname: '/category-form', params: { kind } })} />}>
          <RowGroup>
            {categories
              .filter((c) => c.kind === kind)
              .map((c) => (
                <Row
                  key={c.id}
                  chevron
                  title={c.name}
                  leading={<IconTile icon={c.icon} color={c.color} size={38} />}
                  onPress={() => router.push({ pathname: '/category-form', params: { id: c.id } })}
                />
              ))}
          </RowGroup>
        </Section>
      ))}
    </Screen>
  );
}
