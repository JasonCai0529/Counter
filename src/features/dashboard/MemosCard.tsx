import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import { memoTitle, type Memo } from '../../domain/memos/memo';
import { Icon } from '../../shared/components';
import { plural } from '../../shared/formatting/numbers';
import { formatMemoWhen } from '../../shared/formatting/time';
import { color, radius, space, type } from '../../shared/theme';

const SHOWN = 3;

/**
 * Memos on the Dashboard (D-042): the latest few by title, one tap to all of
 * them. With none, a quiet invitation in the same shape as Plan your day.
 */
export function MemosCard({
  memos,
  now,
  onPress,
}: {
  memos: Memo[];
  now: number;
  onPress: () => void;
}) {
  if (memos.length === 0) {
    return (
      <Pressable
        testID="memos-card"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Memos"
        accessibilityHint="Write down anything you want to keep"
        style={({ pressed }) => [styles.invite, pressed && styles.pressed]}
      >
        <View style={styles.badge}>
          <Icon name="memo" size={18} tint={color.accent} />
        </View>
        <View style={styles.inviteText}>
          <Text style={styles.title}>Memos</Text>
          <Text style={styles.meta}>Write down anything you want to keep</Text>
        </View>
        <Icon name="chevronRight" size={18} tint={color.textMuted} />
      </Pressable>
    );
  }

  const shown = memos.slice(0, SHOWN);
  return (
    <Pressable
      testID="memos-card"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Memos, ${plural(memos.length, 'memo')}. ${shown
        .map((m) => memoTitle(m.body))
        .join('. ')}`}
      accessibilityHint="Opens your memos"
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.head}>
        <View style={styles.headLeft}>
          <Icon name="memo" size={18} tint={color.accent} />
          <Text style={styles.title}>Memos</Text>
        </View>
        <View style={styles.headRight}>
          <Text style={styles.count}>{plural(memos.length, 'memo')}</Text>
          <Icon name="chevronRight" size={16} tint={color.textMuted} />
        </View>
      </View>
      <View style={styles.list}>
        {shown.map((m) => (
          <View key={m.id} style={styles.item}>
            <View style={styles.dot} />
            <Text style={styles.itemTitle} numberOfLines={1}>
              {memoTitle(m.body)}
            </Text>
            <Text style={styles.itemWhen}>{formatMemoWhen(m.updatedAt, now)}</Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.card,
    borderRadius: radius.card,
    padding: space.md,
    gap: space.sm,
  },
  pressed: { backgroundColor: '#E6EDE6' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headLeft: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  headRight: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  title: { ...type.counterTitle },
  count: { ...type.caption, fontVariant: ['tabular-nums'] },
  list: { gap: space.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.accent, opacity: 0.5 },
  itemTitle: { fontSize: 15, fontWeight: '600', color: color.textPrimary, flex: 1 },
  itemWhen: { ...type.caption, fontWeight: '500', fontVariant: ['tabular-nums'], flexShrink: 0 },
  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 64,
    paddingHorizontal: space.md,
    borderRadius: radius.card,
    backgroundColor: color.card,
  },
  badge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E3ECE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteText: { flex: 1, gap: 2 },
  meta: { ...type.caption, fontWeight: '500' },
});
