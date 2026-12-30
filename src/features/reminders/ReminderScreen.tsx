import DateTimePicker from '@react-native-community/datetimepicker';
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { CounterReadModel } from '../../data/queries/readModels';
import { DEFAULT_REMINDER_MINUTES, formatReminderTime } from '../../domain/reminder/types';
import {
  getPermissionState,
  type PermissionState,
} from '../../platform/notifications/notifications';
import { useCounterServices } from '../../services/useCounterServices';
import { Card, Group, Screen, Section, SecondaryButton, SwitchRow } from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { createStyles, space, useTheme } from '../../shared/theme';

function minutesToDate(m: number): Date {
  const d = new Date();
  d.setHours(Math.floor(m / 60), m % 60, 0, 0);
  return d;
}

/**
 * Counter Settings → Reminder (docs/03). Default Off; when enabled, 8:00 PM
 * local. Permission is requested only when the user turns this on.
 */
export function ReminderScreen({ detail }: { detail: CounterReadModel }) {
  const styles = useStyles();
  const { type } = useTheme();
  const { counter, reminder } = detail;
  const services = useCounterServices();
  const [enabled, setEnabled] = useState(reminder?.enabled ?? false);
  const [minutes, setMinutes] = useState(reminder?.timeMinutes ?? DEFAULT_REMINDER_MINUTES);
  const [permission, setPermission] = useState<PermissionState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inactive = counter.status !== 'active';

  useEffect(() => {
    getPermissionState()
      .then(setPermission)
      .catch(() => setPermission(null));
  }, []);

  const save = async (next: { enabled: boolean; timeMinutes: number }) => {
    setError(null);
    try {
      const res = await services.configureReminder(counter.id, next);
      setPermission(res.permission);
    } catch (e) {
      setError(userMessageOf(e, 'notification_schedule_failed'));
    }
  };

  return (
    <Screen>
      <Group>
        <SwitchRow
          label="Remind me"
          detail="Only on days when nothing has been recorded for this Counter."
          value={enabled}
          disabled={inactive}
          testID="reminder-switch"
          onValueChange={(v) => {
            setEnabled(v);
            void save({ enabled: v, timeMinutes: minutes });
          }}
        />
      </Group>

      {inactive ? (
        <Text style={styles.note}>Completed and archived Counters never send reminders.</Text>
      ) : null}

      {enabled ? (
        <Section
          title="Time"
          footer={`${formatReminderTime(minutes)}, in your local time. At most one reminder per Counter per day, and never more than five a day across all Counters.`}
        >
          <Card style={styles.pickerCard}>
            <DateTimePicker
              value={minutesToDate(minutes)}
              mode="time"
              display="spinner"
              minuteInterval={5}
              onValueChange={(_, d) => {
                const m = d.getHours() * 60 + d.getMinutes();
                setMinutes(m);
                void save({ enabled: true, timeMinutes: m });
              }}
            />
          </Card>
        </Section>
      ) : null}

      {enabled && permission === 'denied' ? (
        <Card style={styles.denied}>
          <Text style={type.bodyStrong}>Notifications are off for Counter</Text>
          <Text style={type.secondary}>
            Your reminder is saved, but iOS won’t show it until notifications are allowed.
            Everything else in Counter works as usual.
          </Text>
          <SecondaryButton label="Open iOS Settings" onPress={() => Linking.openSettings()} />
        </Card>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.preview}>
        <Text style={styles.previewLabel}>What it says</Text>
        <Card style={styles.previewCard}>
          <Text style={type.bodyStrong}>{counter.title}</Text>
          <Text style={type.secondary}>
            Nothing recorded yet today. If you get to it, it’ll count.
          </Text>
        </Card>
      </View>
    </Screen>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  note: { ...type.secondary },
  pickerCard: { paddingVertical: space.xs, alignItems: 'center' },
  denied: { gap: space.sm },
  error: { ...type.caption, color: color.destructive, fontSize: 14 },
  preview: { gap: space.xs },
  previewLabel: { ...type.caption },
  previewCard: { gap: 4, padding: space.md },
}));
