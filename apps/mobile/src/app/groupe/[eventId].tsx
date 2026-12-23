import { questionOfTheDay } from '@akinza/shared';
import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Radius, Spacing, Typo, type PaletteCouleurs } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { useStyles } from '@/hooks/use-styles';
import { getMessages, getTableChat, sendMessage, useTableMessages, type ChatMessage, type TableChat } from '@/lib/chat';
import { formatHour } from '@/lib/format';
import { useSession, useUserId } from '@/providers/session';

/** Groupe de la table, avec la question du jour épinglée. */
export default function GroupScreen() {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { loading: sessionLoading } = useSession();
  const userId = useUserId();
  const [chat, setChat] = useState<TableChat | null | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);

  const refresh = useCallback(() => {
    if (!eventId) return;
    getMessages(eventId).then(setMessages, (e: Error) => setError(e.message));
  }, [eventId]);

  useEffect(() => {
    if (!userId || !eventId) return;
    getTableChat(eventId).then(
      (c) => {
        setChat(c);
        if (c?.readable) refresh();
      },
      (e: Error) => setError(e.message),
    );
  }, [userId, eventId, refresh]);

  useTableMessages(chat?.readable ? chat.tableId : null, refresh);

  if (!sessionLoading && !userId) return <Redirect href="/" />;

  const send = async () => {
    const body = draft.trim();
    if (!body || !eventId) return;
    setSending(true);
    setError(null);
    try {
      await sendMessage(eventId, body);
      setDraft('');
      refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  const question = chat ? questionOfTheDay(chat.tableId) : null;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <Stack.Screen options={{ title: 'Votre groupe' }} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
        <ScrollView
          ref={scroll}
          style={styles.flex}
          contentContainerStyle={styles.content}
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        >
          {chat === null && (
            <ThemedText type="small" style={styles.muted}>
              Ce groupe n’existe pas encore : il s’ouvre quand votre table est confirmée.
            </ThemedText>
          )}
          {chat && !chat.readable && (
            <ThemedText type="small" style={styles.muted}>
              Le groupe s’ouvre la veille de la sortie, en même temps que les prénoms.
            </ThemedText>
          )}

          {chat?.readable && question && (
            <View style={styles.question}>
              <ThemedText type="eyebrow" style={styles.onDark}>
                Question du jour
              </ThemedText>
              <ThemedText style={styles.questionText}>{question}</ThemedText>
            </View>
          )}

          {chat?.readable && messages.length === 0 && (
            <ThemedText type="small" style={[styles.muted, styles.center]}>
              Lancez la conversation : un bonjour suffit.
            </ThemedText>
          )}

          {messages.map((m, i) => {
            const showName = !m.isMe && messages[i - 1]?.firstName !== m.firstName;
            return (
              <View key={m.id} style={[styles.bubbleRow, m.isMe && styles.mine]}>
                {showName && (
                  <ThemedText type="small" style={styles.author}>
                    {m.firstName}
                  </ThemedText>
                )}
                <View style={[styles.bubble, m.isMe ? styles.bubbleMine : styles.bubbleOther]}>
                  <ThemedText style={m.isMe ? styles.onDark : undefined}>{m.body}</ThemedText>
                  <ThemedText style={[styles.time, m.isMe && styles.timeMine]}>{formatHour(m.createdAt)}</ThemedText>
                </View>
              </View>
            );
          })}
        </ScrollView>

        {chat?.writable ? (
          <View style={styles.composer}>
            <TextInput
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              placeholder="Écrire au groupe…"
              placeholderTextColor={P.muted}
              multiline
              maxLength={1000}
              accessibilityLabel="Votre message"
            />
            <Pressable
              onPress={send}
              disabled={sending || !draft.trim()}
              style={[styles.send, (sending || !draft.trim()) && styles.disabled]}
              accessibilityRole="button"
              accessibilityLabel="Envoyer"
            >
              <ThemedText style={styles.sendText}>↑</ThemedText>
            </Pressable>
          </View>
        ) : (
          chat?.readable && (
            <ThemedText type="small" style={[styles.muted, styles.closed]}>
              Le groupe est fermé aux nouveaux messages.
            </ThemedText>
          )
        )}
        {error && (
          <ThemedText type="small" style={styles.error} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (P: PaletteCouleurs) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: P.craie },
    flex: { flex: 1 },
    content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: 8 },
    muted: { color: P.muted },
    center: { textAlign: 'center', marginTop: Spacing.two },
    question: { backgroundColor: P.encre, borderRadius: Radius.card, padding: 16, gap: 6, marginBottom: Spacing.two },
    questionText: { color: P.blanc, fontFamily: Typo.displayBold, fontSize: 18, lineHeight: 24 },
    onDark: { color: P.blanc },
    bubbleRow: { alignItems: 'flex-start', gap: 2 },
    mine: { alignItems: 'flex-end' },
    author: { color: P.muted, marginLeft: 12, marginTop: 6 },
    bubble: { maxWidth: '82%', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, gap: 2 },
    bubbleOther: { backgroundColor: P.blanc, borderBottomLeftRadius: 6 },
    bubbleMine: { backgroundColor: P.bordeaux, borderBottomRightRadius: 6 },
    time: { fontSize: 11, lineHeight: 14, color: P.muted, alignSelf: 'flex-end' },
    timeMine: { color: P.citronPale },
    composer: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 8,
      padding: Spacing.two,
      borderTopWidth: 1,
      borderTopColor: P.line,
      backgroundColor: P.craie,
      width: '100%',
      maxWidth: MaxContentWidth,
      alignSelf: 'center',
    },
    input: {
      flex: 1,
      minHeight: 44,
      maxHeight: 120,
      backgroundColor: P.blanc,
      borderRadius: 22,
      paddingHorizontal: 16,
      paddingTop: 11,
      paddingBottom: 11,
      fontFamily: Typo.regular,
      fontSize: 16,
      color: P.encre,
    },
    send: { width: 44, height: 44, borderRadius: 22, backgroundColor: P.bordeaux, alignItems: 'center', justifyContent: 'center' },
    sendText: { color: P.blanc, fontFamily: Typo.bold, fontSize: 20, lineHeight: 24 },
    disabled: { opacity: 0.4 },
    closed: { textAlign: 'center', padding: Spacing.two },
    error: { color: P.erreur, textAlign: 'center', padding: Spacing.one },
  });
