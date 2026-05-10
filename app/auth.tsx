import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator, Alert, ScrollView } from 'react-native';
import { useState } from 'react';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { FontAwesome } from '@expo/vector-icons';

export default function AuthScreen() {
  const [step, setStep] = useState<'login' | 'otp'>('login');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSendOtp() {
    if (!email.trim()) return;
    setLoading(true);
    // Ștergem orice sesiune veche care ar putea bloca procesul
    await supabase.auth.signOut();

    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: true }
    });

    setLoading(false);
    if (error) {
      Alert.alert('Limita atinsă', 'Supabase te-a blocat temporar. Așteaptă 10 minute sau folosește Date Mobile.');
    } else {
      setStep('otp');
    }
  }

  async function handleVerifyOtp() {
    if (otp.length !== 6) return;
    setLoading(true);

    // Încercăm direct verificarea cea mai stabilă
    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: otp,
      type: 'email'
    });

    if (error) {
      // Dacă 'email' dă expired, încercăm 'magiclink' imediat (uneori e trimis așa)
      const { error: err2 } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: otp,
        type: 'magiclink'
      });

      if (err2) {
        setLoading(false);
        Alert.alert('Cod Invalid', 'Serverul refuză codul. Mai așteaptă puțin până să ceri altul.');
        return;
      }
    }

    setLoading(false);
    router.replace('/tabs');
  }

  return (
    <KeyboardAvoidingView style={s.container} behavior="padding">
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.header}>
          <View style={s.logoCircle}><Text style={{fontSize: 35}}>🏍️</Text></View>
          <Text style={s.brand}>MOTOSERV</Text>
        </View>

        <View style={s.card}>
          {step === 'login' ? (
            <>
              <Text style={s.cardTitle}>Intră în cont</Text>
              <View style={s.socialRow}>
                <TouchableOpacity style={[s.socialBtn, s.googleBtn]}>
                  <FontAwesome name="google" size={20} color="#EA4335" />
                  <Text style={s.socialTextGoogle}>Google</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.socialBtn, s.appleBtn]}>
                  <FontAwesome name="apple" size={20} color="#fff" />
                  <Text style={s.socialTextApple}>Apple</Text>
                </TouchableOpacity>
              </View>

              <View style={s.divider}><View style={s.line}/><Text style={s.divText}>SAU EMAIL</Text><View style={s.line}/></View>

              <TextInput
                style={s.input}
                placeholder="Email"
                placeholderTextColor="#555"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
              />
              <TouchableOpacity style={s.primaryBtn} onPress={handleSendOtp} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff"/> : <Text style={s.btnText}>Trimite Cod</Text>}
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={s.cardTitle}>Confirmă Codul</Text>
              <TextInput
                style={s.otpInput}
                placeholder="000000"
                placeholderTextColor="#222"
                keyboardType="number-pad"
                maxLength={6}
                value={otp}
                onChangeText={setOtp}
                autoFocus
              />
              <TouchableOpacity style={s.primaryBtn} onPress={handleVerifyOtp} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff"/> : <Text style={s.btnText}>Verifică</Text>}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setStep('login')}><Text style={s.back}>Alt email</Text></TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  content: { flexGrow: 1, padding: 30, justifyContent: 'center' },
  header: { alignItems: 'center', marginBottom: 40 },
  logoCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center', marginBottom: 15, borderWidth: 1, borderColor: '#222' },
  brand: { color: '#fff', fontSize: 30, fontWeight: '900', letterSpacing: 8 },
  card: { backgroundColor: '#0A0A0A', borderRadius: 25, padding: 25, borderWidth: 1, borderColor: '#1A1A1A' },
  cardTitle: { color: '#fff', fontSize: 22, fontWeight: 'bold', textAlign: 'center', marginBottom: 25 },
  socialRow: { flexDirection: 'row', gap: 10, marginBottom: 5 },
  socialBtn: { flex: 1, height: 55, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  googleBtn: { backgroundColor: '#fff' },
  appleBtn: { backgroundColor: '#000', borderWidth: 1, borderColor: '#333' },
  socialTextGoogle: { color: '#000', fontWeight: 'bold' },
  socialTextApple: { color: '#fff', fontWeight: 'bold' },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 25 },
  line: { flex: 1, height: 1, backgroundColor: '#1A1A1A' },
  divText: { color: '#333', fontSize: 10, marginHorizontal: 15, fontWeight: 'bold' },
  input: { backgroundColor: '#111', borderRadius: 12, padding: 18, color: '#fff', fontSize: 16, marginBottom: 15, borderWidth: 1, borderColor: '#222' },
  primaryBtn: { backgroundColor: '#007AFF', padding: 18, borderRadius: 12, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  otpInput: { color: '#fff', fontSize: 48, textAlign: 'center', letterSpacing: 10, fontWeight: 'bold', marginVertical: 20 },
  back: { color: '#555', textAlign: 'center', marginTop: 20 }
});