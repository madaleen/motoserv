import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { TrackingEngine } from '@/lib/tracking-engine';

export default function RootLayout() {
  const { setSession, vehicle } = useStore();

  useEffect(() => {
    if (vehicle) {
      TrackingEngine.init(vehicle.id, vehicle.bluetooth_id || null);
    }
  }, [vehicle]);

  useEffect(() => {
    // Restore session on app start
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    // Listen for auth state changes (login, logout, token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="auth" />
        <Stack.Screen name="tabs" />
        <Stack.Screen name="setup/vehicle" />
        <Stack.Screen
          name="modals/km-update"
          options={{ presentation: 'modal' }}
        />
        <Stack.Screen
          name="modals/receipt"
          options={{ presentation: 'modal' }}
        />
        <Stack.Screen
          name="modals/bluetooth-scan"
          options={{ presentation: 'modal' }}
        />
        <Stack.Screen
          name="modals/book-appointment"
          options={{ presentation: 'modal' }}
        />
        <Stack.Screen
          name="modals/payment"
          options={{ presentation: 'modal' }}
        />
      </Stack>
    </GestureHandlerRootView>
  );
}
