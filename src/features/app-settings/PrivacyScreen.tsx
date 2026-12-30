import { Linking } from 'react-native';
import { Text } from '../../shared/components/Text';

import { Card, Group, Row, Screen, Section } from '../../shared/components';
import { createStyles, space, useTheme } from '../../shared/theme';
import { PRIVACY_POLICY_URL } from './AppSettingsScreen';

const POINTS = [
  'Your Counters, entries, notes and reward clips are stored only on this iPhone.',
  'There is no account, and nothing is uploaded to our servers.',
  'No ads, no tracking, no analytics.',
  'Reminders are local notifications scheduled on your iPhone.',
  'Backups are files you create and choose where to keep.',
  'Deleted data can’t be recovered by us — it never left your phone.',
];

const POLICY = [
  'What Counter stores. Your Counters (names, units, targets, periods), every progress entry with its date, time and optional note, reminder settings, and any reward clip you choose. All of it is stored in Counter’s private storage on this iPhone.',
  'What Counter sends. Nothing. Counter has no account, no server, no analytics, no advertising and no tracking. It does not upload your Counters, entries, notes or reward clips.',
  'Reminders. Reminders are local notifications scheduled by iOS on this iPhone. Counter asks for notification permission only when you turn a reminder on.',
  'Reward clips. When you choose a video or sound, Counter copies it into its private storage. Removing a reward deletes Counter’s copy, never the original.',
  'Backups. A backup is a file you create and choose where to save. It contains your Counter data and reward clips and is not encrypted, so keep it somewhere you trust. Restoring a backup replaces the data on this iPhone.',
  'Deleting. You can delete single entries, whole Counters, or all Counter data in Settings. Deleting the app deletes its data. Because nothing leaves your iPhone, deleted data cannot be recovered by us.',
];

export function PrivacyScreen() {
  const styles = useStyles();
  const { type } = useTheme();
  const policyUrl = PRIVACY_POLICY_URL;
  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={type.sectionTitle}>Your progress stays on this iPhone.</Text>
        <Text style={styles.body}>
          Counter doesn’t require an account and doesn’t upload your Counters, entries, notes, or
          reward clips to our servers. You can create a backup whenever you want.
        </Text>
      </Card>
      <Section title="In detail">
        <Group>
          {POINTS.map((p) => (
            <Row key={p} label={p} />
          ))}
        </Group>
      </Section>
      <Section title="Privacy policy">
        <Card style={styles.card}>
          {POLICY.map((p) => (
            <Text key={p.slice(0, 24)} style={styles.policy}>
              {p}
            </Text>
          ))}
        </Card>
      </Section>
      {policyUrl ? (
        <Group>
          <Row
            label="Read the privacy policy online"
            chevron
            onPress={() => Linking.openURL(policyUrl)}
            accessibilityHint="Opens in Safari"
          />
        </Group>
      ) : null}
    </Screen>
  );
}

const useStyles = createStyles(({ type }) => ({
  card: { gap: space.sm },
  body: { ...type.body, lineHeight: 24 },
  policy: { ...type.body, fontSize: 15, lineHeight: 22 },
}));
