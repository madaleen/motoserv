import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  ImageBackground,
  Dimensions,
  StatusBar,
} from 'react-native';
import { useState, useEffect } from 'react';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { FontAwesome, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import * as AppleAuthentication from 'expo-apple-authentication';
import { makeRedirectUri } from 'expo-auth-session';
import { useTranslation } from '@/i18n';

WebBrowser.maybeCompleteAuthSession();

const { width, height } = Dimensions.get('window');

export default function AuthScreen() {
  const { t } = useTranslation();
  const [step, setStep] = useState<'email' | 'method' | 'otp' | 'password'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [authMode, setAuthMode] = useState<'signup' | 'magiclink'>('magiclink');

  // Funcție pentru Google Login
  async function handleGoogleLogin() {
    setLoading(true);
    try {
      const redirectUri = makeRedirectUri({
        scheme: 'motoserv',
      });

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUri,
          skipBrowserRedirect: true,
        },
      });

      if (error) throw error;

      const res = await WebBrowser.openAuthSessionAsync(data.url, redirectUri);

      if (res.type === 'success' && res.url) {
        const { params, errorCode } = extractParamsFromUrl(res.url);
        if (errorCode) throw new Error(errorCode);

        const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
          access_token: params.access_token,
          refresh_token: params.refresh_token,
        });

        if (sessionError) throw sessionError;
        router.replace('/tabs');
      }
    } catch (e: any) {
      Alert.alert(t('authGoogleError'), e.message);
    } finally {
      setLoading(false);
    }
  }

  // Helper pentru a extrage parametrii din URL-ul de redirect
  function extractParamsFromUrl(url: string) {
    const params: any = {};
    const queryString = url.split('#')[1] || url.split('?')[1];
    if (queryString) {
      queryString.split('&').forEach((pair) => {
        const [key, value] = pair.split('=');
        params[key] = value;
      });
    }
    return { params, errorCode: params.error_description };
  }

  // Funcție pentru Apple Login
  async function handleAppleLogin() {
    try {
      setLoading(true);
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      if (credential.identityToken) {
        const { data, error } = await supabase.auth.signInWithIdToken({
          provider: 'apple',
          token: credential.identityToken,
        });
        if (error) throw error;
        router.replace('/tabs');
      }
    } catch (e: any) {
      if (e.code === 'ERR_REQUEST_CANCELED') {
        // User a anulat
      } else {
        Alert.alert(t('authAppleError'), e.message);
      }
    } finally {
      setLoading(false);
    }
  }

  // Pasul 1: Verificăm email-ul și trecem la alegerea metodei
  async function handleEmailNext() {
    if (!email.trim() || !email.includes('@')) {
      Alert.alert(t('authInvalidEmail'), t('authInvalidEmailDesc'));
      return;
    }
    setLoading(true);
    const emailClean = email.trim().toLowerCase();

    // Detectăm dacă userul există pentru a ști ce tip de OTP să folosim ulterior
    const { error: checkError } = await supabase.auth.signInWithPassword({
      email: emailClean,
      password: 'check-user-existence-12345',
    });

    const exists = checkError?.message?.includes('Invalid login credentials');
    setAuthMode(exists ? 'magiclink' : 'signup');

    setLoading(false);
    setStep('method');
  }

  // Pasul 2a: Trimitem codul OTP
  async function handleSendOtp() {
    setLoading(true);
    const emailClean = email.trim().toLowerCase();

    const { error } = await supabase.auth.signInWithOtp({
      email: emailClean,
      options: { shouldCreateUser: authMode === 'signup' },
    });

    setLoading(false);
    if (error) {
      Alert.alert(t('error'), error.message);
    } else {
      setStep('otp');
    }
  }

  // Pasul 2b: Logare cu Parolă
  async function handlePasswordLogin() {
    if (!password) return;
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password: password,
    });
    setLoading(false);
    if (error) {
      Alert.alert(t('error'), t('authIncorrectPassword'));
    } else {
      router.replace('/tabs');
    }
  }

  // Pasul 3: Verificare OTP
  async function handleVerifyOtp() {
    if (otp.length !== 6) return;
    setLoading(true);

    const emailClean = email.trim().toLowerCase();
    const tokenClean = otp.trim();

    // Încercăm ordinea care are cele mai mari șanse de succes
    const types: any[] = [authMode, 'email', authMode === 'signup' ? 'magiclink' : 'signup'];

    for (const t of types) {
      const { data, error } = await supabase.auth.verifyOtp({
        email: emailClean,
        token: tokenClean,
        type: t,
      });

      if (!error && data?.session) {
        setLoading(false);
        router.replace('/tabs');
        return;
      }
    }

    setLoading(false);
    Alert.alert(t('authInvalidOtp'), t('authInvalidOtpDesc'));
  }

  return (
    <View style={s.container}>
      <StatusBar barStyle="light-content" />
      <ImageBackground
        source={{
          uri: 'https://images.unsplash.com/photo-1558981403-c5f91cbba527?auto=format&fit=crop&q=80&w=1000',
        }}
        style={s.bgImage}
        blurRadius={3}
      >
        <LinearGradient colors={['rgba(0,0,0,0.1)', 'rgba(0,0,0,0.85)', '#000']} style={s.gradient}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={s.content}
          >
            <View style={s.header}>
              <View style={s.logoCircle}>
                <Ionicons name="speedometer-outline" size={40} color="#fff" />
              </View>
              <Text style={s.brand}>MOTOSERV</Text>
              <Text style={s.tagline}>{t('authTagline')}</Text>
            </View>

            <View style={s.card}>
              {step === 'email' && (
                <View>
                  <Text style={s.cardTitle}>{t('authWelcome')}</Text>
                  <Text style={s.cardDesc}>{t('authEmailPrompt')}</Text>
                  <TextInput
                    style={s.input}
                    placeholder="email@exemplu.com"
                    placeholderTextColor="rgba(255,255,255,0.4)"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                  <TouchableOpacity
                    style={s.primaryBtn}
                    onPress={handleEmailNext}
                    disabled={loading}
                  >
                    {loading ? (
                      <ActivityIndicator color="#000" />
                    ) : (
                      <>
                        <Text style={s.btnText}>{t('authContinue')}</Text>
                        <Ionicons
                          name="arrow-forward"
                          size={18}
                          color="#000"
                          style={{ marginLeft: 8 }}
                        />
                      </>
                    )}
                  </TouchableOpacity>

                  <View style={s.divider}>
                    <View style={s.line} />
                    <Text style={s.divText}>{t('authOrSocial').toUpperCase()}</Text>
                    <View style={s.line} />
                  </View>

                  <View style={s.socialRow}>
                    <TouchableOpacity
                      style={s.socialBtn}
                      onPress={handleGoogleLogin}
                      disabled={loading}
                    >
                      <FontAwesome name="google" size={20} color="#fff" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={s.socialBtn}
                      onPress={handleAppleLogin}
                      disabled={loading}
                    >
                      <FontAwesome name="apple" size={22} color="#fff" />
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {step === 'method' && (
                <View>
                  <TouchableOpacity style={s.backBtn} onPress={() => setStep('email')}>
                    <Ionicons name="arrow-back" size={20} color="#fff" />
                  </TouchableOpacity>
                  <Text style={s.cardTitle}>{t('authChooseMethod')}</Text>
                  <Text style={s.cardDesc}>{t('authChooseMethodDesc', { email })}</Text>

                  <TouchableOpacity style={s.methodOption} onPress={handleSendOtp}>
                    <View style={s.methodIcon}>
                      <Ionicons name="mail-outline" size={24} color="#fff" />
                    </View>
                    <View>
                      <Text style={s.methodTitle}>{t('authMethodOtp')}</Text>
                      <Text style={s.methodSub}>{t('authMethodOtpDesc')}</Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity style={s.methodOption} onPress={() => setStep('password')}>
                    <View style={s.methodIcon}>
                      <Ionicons name="lock-closed-outline" size={24} color="#fff" />
                    </View>
                    <View>
                      <Text style={s.methodTitle}>{t('authMethodPassword')}</Text>
                      <Text style={s.methodSub}>{t('authMethodPasswordDesc')}</Text>
                    </View>
                  </TouchableOpacity>
                </View>
              )}

              {step === 'otp' && (
                <View>
                  <TouchableOpacity style={s.backBtn} onPress={() => setStep('method')}>
                    <Ionicons name="arrow-back" size={20} color="#fff" />
                  </TouchableOpacity>
                  <Text style={s.cardTitle}>{t('authVerifyOtp')}</Text>
                  <Text style={s.cardDesc}>{t('authVerifyOtpDesc')}</Text>
                  <TextInput
                    style={[s.input, s.otpInput]}
                    placeholder="000000"
                    placeholderTextColor="rgba(255,255,255,0.4)"
                    value={otp}
                    onChangeText={setOtp}
                    keyboardType="number-pad"
                    maxLength={6}
                  />
                  <TouchableOpacity
                    style={s.primaryBtn}
                    onPress={handleVerifyOtp}
                    disabled={loading}
                  >
                    {loading ? (
                      <ActivityIndicator color="#000" />
                    ) : (
                      <Text style={s.btnText}>{t('authVerifyBtn')}</Text>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity style={s.resendBtn} onPress={handleSendOtp}>
                    <Text style={s.resendText}>{t('authResendOtp')}</Text>
                  </TouchableOpacity>
                </View>
              )}

              {step === 'password' && (
                <View>
                  <TouchableOpacity style={s.backBtn} onPress={() => setStep('method')}>
                    <Ionicons name="arrow-back" size={20} color="#fff" />
                  </TouchableOpacity>
                  <Text style={s.cardTitle}>{t('authMethodPassword')}</Text>
                  <Text style={s.cardDesc}>{t('authPasswordDesc', { email })}</Text>
                  <TextInput
                    style={s.input}
                    placeholder="••••••••"
                    placeholderTextColor="rgba(255,255,255,0.4)"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                  />
                  <TouchableOpacity
                    style={s.primaryBtn}
                    onPress={handlePasswordLogin}
                    disabled={loading}
                  >
                    {loading ? (
                      <ActivityIndicator color="#000" />
                    ) : (
                      <Text style={s.btnText}>{t('authLoginBtn')}</Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </KeyboardAvoidingView>
        </LinearGradient>
      </ImageBackground>
    </View>
  );
}

const s = StyleSheet.create({
  backBtn: { alignSelf: 'flex-start', marginBottom: 16 },
  bgImage: { flex: 1, height: '100%', width: '100%' },
  brand: { color: '#fff', fontSize: 32, fontWeight: '900', letterSpacing: 4, marginTop: 16 },
  btnText: { color: '#000', fontSize: 16, fontWeight: '700' },
  card: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 32,
    borderWidth: 1,
    padding: 32,
  },
  cardDesc: { color: 'rgba(255,255,255,0.5)', fontSize: 14, marginBottom: 24, marginTop: 8 },
  cardTitle: { color: '#fff', fontSize: 24, fontWeight: '700' },
  container: { backgroundColor: '#000', flex: 1 },
  content: { flex: 1, justifyContent: 'center', padding: 24 },
  divText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 12,
    fontWeight: '700',
    marginHorizontal: 16,
  },
  divider: { alignItems: 'center', flexDirection: 'row', marginVertical: 24 },
  gradient: { flex: 1 },
  header: { alignItems: 'center', marginBottom: 40 },
  input: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    borderWidth: 1,
    color: '#fff',
    fontSize: 16,
    height: 56,
    marginBottom: 16,
    paddingHorizontal: 20,
  },
  line: { backgroundColor: 'rgba(255,255,255,0.1)', flex: 1, height: 1 },
  logoCircle: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderColor: 'rgba(255,255,255,0.3)',
    borderRadius: 40,
    borderWidth: 1,
    height: 80,
    justifyContent: 'center',
    width: 80,
  },
  methodIcon: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    height: 48,
    justifyContent: 'center',
    marginRight: 16,
    width: 48,
  },
  methodOption: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    marginBottom: 12,
    padding: 16,
  },
  methodSub: { color: 'rgba(255,255,255,0.4)', fontSize: 12, marginTop: 2 },
  methodTitle: { color: '#fff', fontSize: 16, fontWeight: '600' },
  otpInput: { fontSize: 24, fontWeight: 'bold', letterSpacing: 10, textAlign: 'center' },
  primaryBtn: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 16,
    elevation: 5,
    flexDirection: 'row',
    height: 56,
    justifyContent: 'center',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  resendBtn: { alignItems: 'center', marginTop: 24 },
  resendText: { color: 'rgba(255,255,255,0.5)', fontSize: 13 },
  socialBtn: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 30,
    borderWidth: 1,
    height: 60,
    justifyContent: 'center',
    width: 60,
  },
  socialRow: { flexDirection: 'row', gap: 16, justifyContent: 'center' },
  tagline: { color: 'rgba(255,255,255,0.6)', fontSize: 14, marginTop: 4 },
});
