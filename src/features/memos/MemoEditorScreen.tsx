import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../../shared/components/Text';

import { isBlankMemo, MEMO_MAX, type Memo } from '../../domain/memos/memo';
import { newId } from '../../domain/progress/ids';
import { haptics } from '../../platform/haptics/haptics';
import { useMemoServices } from '../../services/useMemoServices';
import { confirm, IconButton, SafeArea, TextButton } from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { formatMemoStamp } from '../../shared/formatting/time';
import { color, SCREEN_PADDING, space, type } from '../../shared/theme';

/** A pause in typing long enough to save. */
const SAVE_AFTER_MS = 500;

/**
 * Writing a memo (D-042): a blank page in a native iOS text view, everything
 * saved as you type. The first line names it in the list. Leaving it empty
 * keeps nothing.
 */
export function MemoEditorScreen({ existing }: { existing: Memo | null }) {
  const services = useMemoServices();
  const [blank, setBlank] = useState(isBlankMemo(existing?.body ?? ''));
  const [editedAt, setEditedAt] = useState(() => existing?.updatedAt ?? Date.now());
  const [focused, setFocused] = useState(!existing);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<TextInput>(null);
  // The id is chosen up front, so the first save creates exactly this memo.
  const id = useRef(existing?.id ?? newId()).current;
  const latest = useRef(existing?.body ?? '');
  /** What the database holds; null after a failed save, so the next one retries. */
  const saved = useRef<string | null>(existing?.body ?? '');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const deleted = useRef(false);

  /** Writes the latest text, one save at a time and in order. */
  const flush = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const text = latest.current;
    if (deleted.current || text === saved.current) return;
    saved.current = text;
    queue.current = queue.current
      .then(() => services.save({ id, body: text }))
      .then((m) => {
        if (m) setEditedAt(m.updatedAt);
        setError(null);
      })
      .catch((e: unknown) => {
        // Not saved: let the next keystroke (or leaving) try again.
        saved.current = null;
        setError(userMessageOf(e));
      });
  }, [id, services]);

  const onChange = (text: string) => {
    // Only whether it's blank shows on screen (the trash button).
    setBlank(isBlankMemo(text));
    latest.current = text;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_AFTER_MS);
  };

  // Leaving the screen (back, swipe) saves whatever is still waiting —
  // on unmount only, never because a dependency changed identity.
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);
  useEffect(() => () => flushRef.current(), []);

  const remove = async () => {
    haptics.destructiveConfirmation();
    const ok = await confirm({
      title: 'Delete this memo?',
      message: 'It’s removed from this iPhone. This can’t be undone.',
      confirmLabel: 'Delete memo',
      destructive: true,
    });
    if (!ok) return;
    deleted.current = true;
    if (timer.current) clearTimeout(timer.current);
    try {
      await queue.current;
      await services.remove(id);
      router.back();
    } catch (e) {
      deleted.current = false;
      setError(userMessageOf(e));
    }
  };

  return (
    <SafeArea style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <IconButton
          icon="chevronLeft"
          onPress={() => router.back()}
          accessibilityLabel="Memos"
          testID="memo-back"
        />
        <View style={styles.headerRight}>
          {!blank ? (
            <IconButton
              icon="trash"
              onPress={remove}
              accessibilityLabel="Delete this memo"
              testID="memo-delete"
            />
          ) : null}
          {focused ? (
            <TextButton label="Done" onPress={() => inputRef.current?.blur()} testID="memo-done" />
          ) : null}
        </View>
      </View>

      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <Text style={styles.stamp} accessibilityLabel={`Edited ${formatMemoStamp(editedAt)}`}>
          {formatMemoStamp(editedAt)}
        </Text>
        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="assertive">
            {error}
          </Text>
        ) : null}
        {/*
          Uncontrolled on purpose: iOS owns the text, so selection, the edit
          menu (cut, copy, paste, replace, look up), the loupe, undo and
          dictation all work as in any iOS text view. Feeding the text back in
          from React on each keystroke resets the selection and the undo history.
        */}
        <TextInput
          ref={inputRef}
          testID="memo-input"
          multiline
          defaultValue={existing?.body ?? ''}
          autoFocus={!existing}
          onChangeText={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            flush();
          }}
          maxLength={MEMO_MAX}
          placeholder="Start writing"
          placeholderTextColor={color.textMuted}
          selectionColor={color.accent}
          autoCapitalize="sentences"
          autoCorrect
          spellCheck
          scrollEnabled
          textAlignVertical="top"
          accessibilityLabel="Memo"
          style={styles.input}
        />
      </KeyboardAvoidingView>
    </SafeArea>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.background },
  fill: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xs,
    height: 44,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: space.xxs },
  stamp: { ...type.caption, fontWeight: '500', textAlign: 'center', marginBottom: space.xs },
  error: { ...type.caption, color: color.destructive, textAlign: 'center' },
  input: {
    flex: 1,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: space.xs,
    paddingBottom: space.xl,
    fontSize: 18,
    lineHeight: 27,
    color: color.textPrimary,
  },
});
