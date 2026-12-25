import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Empty, ErrorBanner, IconTile, Panel, Row, RowGroup, Screen, Section, Text } from '@/components/ui';
import { db } from '@/lib/db';
import { ACCOUNT_TYPES } from '@/lib/constants';
import { formatMoney } from '@/lib/format';
import { netWorth } from '@/lib/money';
import { space, useTheme } from '@/lib/theme';
import type { AccountView } from '@/lib/types';
import { useQuery } from '@/lib/useQuery';

export default function Accounts() {
  const t = useTheme();
  const { data: accounts, error, refetch } = useQuery(() => db.accounts());

  const accountRow = (a: AccountView) => {
    const type = ACCOUNT_TYPES.find((x) => x.value === a.type);
    return (
      <Row
        key={a.id}
        chevron
        onPress={() => router.push({ pathname: '/account-form', params: { id: a.id } })}
        leading={<IconTile icon={type?.icon ?? 'wallet'} color={t.accent} background={t.accentSoft} />}
        title={a.name}
        accessibilityLabel={`${a.name}, ${formatMoney(a.balance_cents, a.currency)}`}
        subtitle={type?.label}
        trailing={<Text variant="amount" color={a.balance_cents < 0 ? t.expense : t.text}>{formatMoney(a.balance_cents, a.currency)}</Text>}
      />
    );
  };

  return (
    <Screen
      title="Accounts"
      action={!!accounts?.length && <Button title="Add account" variant="secondary" size="small" icon="add" onPress={() => router.push('/account-form')} />}>
      {error && <ErrorBanner message={error} onRetry={refetch} />}

      {accounts && accounts.length === 0 ? (
        <Empty icon="wallet-outline" title="No accounts yet" hint="An account is anywhere you keep money: a current account, savings, your wallet or a credit card.">
          <Button title="Add an account" icon="add" onPress={() => router.push('/account-form')} />
        </Empty>
      ) : (
        <>
          <Panel>
            <View>
              <Text variant="label" color={t.onPanelMuted}>Net worth</Text>
              <Text variant="display" numberOfLines={1} adjustsFontSizeToFit color={t.onPanel}>{accounts ? formatMoney(netWorth(accounts)) : ' '}</Text>
            </View>
            <Text variant="caption" color={t.onPanelMuted}>
              {accounts ? `${accounts.length} account${accounts.length === 1 ? '' : 's'} on this device` : ' '}
            </Text>
          </Panel>

          {accounts && accounts.length > 0 && (
            <Section title="Your accounts">
              <View style={{ gap: space.md }}>
                <RowGroup>{accounts.map(accountRow)}</RowGroup>
                {accounts.length > 1 && (
                  <Button
                    title="Move money between accounts"
                    variant="secondary"
                    icon="swap-horizontal"
                    onPress={() => router.push({ pathname: '/transaction-form', params: { kind: 'transfer' } })}
                  />
                )}
              </View>
            </Section>
          )}
        </>
      )}
    </Screen>
  );
}
