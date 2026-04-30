import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ActivityIndicator, Alert, ScrollView,
} from 'react-native';
import { useState } from 'react';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import * as AppleAuthentication from 'expo-apple-authentication';
import { makeRedirectUri } from 'expo-auth-session';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Colors, Spacing, Radius, Typography } from '@/constants/theme';

WebBrowser.maybeCompleteAuthSession();

type Step = 'login' | 'otp' | 'admin-code';

export default function AuthScreen() {
  const { setVehicle, setWorkshop } = useStore();
  const [step, setStep] = useState<Step>('login');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [adminCode, setAdminCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [skipCode, setSkipCode] = useState(false);

  // ── Google OAuth ──────────────────────────────────────────────────
  const [, , promptAsync] = Google.useAuthRequest({
    clientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
    redirectUri: makeRedirectUri({ scheme: 'motoserv' }),
  });

  async function handleGoogleLogin() {
    setLoading(true);
    try {
      const result = await promptAsync();
      if (result?.type === 'success') {
        const { authentication } = result;
        const { error } = await supabase.auth.signInWithIdToken({
          provider: 'google',
          token: authentication!.idToken!,
        });
        if (error) throw error;
        await afterLogin();
      }
    } catch (e: any) {
      Alert.alert('Eroare Google', e.message);
    } finally {
      setLoading(false);
    }
  }

  // ── Apple Sign In ─────────────────────────────────────────────────
  async function handleAppleLogin() {
    setLoading(true);
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      if (credential.identityToken) {
        const { error } = await supabase.auth.signInWithIdToken({
          provider: 'apple',
          token: credential.identityToken,
        });
        if (error) throw error;
        await afterLogin();
      }
    } catch (e: any) {
      if (e.code !== 'ERR_REQUEST_CANCELED') {
        Alert.alert('Eroare Apple', e.message);
      }
    } finally {
      setLoading(false);
    }
  }

  // ── Email OTP ─────────────────────────────────────────────────────
  async function sendOtp() {
    if (!email.trim()) return;
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: { shouldCreateUser: true },
      });
      if (error) throw error;
      setStep('otp');
    } catch (e: any) {
      Alert.alert('Eroare', e.message);
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp() {
    if (otp.length !== 6) return;
    setLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: otp,
        type: 'email',
      });
      if (error) throw error;
      await afterLogin();
    } catch (e: any) {
      Alert.alert('Cod invalid', 'Verifică codul și încearcă din nou.');
    } finally {
      setLoading(false);
    }
  }

  // ── Post-login routing ────────────────────────────────────────────
  async function afterLogin() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Check if user has a workshop association
    const { data: uw } = await supabase
      .from('user_workshops')
      .select('workshop_id, workshops(*)')
      .eq('user_id', user.id)
      .limit(1)
      .single();

    if (!uw) {
      // New user — ask for workshop code
      setStep('admin-code');
      return;
    }

    const workshop = (uw as any).workshops;
    setWorkshop(workshop);

    // Check if user has a vehicle
    const { data: vehicle } = await supabase
      .from('vehicles')
      .select('*')
      .eq('user_id', user.id)
      .limit(1)
      .single();

    if (!vehicle) {
      router.replace('/setup/vehicle');
    } else {
      setVehicle(vehicle);
      router.replace('/tabs');
    }
  }

  // ── Admin code ────────────────────────────────────────────────────
  async function verifyAdminCode() {
    if (adminCode.length < 3) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('workshops')
        .select('*')
        .eq('admin_code', adminCode.toUpperCase())
        .single();

      if (error || !data) {
        Alert.alert('Cod invalid', 'Codul de acces nu a fost găsit.');
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();
      await supabase.from('user_workshops').upsert({
        user_id: user!.id,
        workshop_id: data.id,
        role: 'client',
      });

      setWorkshop(data);
      router.replace('/setup/vehicle');
    } catch (e: any) {
      Alert.alert('Eroare', e.message);
    } finally {
      setLoading(false);
    }
  }

  // ── Render ────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView
      style={s.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={s.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Logo */}
        <View style={s.logoWrap}>
          <View style={s.logoRing}>
            <View style={s.logoInner}>
              <Text style={s.logoEmoji}>🏍️</Text>
            </View>
          </View>
          <Text style={s.brand}>MOTOSERV</Text>
          <Text style={s.tagline}>MOTORCYCLE SERVICE PLATFORM</Text>
        </View>

        {/* Step: Login */}
        {step === 'login' && (
          <View style={s.card}>
            <Text style={s.cardTitle}>Intră în cont</Text>
            <Text style={s.cardSub}>
              Gestionează programările și istoricul service-ului tău moto.
            </Text>

            <TouchableOpacity
              style={[s.socialBtn, loading && s.btnDisabled]}
              onPress={handleGoogleLogin}
              disabled={loading}
            >
              {loading
                ? <ActivityIndicator color={Colors.text} size="small" />
                : (
                  <View style={s.socialBtnInner}>
                    <Text style={s.socialIcon}>G</Text>
                    <Text style={s.socialBtnText}>Continuă cu Google</Text>
                  </View>
                )
              }
            </TouchableOpacity>

            {Platform.OS === 'ios' && (
              <TouchableOpacity
                style={[s.socialBtn, loading && s.btnDisabled]}
                onPress={handleAppleLogin}
                disabled={loading}
              >
                <View style={s.socialBtnInner}>
                  <Text style={s.socialIcon}>🍎</Text>
                  <Text style={s.socialBtnText}>Continuă cu Apple</Text>
                </View>
              </TouchableOpacity>
            )}

            <View style={s.divider}>
              <View style={s.dividerLine} />
              <Text style={s.dividerText}>sau prin email</Text>
              <View style={s.dividerLine} />
            </View>

            <TextInput
              style={s.input}
              placeholder="adresa@email.com"
              placeholderTextColor={Colors.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TouchableOpacity
              style={[s.primaryBtn, loading && s.btnDisabled]}
              onPress={sendOtp}
              disabled={loading}
            >
              {loading
                ? <ActivityIndicator color="#fff" />
                : <Text style={s.primaryBtnText}>Trimite cod pe email</Text>}
            </TouchableOpacity>
          </View>
        )}

        {/* Step: OTP */}
        {step === 'otp' && (
          <View style={s.card}>
            <View style={s.stepIconWrap}>
              <Text style={s.stepIcon}>✉️</Text>
            </View>
            <Text style={s.cardTitle}>Verifică emailul</Text>
            <Text style={s.cardSub}>
              Am trimis un cod de 6 cifre la{'\n'}{email}
            </Text>
            <TextInput
              style={[s.input, s.otpInput]}
              placeholder="000000"
              placeholderTextColor={Colors.textMuted}
              value={otp}
              onChangeText={setOtp}
              keyboardType="number-pad"
              maxLength={6}
              autoFocus
            />
            <TouchableOpacity
              style={[s.primaryBtn, (loading || otp.length < 6) && s.btnDisabled]}
              onPress={verifyOtp}
              disabled={loading || otp.length < 6}
            >
              {loading
                ? <ActivityIndicator color="#fff" />
                : <Text style={s.primaryBtnText}>Verifică codul →</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { setOtp(''); setStep('login'); }}>
              <Text style={s.backLink}>← Înapoi la login</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Step: Admin Code */}
        {step === 'admin-code' && (
          <View style={s.card}>
            <View style={s.stepIconWrap}>
              <Text style={s.stepIcon}>🔑</Text>
            </View>
            <Text style={s.cardTitle}>Cod de acces service</Text>
            <Text style={s.cardSub}>
              Introdu codul de acces primit de la service-ul tău.
              Codul se găsește pe documentele de la service.
            </Text>
            <TextInput
              style={[s.input, s.codeInput]}
              placeholder="ABC123"
              placeholderTextColor={Colors.textMuted}
              value={adminCode}
              onChangeText={(t) => setAdminCode(t.toUpperCase())}
              autoCapitalize="characters"
              maxLength={6}
              autoFocus
            />
            <TouchableOpacity
              style={[s.primaryBtn, (loading || adminCode.length < 3) && s.btnDisabled]}
              onPress={verifyAdminCode}
              disabled={loading || adminCode.length < 3}
            >
              {loading
                ? <ActivityIndicator color="#fff" />
                : <Text style={s.primaryBtnText}>Activează contul</Text>}
            </TouchableOpacity>
            <TouchableOpacity
              style={s.secondaryBtn}
              onPress={() => router.replace('/setup/vehicle')}
            >
              <Text style={s.secondaryBtnText}>Nu am un cod — continuă fără service</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Footer */}
        <Text style={s.footerText}>
          Prin continuare accepți{' '}
          <Text style={s.footerLink}>Termenii și Condițiile</Text>
          {' '}și{' '}
          <Text style={s.footerLink}>Politica de Confidențialitate</Text>.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    paddingBottom: 40,
  },
  logoWrap: { alignItems: 'center', marginBottom: 36 },
  logoRing: {
    width: 80, height: 80, borderRadius: 40,
    borderWidth: 1.5, borderColor: Colors.blue,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 16,
    backgroundColor: Colors.blueDark,
  },
  logoInner: {
    width: 60, height: 60, borderRadius: 30,
    alignItems: 'center', justifyContent: 'center',
  },
  logoEmoji: { fontSize: 30 },
  brand: {
    color: Colors.text, fontSize: 22,
    fontWeight: '800', letterSpacing: 4, marginBottom: 4,
  },
  tagline: {
    color: Colors.textMuted, fontSize: 9,
    letterSpacing: 2, fontWeight: '500',
  },

  card: {
    width: '100%', backgroundColor: Colors.surface,
    borderRadius: Radius.lg, padding: Spacing.xl,
    borderWidth: 0.5, borderColor: Colors.border,
    marginBottom: Spacing.xl,
  },
  stepIconWrap: { alignItems: 'center', marginBottom: 12 },
  stepIcon: { fontSize: 32 },
  cardTitle: { ...Typography.h2, marginBottom: 6, textAlign: 'center' },
  cardSub: {
    ...Typography.body, color: Colors.textSecondary,
    marginBottom: 20, lineHeight: 20, textAlign: 'center',
  },

  socialBtn: {
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 0.5, borderColor: Colors.border,
    borderRadius: Radius.sm, padding: 14,
    alignItems: 'center', marginBottom: 10,
  },
  socialBtnInner: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  socialIcon: { fontSize: 16, fontWeight: '700', color: Colors.text },
  socialBtnText: { color: Colors.text, fontSize: 14, fontWeight: '500' },

  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 16 },
  dividerLine: { flex: 1, height: 0.5, backgroundColor: Colors.border },
  dividerText: { ...Typography.caption, marginHorizontal: 10 },

  input: {
    backgroundColor: Colors.background,
    borderWidth: 0.5, borderColor: Colors.border,
    borderRadius: Radius.sm, padding: 14,
    color: Colors.text, fontSize: 15, marginBottom: 12,
  },
  otpInput: {
    textAlign: 'center', fontSize: 26, fontWeight: '700',
    letterSpacing: 12, height: 64,
  },
  codeInput: {
    textAlign: 'center', fontSize: 24, fontWeight: '700',
    letterSpacing: 8, height: 60,
  },

  primaryBtn: {
    backgroundColor: Colors.blue,
    borderRadius: Radius.sm, padding: 15,
    alignItems: 'center', marginBottom: 10,
  },
  btnDisabled: { opacity: 0.45 },
  primaryBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },

  secondaryBtn: {
    borderWidth: 0.5, borderColor: Colors.border,
    borderRadius: Radius.sm, padding: 13,
    alignItems: 'center', marginBottom: 4,
  },
  secondaryBtnText: { color: Colors.textSecondary, fontSize: 12 },

  backLink: {
    color: Colors.textSecondary, textAlign: 'center',
    marginTop: 10, fontSize: 13, padding: 4,
  },

  footerText: {
    color: Colors.textMuted, fontSize: 10,
    textAlign: 'center', lineHeight: 16,
  },
  footerLink: { color: Colors.blue, textDecorationLine: 'underline' },
});
