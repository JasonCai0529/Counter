import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from '../../shared/components/Text';

import { haptics } from '../../platform/haptics/haptics';
import {
  createAndShareBackup,
  deleteSafetyCopies,
  pickBackupForRestore,
  restoreFromBackup,
} from '../../platform/backup/backupService';
import { syncLiveTimersSoon } from '../../platform/liveActivity/liveTimers';
import { reconcileReminders } from '../../platform/notifications/notifications';
import { useDb } from '../../services/DatabaseProvider';
import { invalidateEverything, useCounterServices } from '../../services/useCounterServices';
import {
  Card,
  confirm,
  Group,
  notify,
  PrimaryButton,
  Row,
  Screen,
  Section,
} from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { plural } from '../../shared/formatting/numbers';
import { createStyles, space, useTheme } from '../../shared/theme';

/** Settings → Data & backup (docs/08): explicit backup, replacement restore, Delete All. */
export function DataBackupScreen() {
  const styles = useStyles();
  const { type } = useTheme();
  const db = useDb();
  const qc = useQueryClient();
  const services = useCounterServices();
  const [busy, setBusy] = useState<'backup' | 'restore' | 'delete' | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const backup = async () => {
    setBusy('backup');
    setStatus('Preparing your backup…');
    try {
      const res = await createAndShareBackup(db);
      setStatus(
        `Backup made with ${plural(res.counts.counters, 'Counter')} and ${plural(res.counts.entries, 'entry', 'entries')}. Keep it somewhere you trust.`,
      );
    } catch (e) {
      setStatus(null);
      notify('Backup not created', userMessageOf(e, 'backup_failed'));
    } finally {
      setBusy(null);
    }
  };

  const restore = async () => {
    setBusy('restore');
    setStatus(null);
    try {
      const picked = await pickBackupForRestore();
      if (picked.status === 'cancelled') return;
      const { counts, manifest } = picked.preview;
      haptics.destructiveConfirmation();
      const ok = await confirm({
        title: 'Replace everything with this backup?',
        message: `This backup from ${new Date(manifest.createdAt).toLocaleDateString()} has ${plural(counts.counters, 'Counter')} and ${plural(counts.entries, 'entry', 'entries')}. All Counters currently on this iPhone will be replaced — nothing is merged.`,
        confirmLabel: 'Replace and restore',
        destructive: true,
      });
      if (!ok) return;
      setStatus('Restoring…');
      const result = await restoreFromBackup(db, picked.preview);
      qc.clear();
      await invalidateEverything(qc);
      await reconcileReminders(db.read, 'restore').catch(() => undefined);
      syncLiveTimersSoon(db.read, 'restore');
      setStatus(
        `Restored ${plural(result.counters, 'Counter')} and ${plural(result.entries, 'entry', 'entries')}.`,
      );
      router.dismissTo('/');
    } catch (e) {
      setStatus(null);
      notify('Nothing was restored', userMessageOf(e, 'restore_failed'));
    } finally {
      setBusy(null);
    }
  };

  const deleteAll = async () => {
    haptics.destructiveConfirmation();
    const first = await confirm({
      title: 'Delete all Counter data?',
      message:
        'Every Counter, entry, note, reward and reminder on this iPhone will be permanently deleted. Consider making a backup first.',
      confirmLabel: 'Continue',
      destructive: true,
    });
    if (!first) return;
    const second = await confirm({
      title: 'This can’t be undone',
      message: 'Counter has no copy of your data anywhere else. Delete everything now?',
      confirmLabel: 'Delete everything',
      destructive: true,
    });
    if (!second) return;
    setBusy('delete');
    try {
      await services.deleteAllData();
      deleteSafetyCopies();
      router.dismissTo('/');
    } catch (e) {
      notify('Nothing was deleted', userMessageOf(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={type.bodyStrong}>Your data lives only on this iPhone.</Text>
        <Text style={type.secondary}>
          A backup is a single file with every Counter, entry, note and reward clip. Save it to
          Files, iCloud Drive, or anywhere you choose. It isn’t encrypted, so keep it somewhere you
          trust.
        </Text>
      </Card>
      <PrimaryButton
        label="Create backup"
        onPress={backup}
        busy={busy === 'backup'}
        disabled={busy != null}
        testID="create-backup"
      />
      {status ? (
        <Text style={styles.status} accessibilityLiveRegion="polite">
          {status}
        </Text>
      ) : null}
      <Section
        title="Restore"
        footer="Restoring replaces all current Counters with the backup’s. A safety copy of your current data is kept on this iPhone during the swap, so a failed restore changes nothing."
      >
        <Group>
          <Row
            label="Restore from backup"
            tone="accent"
            chevron
            onPress={restore}
            disabled={busy != null}
            testID="restore-backup"
          />
        </Group>
      </Section>
      <Section title="Delete">
        <Group>
          <Row
            label="Delete all Counter data"
            tone="destructive"
            onPress={deleteAll}
            disabled={busy != null}
            testID="delete-all"
          />
        </Group>
      </Section>
    </Screen>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  card: { gap: space.xs },
  status: { ...type.secondary, color: color.textPrimary },
}));
