import { db } from '@/lib/db';
import type { Account, Category } from '@/lib/types';
import { useQuery } from '@/lib/useQuery';

/** Accounts + categories as id-indexed maps, for rendering rows and pickers. */
export function useLookups() {
  const { data, loading } = useQuery(() => Promise.all([db.accounts(), db.categories()]));
  const [accounts = [], categories = []] = data ?? [];
  return {
    loading,
    accounts,
    categories,
    accountById: new Map<number, Account>(accounts.map((a) => [a.id, a])),
    categoryById: new Map<number, Category>(categories.map((c) => [c.id, c])),
  };
}
