import React, { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { router } from 'expo-router';
import NemoCharacter from '@/components/NemoCharacter';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const [mode, setMode] = useState<'login' | 'signup'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const goNext = async () => {
    const { data: userData } = await supabase.auth.getUser();
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', userData.user?.id ?? '')
      .maybeSingle();
    router.replace((profile ? '/home' : '/onboarding') as any);
  };

  const submit = async () => {
    setMessage('');
    if (!email.includes('@') || password.length < 6) {
      setMessage('Please enter a valid email and a password of at least 6 characters.');
      return;
    }
    setLoading(true);
    if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
      if (error) {
        setLoading(false);
        return setMessage(error.message);
      }
      if (data.session) await goNext();
      else setMessage('Account created. Please check your email to confirm, then log in.');
      setLoading(false);
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        setLoading(false);
        return setMessage(error.message);
      }
      await goNext();
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <NemoCharacter size={150} expression="happy" />
      <Text style={styles.title}>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</Text>
      <Text style={styles.subtitle}>
        {mode === 'signup' ? "Let's get your money sorted, together." : 'Nemo missed you!'}
      </Text>

      <View style={styles.form}>
        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor="#8aa39d"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={styles.input}
          placeholder="Password"
          placeholderTextColor="#8aa39d"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
        {!!message && <Text style={styles.message}>{message}</Text>}
        <Pressable style={styles.button} onPress={submit} disabled={loading}>
          {loading ? <ActivityIndicator color="white" /> : (
            <Text style={styles.buttonText}>{mode === 'signup' ? 'Sign up' : 'Log in'}</Text>
          )}
        </Pressable>
        <Pressable onPress={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setMessage(''); }}>
          <Text style={styles.switch}>
            {mode === 'signup' ? 'Already have an account? Log in' : 'New here? Create an account'}
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fdf6ee', alignItems: 'center', paddingTop: 80, paddingHorizontal: 24 },
  title: { color: '#1f3a35', fontSize: 28, fontWeight: '700', marginTop: 16 },
  subtitle: { color: '#5b7a73', fontSize: 15, marginTop: 6, marginBottom: 24 },
  form: { width: '100%', gap: 12 },
  input: { backgroundColor: 'white', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: '#1f3a35', borderWidth: 1, borderColor: '#e6ddd0' },
  button: { backgroundColor: '#17a58a', paddingVertical: 16, borderRadius: 16, alignItems: 'center', marginTop: 4 },
  buttonText: { color: 'white', fontSize: 18, fontWeight: '600' },
  switch: { color: '#17a58a', textAlign: 'center', marginTop: 8, fontSize: 15 },
  message: { color: '#c0392b', fontSize: 14 },
});