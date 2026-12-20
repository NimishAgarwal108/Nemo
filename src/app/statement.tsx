import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import NemoCharacter, { Expression } from '@/components/NemoCharacter';
import { supabase } from '@/lib/supabase';

type Txn = {
  key: string;
  date: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
};
type Stage = 'pick' | 'processing' | 'review' | 'saving';

const EXPENSE_CATS = [
  'Housing', 'Groceries', 'Food & dining', 'Transport', 'Bills', 'Subscriptions',
  'Shopping', 'Healthcare', 'Entertainment', 'Loans / EMI', 'Savings', 'Cash', 'Other',
];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const money = (n: number) => '₹' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const shortDate = (d: string) => `${d.slice(8, 10)} ${MONTHS[Number(d.slice(5, 7)) - 1] ?? ''}`;

const toBase64 = async (uri: string) => {
  const res = await fetch(uri);
  const blob = await res.blob();
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(blob);
  });
};

export default function Statement() {
  const [stage, setStage] = useState<Stage>('pick');
  const [file, setFile] = useState<{ name: string; size: number; uri: string } | null>(null);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const pickFile = async () => {
    setError('');
    const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (res.canceled) return;
    const f = res.assets[0];
    setFile({ name: f.name, size: f.size ?? 0, uri: f.uri });
  };

  const analyse = async () => {
    if (!file) return;
    setError('');
    setStage('processing');
    setStatus('Uploading your statement...');
    try {
      const b64 = await toBase64(file.uri);
      if (!b64) throw new Error('Could not read the selected file.');
      setStatus('Nemo is reading your transactions...');
      const { data, error: fnError } = await supabase.functions.invoke('swift-api', {
        body: { pdfBase64: b64 },
      });
      if (fnError) {
        let detail = fnError.message;
        try {
          const ctx = (fnError as any).context;
          if (ctx) {
            const text = await ctx.text();
            detail = `Server said ${ctx.status}: ${text}`;
          }
        } catch {}
        console.log('parse-statement error:', detail);
        throw new Error(detail);
      }
      if (data?.error) throw new Error(data.error);
      const list = (data?.transactions ?? []) as Omit<Txn, 'key'>[];
      setTxns(list.map((t, i) => ({ ...t, key: String(i) })));
      setStage('review');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
      setStage('pick');
    }
  };

  const cycleCategory = (key: string) =>
    setTxns((prev) =>
      prev.map((t) => {
        if (t.key !== key || t.type === 'income') return t;
        const i = EXPENSE_CATS.indexOf(t.category);
        return { ...t, category: EXPENSE_CATS[(i + 1) % EXPENSE_CATS.length] };
      })
    );

  const removeTxn = (key: string) => setTxns((prev) => prev.filter((t) => t.key !== key));

  const save = async () => {
    setError('');
    setStage('saving');
    const { data: userData } = await supabase.auth.getUser();
    const user = userData.user;
    if (!user) {
      setError('Please log in again.');
      setStage('review');
      return;
    }
    const { error: delError } = await supabase.from('transactions').delete().eq('user_id', user.id);
    if (delError) {
      setError(delError.message);
      setStage('review');
      return;
    }
    const rows = txns.map((t) => ({
      user_id: user.id,
      txn_date: t.date,
      description: t.description,
      amount: t.amount,
      type: t.type,
      category: t.category,
    }));
    const { error: insError } = await supabase.from('transactions').insert(rows);
    if (insError) {
      setError(insError.message);
      setStage('review');
      return;
    }
    router.replace('/home' as any);
  };

  const income = txns.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenses = txns.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const expression: Expression =
    stage === 'processing' || stage === 'saving' ? 'thinking' : stage === 'review' ? 'happy' : 'wave';

  if (stage === 'processing' || stage === 'saving') {
    return (
      <View style={styles.center}>
        <NemoCharacter size={150} expression="thinking" />
        <ActivityIndicator color="#17a58a" style={{ marginTop: 20 }} />
        <Text style={styles.status}>{stage === 'saving' ? 'Saving your transactions...' : status}</Text>
        <Text style={styles.muted}>This can take a few seconds.</Text>
      </View>
    );
  }

  if (stage === 'review') {
    return (
      <View style={styles.container}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 64, paddingBottom: 140 }}>
          <View style={styles.reviewHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Check your transactions</Text>
              <Text style={styles.subtitle}>I found {txns.length}. Tap a category to change it.</Text>
            </View>
            <NemoCharacter size={90} expression={expression} />
          </View>

          <View style={styles.row}>
            <View style={[styles.card, { flex: 1 }]}>
              <Text style={styles.cardLabel}>Money in</Text>
              <Text style={[styles.cardValue, { color: '#17a58a' }]}>{money(income)}</Text>
            </View>
            <View style={[styles.card, { flex: 1 }]}>
              <Text style={styles.cardLabel}>Money out</Text>
              <Text style={styles.cardValue}>{money(expenses)}</Text>
            </View>
          </View>

          {txns.map((t) => (
            <View key={t.key} style={styles.txRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.txDesc} numberOfLines={1}>{t.description}</Text>
                <View style={styles.txMeta}>
                  <Text style={styles.txDate}>{shortDate(t.date)}</Text>
                  <Pressable
                    style={[styles.pill, t.type === 'income' && styles.pillIncome]}
                    onPress={() => cycleCategory(t.key)}
                    disabled={t.type === 'income'}
                  >
                    <Text style={[styles.pillText, t.type === 'income' && { color: '#0d6e5b' }]}>{t.category}</Text>
                  </Pressable>
                </View>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.txAmount, t.type === 'income' && { color: '#17a58a' }]}>
                  {t.type === 'income' ? '+' : '-'}{money(t.amount)}
                </Text>
                <Pressable onPress={() => removeTxn(t.key)} hitSlop={10}>
                  <Text style={styles.remove}>Remove</Text>
                </Pressable>
              </View>
            </View>
          ))}

          {!!error && <Text style={styles.error}>{error}</Text>}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            style={[styles.button, txns.length === 0 && { opacity: 0.5 }]}
            onPress={save}
            disabled={txns.length === 0}
          >
            <Text style={styles.buttonText}>Looks good, save</Text>
          </Pressable>
          <Pressable onPress={() => { setTxns([]); setFile(null); setStage('pick'); }}>
            <Text style={styles.link}>Start over</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 64, alignItems: 'center' }}>
        <Pressable onPress={() => router.back()} style={{ alignSelf: 'flex-start' }} hitSlop={12}>
          <Text style={styles.link}>‹ Back</Text>
        </Pressable>
        <NemoCharacter size={150} expression={expression} />
        <Text style={styles.title}>Upload your bank statement</Text>
        <Text style={[styles.subtitle, { textAlign: 'center' }]}>
          Nemo will read it and sort your spending for you.
        </Text>

        {file ? (
          <View style={styles.fileCard}>
            <View style={styles.pdfBadge}>
              <Text style={styles.pdfBadgeText}>PDF</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.fileName} numberOfLines={2}>{file.name}</Text>
              <Text style={styles.muted}>{Math.max(1, Math.round(file.size / 1024))} KB · ready to analyse</Text>
            </View>
          </View>
        ) : (
          <Pressable style={styles.dropZone} onPress={pickFile}>
            <Text style={styles.dropTitle}>Choose a PDF statement</Text>
            <Text style={styles.muted}>Tap to browse your files</Text>
          </Pressable>
        )}

        {!!error && <Text style={styles.error}>{error}</Text>}

        {file && (
          <>
            <Pressable style={[styles.button, { width: '100%' }]} onPress={analyse}>
              <Text style={styles.buttonText}>Analyse with Nemo</Text>
            </Pressable>
            <Pressable onPress={pickFile}>
              <Text style={styles.link}>Choose a different file</Text>
            </Pressable>
          </>
        )}

        <Pressable onPress={() => router.back()}>
          <Text style={[styles.muted, { marginTop: 24 }]}>Skip for now</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fdf6ee' },
  center: { flex: 1, backgroundColor: '#fdf6ee', alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { color: '#1f3a35', fontSize: 26, fontWeight: '700', marginTop: 12 },
  subtitle: { color: '#5b7a73', fontSize: 15, marginTop: 6, marginBottom: 20 },
  muted: { color: '#5b7a73', fontSize: 13, marginTop: 4 },
  status: { color: '#1f3a35', fontSize: 16, fontWeight: '600', marginTop: 14, textAlign: 'center' },
  error: { color: '#c0392b', fontSize: 14, marginVertical: 12, textAlign: 'center' },
  link: { color: '#17a58a', fontSize: 15, textAlign: 'center', marginTop: 14 },
  dropZone: { width: '100%', borderWidth: 2, borderStyle: 'dashed', borderColor: '#17a58a', borderRadius: 18, padding: 32, alignItems: 'center', backgroundColor: '#f1fbf8' },
  dropTitle: { color: '#17a58a', fontSize: 18, fontWeight: '700' },
  fileCard: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#eee5d8', marginBottom: 16 },
  pdfBadge: { backgroundColor: '#ff6b6b', borderRadius: 10, width: 48, height: 56, alignItems: 'center', justifyContent: 'center' },
  pdfBadgeText: { color: 'white', fontWeight: '800', fontSize: 14 },
  fileName: { color: '#1f3a35', fontSize: 15, fontWeight: '600' },
  button: { backgroundColor: '#17a58a', paddingVertical: 16, borderRadius: 16, alignItems: 'center' },
  buttonText: { color: 'white', fontSize: 18, fontWeight: '600' },
  reviewHeader: { flexDirection: 'row', alignItems: 'center' },
  row: { flexDirection: 'row', gap: 12, marginBottom: 8 },
  card: { backgroundColor: 'white', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#eee5d8' },
  cardLabel: { color: '#5b7a73', fontSize: 13 },
  cardValue: { color: '#1f3a35', fontSize: 18, fontWeight: '700', marginTop: 4 },
  txRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'white', borderRadius: 14, padding: 12, marginTop: 8, borderWidth: 1, borderColor: '#eee5d8' },
  txDesc: { color: '#1f3a35', fontSize: 14, fontWeight: '600' },
  txMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  txDate: { color: '#5b7a73', fontSize: 12 },
  pill: { backgroundColor: '#fff1c9', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  pillIncome: { backgroundColor: '#d9f5ee' },
  pillText: { color: '#8a6a00', fontSize: 12, fontWeight: '600' },
  txAmount: { color: '#1f3a35', fontSize: 14, fontWeight: '700' },
  remove: { color: '#c0392b', fontSize: 12, marginTop: 6 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: 28, backgroundColor: '#fdf6ee', borderTopWidth: 1, borderTopColor: '#eee5d8' },
});