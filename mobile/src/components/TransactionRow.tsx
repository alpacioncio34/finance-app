import { IconTile, Row, Text } from '@/components/ui';
import { formatMoney } from '@/lib/format';
import { signedCents } from '@/lib/money';
import { useTheme } from '@/lib/theme';
import type { Account, Category, Transaction } from '@/lib/types';

/** One transaction as a line of a RowGroup. */
export function TransactionRow({
  tx,
  category,
  account,
  toAccount,
  viewedFrom,
  onPress,
  showDate,
}: {
  tx: Transaction;
  category?: Category;
  account?: Account;
  /** Where a transfer goes. */
  toAccount?: Account;
  /** When the list shows a single account, its id: a transfer then counts as money in or out of it. */
  viewedFrom?: number;
  onPress?: () => void;
  /** Show the date in the subtitle (hidden where rows are already grouped by day). */
  showDate?: string;
}) {
  const t = useTheme();
  const transfer = tx.kind === 'transfer';
  const title = tx.description || (transfer ? 'Transfer' : (category?.name ?? 'Transaction'));
  const where = transfer ? `${account?.name} to ${toAccount?.name}` : account?.name;
  const signed = signedCents(tx, viewedFrom);
  const amount = signed === 0 ? formatMoney(tx.amount_cents, account?.currency) : formatMoney(signed, account?.currency, { signed: true });
  return (
    <Row
      onPress={onPress}
      accessibilityLabel={`${title}, ${amount}`}
      leading={
        transfer ? (
          <IconTile icon="swap-horizontal" color={t.accent} background={t.accentSoft} />
        ) : (
          <IconTile icon={category?.icon ?? 'help'} color={category?.color ?? t.muted} />
        )
      }
      title={title}
      subtitle={[showDate, transfer ? null : (category?.name ?? 'No category'), where].filter(Boolean).join(', ')}
      trailing={<Text variant="amount" color={signed > 0 ? t.income : transfer && signed === 0 ? t.muted : t.text}>{amount}</Text>}
    />
  );
}
