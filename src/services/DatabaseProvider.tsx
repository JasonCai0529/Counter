import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';

import { type ExpoAppDatabase, getAppDatabase } from '../data/database/appDatabase';
import { logger } from '../platform/logging/logger';
import { migrateLegacyGlobalReward } from '../platform/media/rewardFiles';
import { toAppError, type AppError } from '../shared/errors/AppError';

const Ctx = createContext<ExpoAppDatabase | null>(null);

type State =
  | { status: 'loading' }
  | { status: 'ready'; db: ExpoAppDatabase }
  | { status: 'error'; error: AppError };

/**
 * Opens and migrates the database before any screen renders. A failure shows
 * a real error state with retry — never a fake empty Dashboard (docs/07).
 */
export function DatabaseProvider({
  children,
  renderLoading,
  renderError,
}: {
  children: ReactNode;
  renderLoading: () => ReactNode;
  renderError: (error: AppError, retry: () => void) => ReactNode;
}) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const load = useCallback(() => {
    getAppDatabase()
      .then((db) => {
        setState({ status: 'ready', db });
        // Media copying happens after the schema has committed; it can never
        // affect progress, so it runs in the background.
        migrateLegacyGlobalReward(db).catch((e) =>
          logger.warn('migration.legacy_reward_failed', undefined, e),
        );
      })
      .catch((e) => setState({ status: 'error', error: toAppError(e, 'db_init_failed') }));
  }, []);
  useEffect(load, [load]);
  const retry = useCallback(() => {
    setState({ status: 'loading' });
    load();
  }, [load]);

  if (state.status === 'loading') return <>{renderLoading()}</>;
  if (state.status === 'error') return <>{renderError(state.error, retry)}</>;
  return <Ctx.Provider value={state.db}>{children}</Ctx.Provider>;
}

export function useDb(): ExpoAppDatabase {
  const db = useContext(Ctx);
  if (!db) throw new Error('useDb outside DatabaseProvider');
  return db;
}
