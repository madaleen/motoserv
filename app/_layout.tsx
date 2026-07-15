import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { TrackingEngine } from '@/lib/tracking-engine';
import { useThemeColors } from '@/constants/theme';

export default function RootLayout() {
  const { setSession, vehicle, setLanguage, setTheme, theme } = useStore();
  const Colors = useThemeColors();

  useEffect(() => {
    if (vehicle) {
      TrackingEngine.init(vehicle.id, vehicle.bluetooth_id || null);
    }

    return () => {
      TrackingEngine.destroy();
    };
  }, [vehicle]);

  useEffect(() => {
    // Restore saved language preference
    AsyncStorage.getItem('motoserv_language').then((savedLang) => {
      if (savedLang) {
        setLanguage(savedLang);
      }
    });

    // Restore saved theme preference
    AsyncStorage.getItem('motoserv_theme').then((savedTheme) => {
      if (savedTheme === 'light' || savedTheme === 'dark') {
        setTheme(savedTheme);
      }
    });

    // Restore session on app start
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    // Keep auth tokens fresh when the app returns to foreground.
    const authStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        supabase.auth.startAutoRefresh();
        supabase.auth.refreshSession().then(({ data: { session } }) => {
          setSession(session);
        });
      } else {
        supabase.auth.stopAutoRefresh();
      }
    });

    supabase.auth.startAutoRefresh();

    // Listen for auth state changes (login, logout, token refresh)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => {
      subscription.unsubscribe();
      authStateSubscription.remove();
      supabase.auth.stopAutoRefresh();
    };
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: Colors.background }}>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="auth" />
        <Stack.Screen name="tabs" />
        <Stack.Screen name="setup/vehicle" />
        <Stack.Screen name="modals/km-update" options={{ presentation: 'modal' }} />
        <Stack.Screen name="modals/receipt" options={{ presentation: 'modal' }} />
        <Stack.Screen name="modals/bluetooth-scan" options={{ presentation: 'modal' }} />
        <Stack.Screen name="modals/book-appointment" options={{ presentation: 'modal' }} />
        <Stack.Screen name="modals/payment" options={{ presentation: 'modal' }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
