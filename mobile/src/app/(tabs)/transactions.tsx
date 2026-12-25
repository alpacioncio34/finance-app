import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useDeferredValue, useState } from 'react';
import { View } from 'react-native';

import { TransactionRow } from '@/components/TransactionRow';
import { Button, ChipPicker, Empty, ErrorBanner, Fab, IconButton, Input, MonthSwitcher, RowGroup, Screen, Segmented, Text } from '@/components/ui';
import { db } from '@/lib/db';
import { currentMonth, dayLabel, formatMoney } from '@/lib/format';
import { useLookups } from '@/lib/lookups';
import { netCents } from '@/lib/money';
import { space, useTheme, useWide } from '@/lib/theme';
import type { Transaction, TxKind } from '@/lib/types';
import { useQuery } from '@/lib/useQuery';

type Filter = 'all' | TxKind;
const ALL_ACCOUNTS = 0;
/** A search covers every month, so show only the newest matches: a list of thousands would be slow. */
const MAX_RESULTS = 200;

export default function Transactions() {
  const t = useTheme();
  const wide = useWide();
  const [month, setMonth] = useState(currentMonth());
  const [filter, setFilter] = useState<Filter>('all');
  const [accountId, setAccountId] = useState(ALL_ACCOUNTS);
  const [searchText, setSearchText] = useState('');
  const search = useDeferredValue(searchText.trim());
  const { data, error, refetch } = useQuery(
    () =>
      db.transactions({
        month: search ? undefined : month,
        search,
        kind: filter === 'all' ? undefined : filter,
        account_id: accountId || undefined,
      }),
    [month, filter, accountId, search],
  );
  const { accounts, accountById, categoryById } = useLookups();
  const viewedFrom = accountId || undefined;

  // Group by day
  const groups = new Map<string, Transaction[]>();
  for (const tx of (data ?? []).slice(0, MAX_RESULTS)) {
    const day = groups.get(tx.date);
    if (day) day.push(tx);
    else groups.set(tx.date, [tx]);
  }

  return (
    <>
      <Screen title="Activity" action={wide && <Button title="Add transaction" size="small" icon="add" onPress={() => router.push('/transaction-form')} />}>
        <View style={{ gap: space.md }}>
          <Input
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Search all months"
            accessibilityLabel="Search all months"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            leading={<Ionicons name="search" size={18} color={t.muted} />}
            trailing={searchText ? <IconButton icon="close" label="Clear search" onPress={() => setSearchText('')} plain /> : undefined}
          />
          <Segmented<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'expense', label: 'Spent', color: t.expense },
              { value: 'income', label: 'Income', color: t.income },
              { value: 'transfer', label: 'Transfers' },
            ]}
          />
          {accounts.length > 1 && (
            <ChipPicker
              value={accountId}
              onChange={setAccountId}
              options={[{ value: ALL_ACCOUNTS, label: 'All accounts' }, ...accounts.map((a) => ({ value: a.id, label: a.name }))]}
            />
          )}
        </View>

        {search ? (
          <Text variant="label">
            {!data ? ' ' : data.length > MAX_RESULTS ? `${data.length} matches, showing the newest ${MAX_RESULTS}` : `${data.length} match${data.length === 1 ? '' : 'es'} in all months`}
          </Text>
        ) : (
          <MonthSwitcher month={month} onChange={setMonth} />
        )}

        {error && <ErrorBanner message={error} onRetry={refetch} />}
        {data?.length === 0 &&
          (search ? (
            <Empty icon="search" title="No matches" hint="Try part of the description, a category, an account or an amount such as 12,50." />
          ) : (
            <Empty icon="receipt-outline" title="Nothing here this month" hint="Add a transaction, or change the filters above." />
          ))}

        {[...groups.entries()].map(([day, txs]) => (
          <View key={day} style={{ gap: space.sm }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: space.xs }}>
              <Text variant="label">{dayLabel(day)}</Text>
              <Text variant="caption">{formatMoney(netCents(txs, viewedFrom), 'EUR', { signed: true })}</Text>
            </View>
            <RowGroup>
              {txs.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  tx={tx}
                  viewedFrom={viewedFrom}
                  account={accountById.get(tx.account_id)}
                  toAccount={tx.to_account_id ? accountById.get(tx.to_account_id) : undefined}
                  category={tx.category_id ? categoryById.get(tx.category_id) : undefined}
                  onPress={() => router.push({ pathname: '/transaction-form', params: { id: tx.id } })}
                />
              ))}
            </RowGroup>
          </View>
        ))}
      </Screen>
      <Fab label="Add transaction" onPress={() => router.push('/transaction-form')} />
    </>
  );
}
