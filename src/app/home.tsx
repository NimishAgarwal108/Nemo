import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import NemoCharacter, { Expression } from '@/components/NemoCharacter';
import { supabase } from '@/lib/supabase';

type Answers = Record<string, string>;
type Txn = { txn_date: string; description: string; amount: number; type: 'income' | 'expense'; category: string };

const fmt = (n: number) => '₹' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const num = (v?: string) => {
  const n = parseFloat((v ?? '').replace(/,/g, ''));
  return isNaN(n) ? 0 : n;
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDate = (d: string) => `${d.slice(8, 10)} ${MONTHS[Number(d.slice(5, 7)) - 1] ?? ''}`;

const CATEGORIES = [
  { key: 'rent', label: 'Housing', color: '#17a58a' },
  { key: 'groceries', label: 'Groceries', color: '#2fd1b0' },
  { key: 'transport', label: 'Transport', color: '#ffb84d' },
  { key: 'bills', label: 'Bills', color: '#6c8cff' },
  { key: 'subscriptions', label: 'Subscriptions', color: '#ff8fa3' },
  { key: 'debt', label: 'Loans / EMI', color: '#a78bfa' },
];

const CAT_COLORS: Record<string, string> = {
  Housing: '#17a58a',
  Groceries: '#2fd1b0',
  'Food & dining': '#ff9f6b',
  Transport: '#ffb84d',
  Bills: '#6c8cff',
  Subscriptions: '#ff8fa3',
  Shopping: '#c084fc',
  Healthcare: '#4cc9f0',
  Entertainment: '#f472b6',
  'Loans / EMI': '#a78bfa',
  Cash: '#94a3b8',
  Other: '#b0bec5',
};

export default function Home() {
  const [answers, setAnswers] = useState<Answers | null>(null);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (!user) {
        router.replace('/login' as any);
        return;
      }
      const { data, error: dbError } = await supabase
        .from('profiles')
        .select('data')
        .eq('id', user.id)
        .maybeSingle();
      if (dbError) setError(dbError.message);
      else if (!data) router.replace('/onboarding' as any);
      else setAnswers(data.data as Answers);

      const { data: txData } = await supabase
        .from('transactions')
        .select('txn_date, description, amount, type, category')
        .order('txn_date', { ascending: false })
        .limit(500);
      setTxns(((txData ?? []) as Txn[]).map((t) => ({ ...t, amount: Number(t.amount) })));

      setLoading(false);
    })();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    router.replace('/' as any);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <NemoCharacter size={130} expression="thinking" />
        <ActivityIndicator color="#17a58a" style={{ marginTop: 16 }} />
        <Text style={styles.muted}>Nemo is looking at your numbers...</Text>
      </View>
    );
  }

  if (error || !answers) {
    return (
      <View style={styles.center}>
        <NemoCharacter size={130} expression="thinking" />
        <Text style={styles.errorText}>Something went wrong: {error || 'no profile found'}</Text>
        <Pressable style={styles.smallButton} onPress={() => router.replace('/' as any)}>
          <Text style={styles.smallButtonText}>Back</Text>
        </Pressable>
      </View>
    );
  }

  const hasTx = txns.length > 0;
  const savings = num(answers.savings);

  let income = 0;
  let saved = 0;
  let items: { key: string; label: string; amount: number; color: string }[] = [];

  if (hasTx) {
    income = txns.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const byCat: Record<string, number> = {};
    txns
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        if (t.category === 'Savings') saved += t.amount;
        else byCat[t.category] = (byCat[t.category] ?? 0) + t.amount;
      });
    items = Object.entries(byCat)
      .map(([label, amount]) => ({ key: label, label, amount, color: CAT_COLORS[label] ?? '#b0bec5' }))
      .sort((a, b) => b.amount - a.amount);
  } else {
    income = num(answers.income);
    items = CATEGORIES.map((c) => ({ key: c.key, label: c.label, amount: num(answers[c.key]), color: c.color }));
  }

  const totalExpenses = items.reduce((s, i) => s + i.amount, 0);
  const left = income - totalExpenses;
  const largest = [...items].sort((a, b) => b.amount - a.amount)[0];
  const subs = items.find((i) => i.label === 'Subscriptions')?.amount ?? 0;

  const insights: string[] = [];
  if (largest && largest.amount > 0 && income > 0) {
    insights.push(
      `Your largest monthly expense is ${largest.label.toLowerCase()} (${Math.round((largest.amount / income) * 100)}% of your income).`
    );
  }
  insights.push(
    left >= 0
      ? `You have about ${fmt(left)} left after your ${hasTx ? 'recorded' : 'listed'} expenses.`
      : `You are spending about ${fmt(-left)} more than you earn each month.`
  );
  if (subs > 0) insights.push(`Subscriptions cost ${fmt(subs)} a month. Worth a quick review.`);
  if (hasTx && saved > 0) insights.push(`You moved ${fmt(saved)} into savings. Nice habit!`);

  const expression: Expression = income > 0 && left / income >= 0.2 ? 'celebrate' : left < 0 ? 'thinking' : 'happy';
  const name = answers.name?.trim() || 'there';
  const recent = txns.slice(0, 5);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 20, paddingTop: 70, paddingBottom: 40 }}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.hello}>Hi, {name}</Text>
          <View style={styles.bubble}>
            <Text style={styles.bubbleText}>{insights[0] ?? 'Let’s take a look at your month.'}</Text>
          </View>
        </View>
        <NemoCharacter size={110} expression={expression} />
      </View>

      <View style={[styles.tag, hasTx && styles.tagActual]}>
        <Text style={[styles.tagText, hasTx && styles.tagTextActual]}>
          {hasTx ? 'Actual · from your bank statement' : 'Estimated from your answers'}
        </Text>
      </View>

      <View style={styles.row}>
        <View style={[styles.card, { flex: 1 }]}>
          <Text style={styles.cardLabel}>Monthly income</Text>
          <Text style={styles.cardValue}>{fmt(income)}</Text>
        </View>
        <View style={[styles.card, { flex: 1 }]}>
          <Text style={styles.cardLabel}>Monthly expenses</Text>
          <Text style={styles.cardValue}>{fmt(totalExpenses)}</Text>
        </View>
      </View>

      <View style={[styles.card, styles.leftCard]}>
        <Text style={[styles.cardLabel, { color: '#d6f5ee' }]}>
          Left this month ({hasTx ? 'actual' : 'estimate'})
        </Text>
        <Text style={[styles.bigValue, left < 0 && { color: '#ffd0d0' }]}>{fmt(left)}</Text>
        <Text style={{ color: '#d6f5ee', marginTop: 4 }}>Total savings so far: {fmt(savings)}</Text>
        {hasTx && saved > 0 && (
          <Text style={{ color: '#d6f5ee', marginTop: 2 }}>Moved to savings this month: {fmt(saved)}</Text>
        )}
      </View>

      <Text style={styles.section}>Where your money goes</Text>
      <View style={styles.card}>
        {items.map((i) => {
          const pct = totalExpenses > 0 ? (i.amount / totalExpenses) * 100 : 0;
          return (
            <View key={i.key} style={{ marginBottom: 14 }}>
              <View style={styles.breakRow}>
                <Text style={styles.breakLabel}>{i.label}</Text>
                <Text style={styles.breakAmount}>{fmt(i.amount)}</Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${pct}%`, backgroundColor: i.color }]} />
              </View>
            </View>
          );
        })}
      </View>

      {hasTx && (
        <>
          <Text style={styles.section}>Recent transactions</Text>
          <View style={styles.card}>
            {recent.map((t, idx) => (
              <View key={idx} style={[styles.txRow, idx === recent.length - 1 && { borderBottomWidth: 0 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.txDesc} numberOfLines={1}>{t.description}</Text>
                  <Text style={styles.txDate}>{shortDate(t.txn_date)} · {t.category}</Text>
                </View>
                <Text style={[styles.txAmount, t.type === 'income' && { color: '#17a58a' }]}>
                  {t.type === 'income' ? '+' : '-'}{fmt(t.amount)}
                </Text>
              </View>
            ))}
          </View>
        </>
      )}

      <Text style={styles.section}>Nemo’s insights</Text>
      {insights.map((t, idx) => (
        <View key={idx} style={styles.insight}>
          <Text style={styles.insightText}>{t}</Text>
        </View>
      ))}

      <Pressable style={styles.button} onPress={() => router.push('/chat' as any)}>
        <Text style={styles.buttonText}>Ask Nemo</Text>
      </Pressable>
      <Pressable style={styles.outlineButton} onPress={() => router.push('/statement' as any)}>
        <Text style={styles.outlineButtonText}>{hasTx ? 'Upload a new bank statement' : 'Upload bank statement'}</Text>
      </Pressable>
      <Pressable onPress={signOut}>
        <Text style={styles.logout}>Log out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fdf6ee' },
  center: { flex: 1, backgroundColor: '#fdf6ee', alignItems: 'center', justifyContent: 'center', padding: 24 },
  muted: { color: '#5b7a73', marginTop: 12 },
  errorText: { color: '#c0392b', textAlign: 'center', marginTop: 12 },
  smallButton: { backgroundColor: '#17a58a', paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12, marginTop: 16 },
  smallButtonText: { color: 'white', fontWeight: '600' },
  header: { flexDirection: 'row', alignItems: 'center' },
  hello: { color: '#1f3a35', fontSize: 28, fontWeight: '700' },
  bubble: { backgroundColor: 'white', borderRadius: 16, padding: 12, marginTop: 8, borderWidth: 1, borderColor: '#e6ddd0' },
  bubbleText: { color: '#1f3a35', fontSize: 14, lineHeight: 20 },
  tag: { alignSelf: 'flex-start', backgroundColor: '#fff1c9', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, marginTop: 18, marginBottom: 12 },
  tagActual: { backgroundColor: '#d9f5ee' },
  tagText: { color: '#8a6a00', fontSize: 12, fontWeight: '600' },
  tagTextActual: { color: '#0d6e5b' },
  row: { flexDirection: 'row', gap: 12 },
  card: { backgroundColor: 'white', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#eee5d8', marginBottom: 12 },
  cardLabel: { color: '#5b7a73', fontSize: 13 },
  cardValue: { color: '#1f3a35', fontSize: 22, fontWeight: '700', marginTop: 6 },
  leftCard: { backgroundColor: '#17a58a', borderColor: '#17a58a' },
  bigValue: { color: 'white', fontSize: 36, fontWeight: '800', marginTop: 6 },
  section: { color: '#1f3a35', fontSize: 18, fontWeight: '700', marginTop: 12, marginBottom: 10 },
  breakRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  breakLabel: { color: '#1f3a35', fontSize: 14 },
  breakAmount: { color: '#5b7a73', fontSize: 14 },
  track: { height: 10, backgroundColor: '#f0e9dc', borderRadius: 5, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5 },
  txRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f0e9dc' },
  txDesc: { color: '#1f3a35', fontSize: 14, fontWeight: '600' },
  txDate: { color: '#5b7a73', fontSize: 12, marginTop: 2 },
  txAmount: { color: '#1f3a35', fontSize: 14, fontWeight: '700' },
  insight: { backgroundColor: '#e8f8f4', borderRadius: 14, padding: 14, marginBottom: 10 },
  insightText: { color: '#1f3a35', fontSize: 14, lineHeight: 20 },
  button: { backgroundColor: '#17a58a', paddingVertical: 16, borderRadius: 16, alignItems: 'center', marginTop: 16 },
  buttonText: { color: 'white', fontSize: 18, fontWeight: '600' },
  outlineButton: { borderWidth: 2, borderColor: '#17a58a', paddingVertical: 14, borderRadius: 16, alignItems: 'center', marginTop: 12 },
  outlineButtonText: { color: '#17a58a', fontSize: 16, fontWeight: '600' },
  logout: { color: '#17a58a', textAlign: 'center', marginTop: 16, fontSize: 15 },
});