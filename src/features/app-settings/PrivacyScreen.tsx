import { Linking, StyleSheet, Text } from 'react-native';

import { Card, Group, Row, Screen, Section } from '../../shared/components';
import { space, type } from '../../shared/theme';
import { PRIVACY_POLICY_URL } from './AppSettingsScreen';

const POINTS = [
  'Your Counters, entries, notes and reward clips are stored only on this iPhone.',
  'There is no account, and nothing is uploaded to our servers.',
  'No ads, no tracking, no analytics.',
  'Reminders are local notifications scheduled on your iPhone.',
  'Backups are files you create and choose where to keep.',
  'Deleted data can’t be recovered by us — it never left your phone.',
];

export function PrivacyScreen() {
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
      <Group>
        <Row
          label="Read the privacy policy"
          chevron
          onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}
          accessibilityHint="Opens in Safari"
        />
      </Group>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  body: { ...type.body, lineHeight: 24 },
});
