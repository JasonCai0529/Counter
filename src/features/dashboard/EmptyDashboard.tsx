import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { TaskDayReadModel } from '../../data/queries/readModels';
import { type Memo, memoTitle } from '../../domain/memos/memo';
import { Icon, type IconName, PrimaryButton } from '../../shared/components';
import { color, FONT, radius, SCREEN_PADDING, space, type } from '../../shared/theme';
import { COUNTER_IDEAS, type CounterIdea } from '../create-counter/ideas';
import { daySummaryLine } from '../tasks/TaskVisuals';

/**
 * The Dashboard before the first Counter: one clear invitation, a few ideas
 * that open the wizard already filled in, and quiet ways to today's plan,
 * memos, Past Counters and Settings.
 */
export function EmptyDashboard({
  tasks,
  memos,
  pastCount,
}: {
  tasks: TaskDayReadModel | undefined;
  memos: Memo[] | undefined;
  pastCount: number;
}) {
  const taskCount = tasks?.tasks.length ?? 0;
  const memoCount = memos?.length ?? 0;
  const latestMemo = memos?.[0];

  return (
    <View style={styles.root}>
      <View style={styles.hero}>
        <Text style={styles.headline} accessibilityRole="header">
          Make every effort count.
        </Text>
        <Text style={styles.lede}>A little progress every day adds up to something great.</Text>
        <PrimaryButton
          label="Create your first Counter"
          onPress={() => router.push('/counter/new')}
          style={styles.cta}
          testID="create-first"
        />
      </View>

      <View style={styles.ideas}>
        <Text style={styles.ideasLabel}>Start with an idea</Text>
        <View style={styles.grid}>
          {pairs(COUNTER_IDEAS).map((pair, i) => (
            <View key={i} style={styles.gridRow}>
              {pair.map((idea) => (
                <IdeaCard key={idea.key} idea={idea} />
              ))}
            </View>
          ))}
        </View>
      </View>

      <View style={styles.rule} />

      <View style={styles.links}>
        <LinkRow
          icon="calendarCheck"
          title="Plan your day"
          detail={
            tasks && taskCount > 0
              ? `Today: ${daySummaryLine(tasks.summary)}`
              : 'Set targets. Make things happen.'
          }
          onPress={() => router.push('/tasks')}
          testID="today-tasks-card"
          accessibilityLabel={
            tasks && taskCount > 0
              ? `Today’s tasks, ${daySummaryLine(tasks.summary)}`
              : 'Plan your day'
          }
        />
        <LinkRow
          icon="memo"
          title="Memos"
          detail={latestMemo ? memoTitle(latestMemo.body) : 'Capture thoughts along the way.'}
          onPress={() => router.push('/memos')}
          testID="memos-card"
          accessibilityLabel={
            latestMemo
              ? `Memos, ${memoCount} ${memoCount === 1 ? 'memo' : 'memos'}. ${memoTitle(latestMemo.body)}`
              : 'Memos'
          }
        />
      </View>

      <View style={styles.rule} />

      <View style={styles.footer}>
        <FooterLink
          icon="archive"
          label={pastCount > 0 ? `Past Counters (${pastCount})` : 'Past Counters'}
          onPress={() => router.push('/past')}
          testID="past-link"
        />
        <FooterLink
          icon="gear"
          label="Settings"
          onPress={() => router.push('/settings')}
          testID="settings-link"
        />
      </View>
    </View>
  );
}

function IdeaCard({ idea }: { idea: CounterIdea }) {
  return (
    <Pressable
      testID={`idea-${idea.key}`}
      onPress={() => router.push({ pathname: '/counter/new', params: { idea: idea.key } })}
      accessibilityRole="button"
      accessibilityLabel={`${idea.title}, ${idea.detail}`}
      accessibilityHint="Creates a Counter from this idea"
      style={({ pressed }) => [styles.idea, pressed && styles.ideaPressed]}
    >
      <Icon name={idea.icon} size={22} strokeWidth={1.9} />
      <View style={styles.ideaText}>
        <Text style={styles.ideaTitle} numberOfLines={1}>
          {idea.title}
        </Text>
        <Text style={styles.ideaDetail} numberOfLines={1}>
          {idea.detail}
        </Text>
      </View>
    </Pressable>
  );
}

function LinkRow({
  icon,
  title,
  detail,
  onPress,
  testID,
  accessibilityLabel,
}: {
  icon: IconName;
  title: string;
  detail: string;
  onPress: () => void;
  testID: string;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.link, pressed && styles.linkPressed]}
    >
      <View style={styles.badge}>
        <Icon name={icon} size={22} strokeWidth={1.9} />
      </View>
      <View style={styles.linkText}>
        <Text style={styles.linkTitle}>{title}</Text>
        <Text style={styles.linkDetail} numberOfLines={1}>
          {detail}
        </Text>
      </View>
      <Icon name="chevronRight" size={18} tint={color.textMuted} />
    </Pressable>
  );
}

function FooterLink({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [styles.footerLink, pressed && { opacity: 0.6 }]}
    >
      <Icon name={icon} size={17} tint={color.textSecondary} strokeWidth={1.9} />
      <Text style={styles.footerLabel}>{label}</Text>
    </Pressable>
  );
}

function pairs<T>(list: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += 2) out.push(list.slice(i, i + 2));
  return out;
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: SCREEN_PADDING, gap: space.xl, marginTop: space.md },
  hero: { gap: space.xs },
  headline: {
    fontFamily: FONT.display,
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 34,
    letterSpacing: -0.2,
    color: color.textPrimary,
  },
  lede: { fontSize: 16, fontWeight: '400', lineHeight: 23, color: color.textSecondary },
  cta: { alignSelf: 'stretch', marginTop: space.md },
  ideas: { gap: space.sm, marginTop: -space.xxs },
  ideasLabel: { ...type.secondary },
  grid: { gap: space.xs },
  gridRow: { flexDirection: 'row', gap: space.xs },
  idea: {
    flex: 1,
    minHeight: 112,
    padding: space.md,
    borderRadius: radius.control + 2,
    backgroundColor: color.white,
    justifyContent: 'space-between',
  },
  ideaPressed: { backgroundColor: color.card },
  ideaText: { gap: 3, marginTop: space.sm },
  ideaTitle: {
    fontFamily: FONT.display,
    fontSize: 18,
    fontWeight: '600',
    color: color.textPrimary,
  },
  ideaDetail: { fontSize: 13, fontWeight: '500', color: color.textSecondary },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: color.border },
  links: { gap: space.xxs, marginVertical: -space.xs },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 64,
    paddingVertical: space.xs,
    borderRadius: radius.control,
  },
  linkPressed: { backgroundColor: color.pressed },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#E3ECE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkText: { flex: 1, gap: 2 },
  linkTitle: { ...type.counterTitle, fontSize: 18 },
  linkDetail: { fontSize: 14, fontWeight: '500', color: color.textSecondary },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: -space.xs,
  },
  footerLink: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  footerLabel: { fontSize: 16, fontWeight: '500', color: color.textSecondary },
});
