import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CategoryBreakdown, TrendChart } from '@/components/charts';
import { TransactionRow } from '@/components/TransactionRow';
import { Button, Card, Columns, Empty, ErrorBanner, Fab, IconButton, MonthSwitcher, Notice, Panel, PanelBar, RowGroup, Screen, Section, Text } from '@/components/ui';
import { db } from '@/lib/db';
import { currentMonth, formatMoney, monthLabel } from '@/lib/format';
import { needsInstall } from '@/lib/install';
import { useLookups } from '@/lib/lookups';
import { space, useTheme, useWide } from '@/lib/theme';
import { useQuery } from '@/lib/useQuery';

export default function Overview() {
  const t = useTheme();
  const wide = useWide();
  const [month, setMonth] = useState(currentMonth());
  const { data, error, refetch } = useQuery(() => db.dashboard(month), [month]);
  const { accounts, accountById, categoryById, loading: lookupsLoading } = useLookups();

  const income = data?.income_cents ?? 0;
  const spent = data?.expense_cents ?? 0;
  const net = data?.net_cents ?? 0;
  const noAccounts = !lookupsLoading && accounts.length === 0;

  return (
    <>
      <Screen
        title="Overview"
        wideWidth={1080}
        action={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            {wide && !noAccounts && <Button title="Add transaction" size="small" icon="add" onPress={() => router.push('/transaction-form')} />}
            <IconButton icon="settings-outline" label="Settings" onPress={() => router.push('/settings')} />
          </View>
        }>
        {error && <ErrorBanner message={error} onRetry={refetch} />}

        {needsInstall() && (
          <Notice tone="warn" icon="share-outline" title="Install it before adding your data">
            Tap Share, then Add to Home Screen, and open Finance from there. The installed app keeps its own data, and Safari can delete the data of websites you haven&apos;t opened for a week.
          </Notice>
        )}

        {noAccounts ? (
          <Empty icon="wallet-outline" title="Start with an account" hint="Add an account, such as your wallet or current account, then record your transactions. Everything is saved on this device only.">
            <Button title="Add an account" icon="add" onPress={() => router.push('/account-form')} />
            <Button title="Restore a backup" variant="secondary" icon="folder-open-outline" onPress={() => router.push('/settings')} />
          </Empty>
        ) : (
          <>
            <Panel>
              <View>
                <Text variant="label" color={t.onPanelMuted}>Total balance</Text>
                <Text variant="display" numberOfLines={1} adjustsFontSizeToFit color={t.onPanel}>
                  {data ? formatMoney(data.total_balance_cents) : ' '}
                </Text>
              </View>
              <View style={{ gap: space.sm }}>
                <PanelBar used={spent} total={income} label={`Spent ${formatMoney(spent)} of ${formatMoney(income)} income`} />
                <Text variant="caption" color={t.onPanelMuted}>
                  {!data
                    ? ' '
                    : income === 0 && spent === 0
                      ? `Nothing recorded in ${monthLabel(month)}`
                      : net >= 0
                        ? `${formatMoney(net)} of the income in ${monthLabel(month)} is left`
                        : `Spent ${formatMoney(-net)} more than came in during ${monthLabel(month)}`}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: space.xl }}>
                <Stat label="Came in" value={data ? formatMoney(income) : ' '} />
                <Stat label="Went out" value={data ? formatMoney(spent) : ' '} />
              </View>
            </Panel>

            <MonthSwitcher month={month} onChange={setMonth} />

            <Columns>
              <Section title="Where it went">
                <Card>{data && <CategoryBreakdown items={data.spending_by_category} total={data.expense_cents} />}</Card>
              </Section>

              <>
                <Section title="Six months">
                  <Card>{data && <TrendChart data={data.trend} />}</Card>
                </Section>

                <Section title="Latest" action={<Button title="See all" variant="ghost" size="small" onPress={() => router.push('/transactions')} />}>
                  {data?.recent.length === 0 ? (
                    <Text variant="caption">Nothing yet. Add your first transaction and it shows up here.</Text>
                  ) : (
                    <RowGroup>
                      {data?.recent.map((tx) => (
                        <TransactionRow
                          key={tx.id}
                          tx={tx}
                          showDate={tx.date.slice(5).split('-').reverse().join('/')}
                          account={accountById.get(tx.account_id)}
                          toAccount={tx.to_account_id ? accountById.get(tx.to_account_id) : undefined}
                          category={tx.category_id ? categoryById.get(tx.category_id) : undefined}
                          onPress={() => router.push({ pathname: '/transaction-form', params: { id: tx.id } })}
                        />
                      ))}
                    </RowGroup>
                  )}
                </Section>
              </>
            </Columns>
          </>
        )}
      </Screen>
      {!noAccounts && <Fab label="Add transaction" onPress={() => router.push('/transaction-form')} />}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <Text variant="caption" color={t.onPanelMuted}>{label}</Text>
      <Text variant="amount" color={t.onPanel} numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 18 }}>{value}</Text>
    </View>
  );
}
