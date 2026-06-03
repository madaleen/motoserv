import { useEffect, useRef } from 'react';
import { AppState, AppStateStatus, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';

const KM_REMINDER_KEY = 'km_reminder_last_shown';
const INTERVAL_DAYS = 14;

export function useKmReminder(enabled = true) {
  const appState = useRef(AppState.currentState);

  useEffect(() => {
    if (!enabled) return;

    // Check on mount
    checkAndShowReminder();

    // Check when app comes back to foreground
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (appState.current.match(/inactive|background/) && nextState === 'active') {
        checkAndShowReminder();
      }
      appState.current = nextState;
    });

    return () => sub.remove();
  }, [enabled]);

  async function checkAndShowReminder() {
    try {
      const raw = await AsyncStorage.getItem(KM_REMINDER_KEY);
      const lastShown = raw ? new Date(raw) : null;
      const now = new Date();

      if (!lastShown) {
        // First time — show after 14 days from install
        await AsyncStorage.setItem(KM_REMINDER_KEY, now.toISOString());
        return;
      }

      const daysSince = (now.getTime() - lastShown.getTime()) / (1000 * 60 * 60 * 24);

      if (daysSince >= INTERVAL_DAYS) {
        await AsyncStorage.setItem(KM_REMINDER_KEY, now.toISOString());
        showReminder();
      }
    } catch (e) {
      // Fail silently
    }
  }

  function showReminder() {
    Alert.alert(
      'Actualizează km 🏍️',
      `Au trecut ${INTERVAL_DAYS} zile de la ultima actualizare.\nCâți km are motocicleta acum?`,
      [
        {
          text: 'Actualizează',
          onPress: () => router.push('/modals/km-update'),
        },
        {
          text: 'Mai târziu',
          style: 'cancel',
        },
      ],
    );
  }
}
