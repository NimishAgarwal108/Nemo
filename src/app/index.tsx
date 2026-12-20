import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import NemoCharacter from '@/components/NemoCharacter';
import { supabase } from '@/lib/supabase';

export default function Splash() {
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 900, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 6, useNativeDriver: true }),
    ]).start();
  }, [fade, scale]);

  const start = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const { data } = await supabase.auth.getSession();
    // Already logged in: go straight to the dashboard (it sends new users to onboarding)
    router.push((data.session ? '/home' : '/login') as any);
  };

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.center, { opacity: fade, transform: [{ scale }] }]}>
        <NemoCharacter size={240} expression="wave" />
        <Text style={styles.title}>Hi, I'm Nemo</Text>
        <Text style={styles.subtitle}>Your AI money companion</Text>
      </Animated.View>
      <Animated.View style={{ opacity: fade, width: '100%' }}>
        <Pressable style={styles.button} onPress={start}>
          <Text style={styles.buttonText}>Get Started</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fdf6ee', alignItems: 'center', justifyContent: 'space-between', padding: 24, paddingTop: 110, paddingBottom: 60 },
  center: { alignItems: 'center' },
  title: { color: '#1f3a35', fontSize: 32, fontWeight: '700', marginTop: 24 },
  subtitle: { color: '#5b7a73', fontSize: 16, marginTop: 8 },
  button: { backgroundColor: '#17a58a', paddingVertical: 16, borderRadius: 16, alignItems: 'center' },
  buttonText: { color: 'white', fontSize: 18, fontWeight: '600' },
});