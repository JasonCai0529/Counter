import { isBlankMemo, MEMO_MAX, type Memo } from '../../domain/memos/memo';
import { newId } from '../../domain/progress/ids';
import { AppError } from '../../shared/errors/AppError';
import type { SqlExecutor } from '../database/types';
import { type AppDatabase, writeTransaction } from '../database/writeQueue';

type MemoRow = { id: string; body: string; created_at: number; updated_at: number };

const MEMO_COLUMNS = 'id, body, created_at, updated_at';

function toMemo(r: MemoRow): Memo {
  return { id: r.id, body: r.body, createdAt: r.created_at, updatedAt: r.updated_at };
}

export async function loadMemo(db: SqlExecutor, id: string): Promise<Memo | null> {
  const row = await db.get<MemoRow>(`SELECT ${MEMO_COLUMNS} FROM memos WHERE id = ?`, [id]);
  return row ? toMemo(row) : null;
}

/** Newest edit first, like Notes. */
export async function listMemos(db: SqlExecutor): Promise<Memo[]> {
  const rows = await db.all<MemoRow>(
    `SELECT ${MEMO_COLUMNS} FROM memos ORDER BY updated_at DESC, created_at DESC`,
  );
  return rows.map(toMemo);
}

export type SaveMemoInput = { id: string | null; body: string };

/**
 * Autosave (D-042): creates the memo on its first words, rewrites it after,
 * and deletes it once everything in it is erased. Unchanged text keeps its
 * place in the list. Resolves to the memo, or null when nothing is kept.
 */
export function saveMemo(db: AppDatabase, input: SaveMemoInput, now = Date.now()) {
  if (input.body.length > MEMO_MAX) {
    return Promise.reject(
      new AppError('validation', { userMessage: 'This memo is too long to save.' }),
    );
  }
  return writeTransaction(db, async (tx): Promise<Memo | null> => {
    const current = input.id ? await loadMemo(tx, input.id) : null;
    if (isBlankMemo(input.body)) {
      if (current) await tx.run('DELETE FROM memos WHERE id = ?', [current.id]);
      return null;
    }
    if (!current) {
      const id = input.id ?? newId();
      await tx.run('INSERT INTO memos (id, body, created_at, updated_at) VALUES (?, ?, ?, ?)', [
        id,
        input.body,
        now,
        now,
      ]);
      return { id, body: input.body, createdAt: now, updatedAt: now };
    }
    if (current.body === input.body) return current;
    await tx.run('UPDATE memos SET body = ?, updated_at = ? WHERE id = ?', [
      input.body,
      now,
      current.id,
    ]);
    return { ...current, body: input.body, updatedAt: now };
  });
}

export function deleteMemo(db: AppDatabase, id: string): Promise<{ deleted: boolean }> {
  return writeTransaction(db, async (tx) => {
    const r = await tx.run('DELETE FROM memos WHERE id = ?', [id]);
    return { deleted: r.changes > 0 };
  });
}
