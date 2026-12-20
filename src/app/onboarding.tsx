import React, { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { router } from 'expo-router';
import NemoCharacter from '@/components/NemoCharacter';
import { supabase } from '@/lib/supabase';

type Step = {
  key: string;
  question: string;
  kind: 'text' | 'number' | 'choice';
  options?: string[];
  hint?: string;
};

const STEPS: Step[] = [
  { key: 'name', question: "What should I call you?", kind: 'text' },
  { key: 'ageRange', question: 'Which age range are you in?', kind: 'choice', options: ['18–24', '25–34', '35–44', '45+'] },
  { key: 'employment', question: 'What do you do for work?', kind: 'choice', options: ['Employed', 'Self-employed', 'Student', 'Other'] },
  { key: 'income', question: 'What is your monthly income?', kind: 'number', hint: 'After tax, in ₹' },
  { key: 'rent', question: 'How much goes to rent or housing each month?', kind: 'number', hint: '₹ per month' },
  { key: 'groceries', question: 'And groceries?', kind: 'number', hint: '₹ per month' },
  { key: 'transport', question: 'Transportation?', kind: 'number', hint: '₹ per month' },
  { key: 'bills', question: 'Utilities and bills?', kind: 'number', hint: '₹ per month' },
  { key: 'subscriptions', question: 'Subscriptions like Netflix or Spotify?', kind: 'number', hint: '₹ per month' },
  { key: 'savings', question: 'How much have you saved so far?', kind: 'number', hint: '₹ total' },
  { key: 'debt', question: 'Monthly loan or EMI payments?', kind: 'number', hint: '₹ per month, 0 if none' },
  { key: 'goal', question: 'What is your main financial goal?', kind: 'choice', options: ['Build savings', 'Spend less', 'Reduce debt', 'Save for something big'] },
];

export default function Onboarding() {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const step = STEPS[index];
  const value = answers[step.key] ?? '';
  const isLast = index === STEPS.length - 1;
  const progress = ((index + 1) / STEPS.length) * 100;

  const expression = value ? 'happy' : 'thinking';

  const setValue = (v: string) => {
    setError('');
    setAnswers({ ...answers, [step.key]: v });
  };

  const finish = async () => {
    setSaving(true);
    const { data: userData } = await supabase.auth.getUser();
    const user = userData.user;
    if (!user) {
      setSaving(false);
      setError('Please log in again.');
      return;
    }
    const { error: dbError } = await supabase
      .from('profiles')
      .upsert({ id: user.id, data: answers, updated_at: new Date().toISOString() });
    setSaving(false);
    if (dbError) return setError(dbError.message);
    router.replace('/home' as any);
  };

  const next = () => {
    if (!value.trim()) {
      setError('Please answer this to continue.');
      return;
    }
    if (isLast) finish();
    else setIndex(index + 1);
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>
        <Text style={styles.count}>Question {index + 1} of {STEPS.length}</Text>

        <View style={{ alignItems: 'center', marginTop: 8 }}>
          <NemoCharacter size={140} expression={expression} />
        </View>

        <Text style={styles.question}>{step.question}</Text>
        {!!step.hint && <Text style={styles.hint}>{step.hint}</Text>}

        {step.kind === 'choice' ? (
          <View style={styles.options}>
            {step.options!.map((opt) => (
              <Pressable
                key={opt}
                style={[styles.chip, value === opt && styles.chipActive]}
                onPress={() => setValue(opt)}
              >
                <Text style={[styles.chipText, value === opt && styles.chipTextActive]}>{opt}</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <TextInput
            style={styles.input}
            value={value}
            onChangeText={setValue}
            placeholder={step.kind === 'number' ? '0' : 'Type here'}
            placeholderTextColor="#8aa39d"
            keyboardType={step.kind === 'number' ? 'numeric' : 'default'}
            autoFocus
          />
        )}

        {!!error && <Text style={styles.error}>{error}</Text>}

        <Pressable style={styles.button} onPress={next} disabled={saving}>
          {saving ? <ActivityIndicator color="white" /> : (
            <Text style={styles.buttonText}>{isLast ? 'Finish' : 'Next'}</Text>
          )}
        </Pressable>

        {index > 0 && (
          <Pressable onPress={() => setIndex(index - 1)}>
            <Text style={styles.back}>Back</Text>
          </Pressable>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fdf6ee' },
  scroll: { padding: 24, paddingTop: 70 },
  progressTrack: { height: 8, backgroundColor: '#e9e1d4', borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 8, backgroundColor: '#17a58a', borderRadius: 4 },
  count: { color: '#5b7a73', fontSize: 13, marginTop: 8 },
  question: { color: '#1f3a35', fontSize: 26, fontWeight: '700', marginTop: 16 },
  hint: { color: '#5b7a73', fontSize: 14, marginTop: 6 },
  input: { backgroundColor: 'white', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 18, color: '#1f3a35', borderWidth: 1, borderColor: '#e6ddd0', marginTop: 20 },
  options: { marginTop: 20, gap: 10 },
  chip: { backgroundColor: 'white', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16, borderWidth: 1, borderColor: '#e6ddd0' },
  chipActive: { backgroundColor: '#17a58a', borderColor: '#17a58a' },
  chipText: { color: '#1f3a35', fontSize: 16 },
  chipTextActive: { color: 'white', fontWeight: '600' },
  error: { color: '#c0392b', marginTop: 12 },
  button: { backgroundColor: '#17a58a', paddingVertical: 16, borderRadius: 16, alignItems: 'center', marginTop: 24 },
  buttonText: { color: 'white', fontSize: 18, fontWeight: '600' },
  back: { color: '#17a58a', textAlign: 'center', marginTop: 16, fontSize: 15 },
});