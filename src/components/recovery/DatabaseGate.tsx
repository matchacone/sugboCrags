import React, { useCallback, useEffect, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { queued } from '../../lib/db-queue';
import { migrateDbIfNeeded } from '../../lib/tick-db';
import { RecoveryScreen } from './RecoveryScreen';

/**
 * Upgrades the database before anything reads it. If that fails, the recovery screen takes the
 * app's place; it needs the database only, not the app state.
 */
export function DatabaseGate({ children }: { children: React.ReactNode }) {
  const db = useSQLiteContext();
  const [status, setStatus] = useState<'upgrading' | 'ready' | 'failed'>('upgrading');

  const upgrade = useCallback(
    () =>
      queued(() => migrateDbIfNeeded(db)).then(
        () => setStatus('ready'),
        () => setStatus('failed'),
      ),
    [db],
  );

  useEffect(() => {
    void upgrade();
  }, [upgrade]);

  if (status === 'ready') return <>{children}</>;
  if (status === 'failed') return <RecoveryScreen onRetry={upgrade} />;
  return null;
}
