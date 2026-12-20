import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, KeyboardAvoidingView, Platform,
  Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import NemoCharacter from '@/components/NemoCharacter';
import { supabase } from '@/lib/supabase';

type Msg = { id: string; role: 'user' | 'assistant'; content: string };

const SUGGESTIONS = [
  'How much money do I have left this month?',
  'Where am I spending most of my money?',
  'How can I reduce my monthly expenses?',
  'How much should I save from my paycheck?',
];

export default function Chat() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mood, setMood] = useState<'happy' | 'celebrate'>('happy');
  const listRef = useRef<FlatList<Msg>>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('chat_messages')
        .select('id, role, content')
        .order('created_at', { ascending: false })
        .limit(50);
      const history = (data ?? []).reverse().map((m) => ({
        id: String(m.id),
        role: m.role as 'user' | 'assistant',
        content: m.content as string,
      }));
      setMessages(history);
      setLoading(false);
    })();
  }, []);

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || sending) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const userMsg: Msg = { id: 'u' + Date.now(), role: 'user', content: t };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput('');
    setSending(true);

    const { data, error } = await supabase.functions.invoke('nemo-chat', {
      body: { messages: next.slice(-20).map(({ role, content }) => ({ role, content })) },
    });

    if (error || !data?.reply) {
      console.log('nemo-chat error:', error?.message, data?.error);
      setMessages([
        ...next,
        { id: 'e' + Date.now(), role: 'assistant', content: "Sorry, I couldn't reach my brain just now. Please try again." },
      ]);
      setSending(false);
      return;
    }

    const reply = String(data.reply).trim();
    setMessages([...next, { id: 'a' + Date.now(), role: 'assistant', content: reply }]);
    setSending(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setMood('celebrate');
    setTimeout(() => setMood('happy'), 2500);

    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      await supabase.from('chat_messages').insert([
        { user_id: userData.user.id, role: 'user', content: t },
        { user_id: userData.user.id, role: 'assistant', content: reply },
      ]);
    }
  };

  const clearChat = async () => {
    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      await supabase.from('chat_messages').delete().eq('user_id', userData.user.id);
    }
    setMessages([]);
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.headerLink}>‹ Back</Text>
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <NemoCharacter size={56} expression={sending ? 'thinking' : mood} />
          <Text style={styles.headerTitle}>Nemo</Text>
        </View>
        <Pressable onPress={clearChat} hitSlop={12}>
          <Text style={styles.headerLink}>Clear</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centerFill}>
          <ActivityIndicator color="#17a58a" />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={
            <View style={styles.empty}>
              <NemoCharacter size={150} expression="wave" />
              <Text style={styles.emptyTitle}>Ask me anything about your money</Text>
              <View style={styles.chips}>
                {SUGGESTIONS.map((s) => (
                  <Pressable key={s} style={styles.chip} onPress={() => send(s)}>
                    <Text style={styles.chipText}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          }
          renderItem={({ item }) => (
            <View style={[styles.bubble, item.role === 'user' ? styles.userBubble : styles.nemoBubble]}>
              <Text style={item.role === 'user' ? styles.userText : styles.nemoText}>{item.content}</Text>
            </View>
          )}
          ListFooterComponent={
            sending ? (
              <View style={[styles.bubble, styles.nemoBubble]}>
                <Text style={styles.nemoText}>Nemo is thinking...</Text>
              </View>
            ) : undefined
          }
        />
      )}

      <View style={styles.inputBar}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Ask Nemo..."
          placeholderTextColor="#8aa39d"
          onSubmitEditing={() => send(input)}
          returnKeyType="send"
        />
        <Pressable style={[styles.sendBtn, (!input.trim() || sending) && { opacity: 0.5 }]} onPress={() => send(input)} disabled={sending}>
          <Text style={styles.sendText}>Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fdf6ee' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 56, paddingHorizontal: 16, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: '#eee5d8' },
  headerLink: { color: '#17a58a', fontSize: 16, width: 56 },
  headerTitle: { color: '#1f3a35', fontWeight: '700', fontSize: 14 },
  centerFill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', paddingTop: 24 },
  emptyTitle: { color: '#1f3a35', fontSize: 20, fontWeight: '700', marginTop: 12, marginBottom: 16, textAlign: 'center' },
  chips: { width: '100%', gap: 10 },
  chip: { backgroundColor: 'white', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e6ddd0' },
  chipText: { color: '#1f3a35', fontSize: 15 },
  bubble: { maxWidth: '85%', padding: 12, borderRadius: 18, marginBottom: 10 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: '#17a58a', borderBottomRightRadius: 4 },
  nemoBubble: { alignSelf: 'flex-start', backgroundColor: 'white', borderWidth: 1, borderColor: '#eee5d8', borderBottomLeftRadius: 4 },
  userText: { color: 'white', fontSize: 15, lineHeight: 21 },
  nemoText: { color: '#1f3a35', fontSize: 15, lineHeight: 21 },
  inputBar: { flexDirection: 'row', gap: 8, padding: 12, paddingBottom: 28, borderTopWidth: 1, borderTopColor: '#eee5d8', backgroundColor: '#fdf6ee' },
  input: { flex: 1, backgroundColor: 'white', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16, color: '#1f3a35', borderWidth: 1, borderColor: '#e6ddd0' },
  sendBtn: { backgroundColor: '#17a58a', borderRadius: 22, paddingHorizontal: 18, justifyContent: 'center' },
  sendText: { color: 'white', fontWeight: '600', fontSize: 16 },
});