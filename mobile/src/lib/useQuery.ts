import { useCallback, useEffect, useRef, useState } from 'react';

import { subscribe } from '@/lib/db';

/**
 * Reads from the database: on mount, whenever `deps` change, and after every change to the data,
 * whether it was made by a form, a repeating transaction or another browser tab.
 */
export function useQuery<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | undefined>();
  const [error, setError] = useState<string | null>(null);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });

  const refetch = useCallback(async () => {
    try {
      setData(await fnRef.current());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void refetch(), deps);
  useEffect(() => subscribe(() => void refetch()), [refetch]);

  return { data, error, loading: data === undefined && !error, refetch };
}
