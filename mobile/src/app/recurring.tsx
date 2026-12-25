import { router } from 'expo-router';

import { Empty, ErrorBanner, IconTile, Row, RowGroup, Screen, Text } from '@/components/ui';
import { PERIODS } from '@/lib/constants';
import { db } from '@/lib/db';
import { dayLabel, formatMoney } from '@/lib/format';
import { useLookups } from '@/lib/lookups';
import { signedCents } from '@/lib/money';
import { useTheme } from '@/lib/theme';
import { useQuery } from '@/lib/useQuery';

export default function RecurringList() {
  const t = useTheme();
  const { data, error, refetch } = useQuery(() => db.recurring());
  const { accountById, categoryById } = useLookups();

  return (
    <Screen>
      {error && <ErrorBanner message={error} onRetry={refetch} />}
      {data?.length === 0 && (
        <Empty icon="repeat" title="Nothing repeats yet" hint="For rent, a salary or a subscription, add the transaction once and choose how often under Repeat. The app adds the next ones by itself." />
      )}
      {!!data?.length && (
        <>
          <Text variant="caption">Each one is added when its date arrives, the next time you open the app. Tap one to change it or stop it.</Text>
          <RowGroup>
            {data.map((r) => {
              const category = r.category_id ? categoryById.get(r.category_id) : undefined;
              const transfer = r.kind === 'transfer';
              const name = r.description || (transfer ? `Transfer to ${accountById.get(r.to_account_id ?? 0)?.name}` : (category?.name ?? 'Transaction'));
              return (
                <Row
                  key={r.id}
                  chevron
                  wrap
                  title={name}
                  subtitle={`${PERIODS.find((p) => p.value === r.every)?.label}, next ${dayLabel(r.next_date)}`}
                  leading={<IconTile icon={transfer ? 'swap-horizontal' : (category?.icon ?? 'repeat')} color={transfer ? t.accent : (category?.color ?? t.muted)} />}
                  trailing={
                    <Text variant="amount" color={r.kind === 'income' ? t.income : t.text}>
                      {transfer ? formatMoney(r.amount_cents) : formatMoney(signedCents(r), 'EUR', { signed: true })}
                    </Text>
                  }
                  onPress={() => router.push({ pathname: '/transaction-form', params: { rule: r.id } })}
                />
              );
            })}
          </RowGroup>
        </>
      )}
    </Screen>
  );
}
