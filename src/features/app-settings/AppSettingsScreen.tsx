import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Linking, StyleSheet, Text } from 'react-native';

import { Group, Row, Screen, Section } from '../../shared/components';
import { type } from '../../shared/theme';

export const PRIVACY_POLICY_URL = 'https://counter.app/privacy';

export function AppSettingsScreen() {
  return (
    <Screen>
      <Section title="Your data">
        <Group>
          <Row
            label="Data & backup"
            detail="Back up, restore or delete your Counters"
            chevron
            onPress={() => router.push('/settings/data')}
            testID="data-link"
          />
          <Row label="Privacy" chevron onPress={() => router.push('/settings/privacy')} />
        </Group>
      </Section>
      <Section
        title="Notifications"
        footer="Reminders are set per Counter, in each Counter’s settings."
      >
        <Group>
          <Row label="iOS notification settings" chevron onPress={() => Linking.openSettings()} />
        </Group>
      </Section>
      <Section title="About">
        <Group>
          <Row
            label="Show the introduction again"
            chevron
            onPress={() => router.push('/onboarding')}
          />
          <Row
            label="Version"
            value={`${Constants.expoConfig?.version ?? ''} (${Constants.expoConfig?.ios?.buildNumber ?? ''})`}
          />
        </Group>
      </Section>
      <Text style={styles.foot}>Counter — make progress feel like progress.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  foot: { ...type.caption, fontWeight: '500', textAlign: 'center' },
});
