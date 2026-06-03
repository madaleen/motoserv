import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Animated,
} from 'react-native';
import { useEffect, useState, useRef } from 'react';
import { router } from 'expo-router';
import { supabase, Appointment, Vehicle } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Colors, Spacing, Radius, Typography } from '@/constants/theme';
import { KmBar } from '@/components/KmBar';
import { TrackingEngine } from '@/lib/tracking-engine';
import { useTranslation } from '@/i18n';

export default function HomeScreen() {
  const { t, language } = useTranslation();
  const { vehicle, workshop, currentKm, isRideActive, rideDistanceKm, bluetoothConnected } =
    useStore();
  const [nextAppt, setNextAppt] = useState<Appointment | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Pulsing animation for active ride dot
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isRideActive) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 0.3, duration: 800, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        ]),
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isRideActive]);

  useEffect(() => {
    fetchNextAppointment();
  }, [vehicle]);

  async function fetchNextAppointment() {
    if (!vehicle) return;
    const { data } = await supabase
      .from('appointments')
      .select('*')
      .eq('vehicle_id', vehicle.id)
      .in('status', ['pending', 'confirmed'])
      .gte('scheduled_at', new Date().toISOString())
      .order('scheduled_at', { ascending: true })
      .limit(1)
      .single();
    setNextAppt(data);
  }

  async function onRefresh() {
    setRefreshing(true);
    await fetchNextAppointment();
    setRefreshing(false);
  }

  const SERVICE_INTERVAL = 6000;
  const lastServiceKm = currentKm - (currentKm % SERVICE_INTERVAL || SERVICE_INTERVAL);
  const nextServiceKm = lastServiceKm + SERVICE_INTERVAL;
  const kmLeft = nextServiceKm - currentKm;

  const needsCalibration =
    vehicle && (!vehicle.last_calibrated_km || currentKm - vehicle.last_calibrated_km > 500);

  async function calibrate() {
    if (!vehicle) return;
    const { error } = await supabase
      .from('vehicles')
      .update({
        last_calibrated_km: currentKm,
        last_calibrated_at: new Date().toISOString(),
      })
      .eq('id', vehicle.id);

    if (!error) {
      // Update local state if needed
      onRefresh();
    }
  }

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={s.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.blue} />
      }
    >
      {/* Header */}
      <View style={s.header}>
        <Text style={s.headerSub}>MOTOSERV</Text>
        <Text style={s.headerTitle}>{workshop?.name ?? t('dashboard')}</Text>
      </View>

      {/* Ride status */}
      {vehicle?.bluetooth_id && (
        <View style={[s.rideCard, isRideActive && s.rideCardActive]}>
          <View style={s.rideLeft}>
            <Animated.View
              style={[
                s.rideDot,
                isRideActive ? s.rideDotActive : s.rideDotIdle,
                isRideActive && { opacity: pulseAnim },
              ]}
            />
            <View>
              <Text style={[s.rideTitle, isRideActive && { color: Colors.success }]}>
                {isRideActive
                  ? t('rideActive')
                  : bluetoothConnected
                    ? t('rideConnected')
                    : t('rideMonitoring')}
              </Text>
              <Text style={s.rideSub}>
                {isRideActive
                  ? `${rideDistanceKm.toFixed(1)} ${t('rideKmDone')}`
                  : t('rideSearching')}
              </Text>
            </View>
          </View>
          {isRideActive && (
            <TouchableOpacity style={s.rideStopBtn} onPress={() => TrackingEngine.forceStop()}>
              <Text style={s.rideStopText}>{t('rideStop')}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Calibration Alert */}
      {needsCalibration && (
        <View style={s.calibAlert}>
          <View style={{ flex: 1 }}>
            <Text style={s.calibTitle}>{t('checkDashboard')}</Text>
            <Text style={s.calibSub}>
              {t('checkDashboardDesc', { km: currentKm.toLocaleString(language) })}
            </Text>
          </View>
          <View style={s.calibActions}>
            <TouchableOpacity style={s.calibBtnNo} onPress={() => router.push('/modals/km-update')}>
              <Text style={s.calibBtnNoText}>{t('no')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.calibBtnYes} onPress={calibrate}>
              <Text style={s.calibBtnYesText}>{t('yes')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Bike card */}
      <View style={s.bikeCard}>
        <View style={s.bikeTop}>
          <View>
            <Text style={s.bikeName}>
              {vehicle ? `${vehicle.make} ${vehicle.model}` : t('noBike')}
            </Text>
            <Text style={s.bikeYear}>{vehicle ? `${vehicle.year}` : '—'}</Text>
            <Text style={s.bikeVin}>VIN: {vehicle?.vin ?? '—'}</Text>
          </View>
          <View style={s.activeBadge}>
            <Text style={s.activeBadgeText}>ACTIV</Text>
          </View>
        </View>

        {/* KM stats row */}
        <View style={s.statsRow}>
          <View style={s.stat}>
            <Text style={s.statVal}>{currentKm.toLocaleString(language)}</Text>
            <Text style={s.statLbl}>{t('kmTotal')}</Text>
          </View>
          <View style={s.statDivider} />
          <View style={s.stat}>
            <Text style={s.statVal}>{kmLeft.toLocaleString(language)}</Text>
            <Text style={s.statLbl}>{t('kmToService')}</Text>
          </View>
          <View style={s.statDivider} />
          <View style={s.stat}>
            <Text style={s.statVal}>{nextServiceKm.toLocaleString(language)}</Text>
            <Text style={s.statLbl}>{t('nextService')}</Text>
          </View>
        </View>
      </View>

      {/* KM progress bar */}
      <KmBar
        currentKm={currentKm}
        lastServiceKm={lastServiceKm}
        nextServiceKm={nextServiceKm}
        onUpdatePress={() => router.push('/modals/km-update')}
      />

      {/* Next appointment */}
      {nextAppt ? (
        <TouchableOpacity
          style={s.apptCard}
          onPress={() => router.push('/modals/book-appointment')}
        >
          <Text style={s.apptLabel}>{t('nextAppointment')}</Text>
          <Text style={s.apptTitle}>{nextAppt.service_type}</Text>
          <Text style={s.apptDate}>
            {new Date(nextAppt.scheduled_at).toLocaleDateString(language, {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
            {' · '}
            {new Date(nextAppt.scheduled_at).toLocaleTimeString(language, {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity style={s.bookBtn} onPress={() => router.push('/modals/book-appointment')}>
          <Text style={s.bookBtnText}>{t('bookService')}</Text>
        </TouchableOpacity>
      )}

      {/* Quick actions */}
      <Text style={s.sectionTitle}>{t('quickActions')}</Text>
      <View style={s.quickGrid}>
        <TouchableOpacity style={s.quickBtn} onPress={() => router.push('/tabs/history')}>
          <Text style={s.quickBtnTitle}>{t('serviceHistory')}</Text>
          <Text style={s.quickBtnSub}>{t('serviceHistoryDesc')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.quickBtn} onPress={() => router.push('/tabs/parts')}>
          <Text style={s.quickBtnTitle}>{t('partsStatus')}</Text>
          <Text style={s.quickBtnSub}>{t('partsStatusDesc')}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { backgroundColor: Colors.background, flex: 1 },
  content: { paddingBottom: 40 },
  header: {
    backgroundColor: '#111',
    paddingBottom: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    paddingTop: 60,
  },
  headerSub: { ...Typography.label, color: Colors.blue, marginBottom: 2 },
  headerTitle: { ...Typography.h2 },

  // Ride status card
  rideCard: {
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    borderWidth: 0.5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    padding: Spacing.md,
  },
  rideCardActive: {
    backgroundColor: Colors.successBg,
    borderColor: '#1a5c35',
  },
  rideLeft: { alignItems: 'center', flexDirection: 'row', flex: 1, gap: 10 },
  rideDot: { borderRadius: 5, height: 10, width: 10 },
  rideDotActive: { backgroundColor: Colors.success },
  rideDotIdle: { backgroundColor: Colors.textMuted },
  rideTitle: { color: Colors.textSecondary, fontSize: 12, fontWeight: '600' },
  rideSub: { color: Colors.textMuted, fontSize: 10, marginTop: 1 },
  rideStopBtn: {
    backgroundColor: '#3a1f1f',
    borderColor: '#7f1f1f',
    borderRadius: Radius.sm,
    borderWidth: 0.5,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  rideStopText: { color: Colors.urgent, fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },

  bikeCard: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    borderWidth: 0.5,
    margin: Spacing.lg,
    padding: Spacing.lg,
  },
  calibAlert: {
    alignItems: 'center',
    backgroundColor: Colors.blueDark,
    borderColor: Colors.blueBorder,
    borderRadius: Radius.md,
    borderWidth: 0.5,
    flexDirection: 'row',
    gap: 12,
    margin: Spacing.lg,
    marginBottom: 0,
    padding: 12,
  },
  calibTitle: { color: Colors.blue, fontSize: 13, fontWeight: '700' },
  calibSub: { color: '#fff', fontSize: 11, marginTop: 2, opacity: 0.8 },
  calibActions: { flexDirection: 'row', gap: 8 },
  calibBtnNo: {
    borderColor: Colors.blueBorder,
    borderRadius: 6,
    borderWidth: 0.5,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  calibBtnNoText: { color: Colors.blue, fontSize: 11, fontWeight: '600' },
  calibBtnYes: {
    backgroundColor: Colors.blue,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  calibBtnYesText: { color: '#fff', fontSize: 11, fontWeight: '600' },

  bikeTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.lg },
  bikeName: { ...Typography.h3 },
  bikeYear: { color: Colors.blue, fontSize: 11, fontWeight: '500', marginTop: 2 },
  bikeVin: { color: Colors.textMuted, fontSize: 9, letterSpacing: 1, marginTop: 2 },
  activeBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.blueDark,
    borderColor: Colors.blueBorder,
    borderRadius: 6,
    borderWidth: 0.5,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  activeBadgeText: { color: Colors.blue, fontSize: 9, fontWeight: '700', letterSpacing: 0.8 },
  statsRow: { alignItems: 'center', flexDirection: 'row' },
  stat: { alignItems: 'center', flex: 1 },
  statVal: { color: Colors.text, fontSize: 14, fontWeight: '600' },
  statLbl: {
    color: Colors.textMuted,
    fontSize: 8,
    letterSpacing: 0.5,
    marginTop: 2,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  statDivider: { backgroundColor: Colors.border, height: 32, width: 0.5 },

  apptCard: {
    backgroundColor: Colors.blueDark,
    borderColor: Colors.blueBorder,
    borderRadius: Radius.md,
    borderWidth: 0.5,
    marginBottom: Spacing.lg,
    marginHorizontal: Spacing.lg,
    padding: Spacing.md,
  },
  apptLabel: { ...Typography.label, color: Colors.blue, marginBottom: 4 },
  apptTitle: { ...Typography.body, fontWeight: '600' },
  apptDate: { color: Colors.blue, fontSize: 11, marginTop: 3, opacity: 0.8 },

  bookBtn: {
    alignItems: 'center',
    backgroundColor: Colors.blue,
    borderRadius: Radius.sm,
    marginBottom: Spacing.lg,
    marginHorizontal: Spacing.lg,
    padding: 14,
  },
  bookBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },

  sectionTitle: { ...Typography.label, marginBottom: 10, marginHorizontal: Spacing.lg },
  quickGrid: {
    flexDirection: 'row',
    gap: 10,
    marginHorizontal: Spacing.lg,
  },
  quickBtn: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    borderWidth: 0.5,
    flex: 1,
    padding: Spacing.md,
  },
  quickBtnTitle: { color: Colors.text, fontSize: 12, fontWeight: '500' },
  quickBtnSub: { color: Colors.textMuted, fontSize: 10, marginTop: 3 },
});
