import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Linking } from 'react-native';
import { Text } from '../../shared/components/Text';

import { Group, Row, Screen, Section } from '../../shared/components';
import { createStyles, useTheme } from '../../shared/theme';

/**
 * Public privacy-policy URL, set in app.json → expo.extra.privacyPolicyUrl
 * once the policy is published. Until then the policy is shown in full in-app
 * and no external link is offered (docs/08).
 */
export const PRIVACY_POLICY_URL: string | null =
  (Constants.expoConfig?.extra as { privacyPolicyUrl?: string } | undefined)?.privacyPolicyUrl ??
  null;

export function AppSettingsScreen() {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <Screen>
      <Section title="Appearance">
        <Group>
          <Row
            label="Theme"
            value={theme.name}
            chevron
            onPress={() => router.push('/settings/theme')}
            testID="theme-link"
          />
        </Group>
      </Section>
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

const useStyles = createStyles(({ type }) => ({
  foot: { ...type.caption, fontWeight: '500', textAlign: 'center' },
}));
