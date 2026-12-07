import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import type { AppDatabase } from '../data/database/writeQueue';
import { deleteMemo, saveMemo, type SaveMemoInput } from '../data/repositories/memoRepository';
import { useDb } from './DatabaseProvider';
import { queryKeys } from './queryKeys';

/** Memo writes; the list (and the Dashboard's card) re-read after each. */
export function makeMemoServices(db: AppDatabase, qc: QueryClient) {
  const settle = async <T>(p: Promise<T>) => {
    const v = await p;
    await qc.invalidateQueries({ queryKey: queryKeys.memos });
    return v;
  };
  return {
    save: (input: SaveMemoInput) => settle(saveMemo(db, input)),
    remove: (id: string) => settle(deleteMemo(db, id)),
  };
}

export type MemoServices = ReturnType<typeof makeMemoServices>;

export function useMemoServices(): MemoServices {
  const db = useDb();
  const qc = useQueryClient();
  return useMemo(() => makeMemoServices(db, qc), [db, qc]);
}
