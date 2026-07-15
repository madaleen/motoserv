import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Image,
  Dimensions,
  Animated as RNAnimated,
} from 'react-native';
import { useEffect, useState, useRef, useMemo } from 'react';
import { router } from 'expo-router';
import { supabase, Appointment } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Spacing, Typography, useThemeColors } from '@/constants/theme';
import { TrackingEngine } from '@/lib/tracking-engine';
import { useTranslation } from '@/i18n';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { AnimatedButton } from '@/components/AnimatedButton';

const { width } = Dimensions.get('window');
const HERO_IMAGE = require('@/assets/motorcycle-hero.png');

export default function HomeScreen() {
  const { t, language } = useTranslation();
  const Colors = useThemeColors();
  const s = useMemo(() => getStyles(Colors), [Colors]);
  const { vehicle, workshop, currentKm, isRideActive, rideDistanceKm, bluetoothConnected } =
    useStore();
  const [nextAppt, setNextAppt] = useState<Appointment | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Pulsing animation for active ride dot
  const pulseAnim = useRef(new RNAnimated.Value(1)).current;

  useEffect(() => {
    if (isRideActive) {
      const pulse = RNAnimated.loop(
        RNAnimated.sequence([
          RNAnimated.timing(pulseAnim, { toValue: 0.3, duration: 800, useNativeDriver: true }),
          RNAnimated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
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
  const serviceProgress = Math.min(100, Math.round(((currentKm - lastServiceKm) / SERVICE_INTERVAL) * 100));
  const isServiceUrgent = kmLeft <= 500;
  const isServiceWarning = kmLeft <= 1500;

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
    if (!error) onRefresh();
  }

  const statusText = isRideActive
    ? t('rideActive')
    : bluetoothConnected
      ? t('rideConnected')
      : vehicle
        ? 'Parked'
        : t('noBike');

  const statusColor = isRideActive
    ? Colors.success
    : bluetoothConnected
      ? Colors.blue
      : Colors.textMuted;

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={s.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.blue} />
      }
    >
      {/* ─── HERO SECTION ─── */}
      <Animated.View entering={FadeInDown.duration(700)}>
        <View style={s.heroSection}>
          {/* Vehicle name */}
          <Text style={s.vehicleName}>
            {vehicle ? `${vehicle.make} ${vehicle.model}` : t('noBike')}
          </Text>

          {/* KM + Status */}
          <View style={s.heroStatsRow}>
            <View style={s.kmDisplay}>
              <Text style={s.kmNumber}>{currentKm.toLocaleString(language)}</Text>
              <Text style={s.kmUnit}>km</Text>
            </View>
          </View>

          {/* Status indicator */}
          <View style={s.statusRow}>
            <RNAnimated.View
              style={[
                s.statusDot,
                { backgroundColor: statusColor },
                isRideActive && { opacity: pulseAnim },
              ]}
            />
            <Text style={[s.statusText, { color: statusColor }]}>{statusText}</Text>
          </View>

          {/* Motorcycle hero image */}
          <Image source={HERO_IMAGE} style={s.heroImage} resizeMode="contain" />

          {/* Check status link */}
          <TouchableOpacity style={s.checkStatusRow} onPress={() => router.push('/modals/km-update')}>
            <Ionicons name="shield-checkmark-outline" size={14} color={Colors.textMuted} />
            <Text style={s.checkStatusText}>CHECK STATUS</Text>
            <Ionicons name="chevron-forward" size={14} color={Colors.textMuted} />
          </TouchableOpacity>
          <Text style={s.lastUpdated}>
            {vehicle?.km_updated_at
              ? `Updated ${new Date(vehicle.km_updated_at).toLocaleDateString(language, { day: 'numeric', month: 'short', year: 'numeric' })}`
              : ''}
          </Text>
        </View>
      </Animated.View>

      {/* ─── SERVICE PROGRESS ─── */}
      <Animated.View entering={FadeInUp.duration(600).delay(200)}>
        <View style={s.serviceSection}>
          <View style={s.serviceHeader}>
            <View style={s.serviceLeft}>
              <Ionicons name="speedometer-outline" size={16} color={Colors.textMuted} />
              <Text style={s.serviceLabel}>{t('nextService')}</Text>
            </View>
            <View style={s.serviceRight}>
              <Text style={s.serviceHighlight}>~{kmLeft.toLocaleString(language)}</Text>
              <Text style={s.serviceUnit}>km</Text>
            </View>
          </View>
          <View style={s.progressTrack}>
            <View
              style={[
                s.progressFill,
                {
                  width: `${serviceProgress}%`,
                  backgroundColor: isServiceUrgent
                    ? Colors.urgent
                    : isServiceWarning
                      ? Colors.warning
                      : Colors.blue,
                },
              ]}
            />
          </View>
        </View>
      </Animated.View>

      {/* ─── QUICK CONTROLS GRID ─── */}
      <Animated.View entering={FadeInUp.duration(600).delay(300)}>
        <View style={s.controlsGrid}>
          <TouchableOpacity style={s.controlItem} onPress={() => router.push('/modals/km-update')}>
            <View style={s.controlIcon}>
              <Ionicons name="speedometer" size={22} color={Colors.text} />
            </View>
            <Text style={s.controlLabel}>{t('updateKm')?.replace('✏️ ', '')}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={s.controlItem} onPress={() => router.push('/modals/book-appointment')}>
            <View style={s.controlIcon}>
              <Ionicons name="calendar" size={22} color={Colors.text} />
            </View>
            <Text style={s.controlLabel}>{t('appointments')}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={s.controlItem} onPress={() => router.push('/tabs/parts')}>
            <View style={s.controlIcon}>
              <Ionicons name="construct" size={22} color={Colors.text} />
            </View>
            <Text style={s.controlLabel}>{t('parts')}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={s.controlItem} onPress={() => router.push('/tabs/history')}>
            <View style={s.controlIcon}>
              <Ionicons name="time" size={22} color={Colors.text} />
            </View>
            <Text style={s.controlLabel}>{t('history')}</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>

      {/* ─── RIDE ACTIVE BANNER ─── */}
      {isRideActive && (
        <Animated.View entering={FadeInUp.duration(500)}>
          <View style={[s.sectionCard, { borderLeftColor: Colors.success, borderLeftWidth: 3 }]}>
            <View style={s.sectionCardRow}>
              <View>
                <Text style={s.sectionCardTitle}>{t('rideActive')}</Text>
                <Text style={s.sectionCardSub}>
                  {rideDistanceKm.toFixed(1)} {t('rideKmDone')}
                </Text>
              </View>
              <AnimatedButton
                title={t('rideStop')}
                onPress={() => TrackingEngine.forceStop()}
                variant="danger"
                style={{ paddingVertical: 8, paddingHorizontal: 16 }}
                textStyle={{ fontSize: 11 }}
              />
            </View>
          </View>
        </Animated.View>
      )}

      {/* ─── CALIBRATION ALERT ─── */}
      {needsCalibration && (
        <Animated.View entering={FadeInUp.duration(500)}>
          <View style={[s.sectionCard, { borderLeftColor: Colors.blue, borderLeftWidth: 3 }]}>
            <Text style={s.sectionCardTitle}>{t('checkDashboard')}</Text>
            <Text style={s.sectionCardSub}>
              {t('checkDashboardDesc', { km: currentKm.toLocaleString(language) })}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <AnimatedButton
                title={t('no')}
                onPress={() => router.push('/modals/km-update')}
                variant="secondary"
                style={{ flex: 1, paddingVertical: 10 }}
                textStyle={{ fontSize: 12 }}
              />
              <AnimatedButton
                title={t('yes')}
                onPress={calibrate}
                style={{ flex: 1, paddingVertical: 10 }}
                textStyle={{ fontSize: 12 }}
              />
            </View>
          </View>
        </Animated.View>
      )}

      {/* ─── SECTIONS LIST ─── */}
      <Animated.View entering={FadeInUp.duration(600).delay(400)}>
        {/* Next appointment */}
        {nextAppt && (
          <TouchableOpacity
            style={s.listItem}
            onPress={() => router.push('/modals/book-appointment')}
          >
            <View style={s.listItemLeft}>
              <Ionicons name="calendar-outline" size={20} color={Colors.textMuted} />
              <View style={s.listItemContent}>
                <Text style={s.listItemTitle}>{t('nextAppointment')}</Text>
                <Text style={s.listItemSub}>
                  {nextAppt.service_type} ·{' '}
                  {new Date(nextAppt.scheduled_at).toLocaleDateString(language, {
                    day: 'numeric',
                    month: 'short',
                  })}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </TouchableOpacity>
        )}

        {/* Vehicle info */}
        <TouchableOpacity style={s.listItem} onPress={() => router.push('/tabs/profile')}>
          <View style={s.listItemLeft}>
            <Ionicons name="bicycle-outline" size={20} color={Colors.textMuted} />
            <View style={s.listItemContent}>
              <Text style={s.listItemTitle}>{t('myMotorcycle')}</Text>
              <Text style={s.listItemSub}>
                {vehicle ? `${vehicle.year} · VIN: ${vehicle.vin || '—'}` : '—'}
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
        </TouchableOpacity>

        {/* Bluetooth */}
        {vehicle?.bluetooth_id && (
          <View style={s.listItem}>
            <View style={s.listItemLeft}>
              <Ionicons
                name={bluetoothConnected ? 'bluetooth' : 'bluetooth-outline'}
                size={20}
                color={bluetoothConnected ? Colors.success : Colors.textMuted}
              />
              <View style={s.listItemContent}>
                <Text style={s.listItemTitle}>{t('btAndTracking')}</Text>
                <Text style={s.listItemSub}>
                  {bluetoothConnected ? t('rideConnected') : t('btSearchingStatus')}
                </Text>
              </View>
            </View>
            <View style={[s.statusPill, { backgroundColor: bluetoothConnected ? Colors.successBg : Colors.surfaceElevated }]}>
              <View style={[s.statusPillDot, { backgroundColor: bluetoothConnected ? Colors.success : Colors.textMuted }]} />
            </View>
          </View>
        )}

        {/* Workshop */}
        {workshop && (
          <View style={s.listItem}>
            <View style={s.listItemLeft}>
              <Ionicons name="business-outline" size={20} color={Colors.textMuted} />
              <View style={s.listItemContent}>
                <Text style={s.listItemTitle}>{t('myWorkshop')}</Text>
                <Text style={s.listItemSub}>{workshop.name}</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </View>
        )}
      </Animated.View>
    </ScrollView>
  );
}

const getStyles = (Colors: any) => StyleSheet.create({
  container: { backgroundColor: Colors.background, flex: 1 },
  content: { paddingBottom: 40 },

  // ─── HERO ───
  heroSection: {
    alignItems: 'center',
    paddingTop: 56,
    paddingBottom: 8,
  },
  vehicleName: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  heroStatsRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    marginBottom: 4,
  },
  kmDisplay: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  kmNumber: {
    color: Colors.text,
    fontSize: 42,
    fontWeight: '300',
    letterSpacing: -1,
  },
  kmUnit: {
    color: Colors.textMuted,
    fontSize: 18,
    fontWeight: '400',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '500',
    textTransform: 'capitalize',
  },
  heroImage: {
    width: width * 0.85,
    height: width * 0.5,
    marginVertical: 4,
  },
  checkStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  checkStatusText: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  lastUpdated: {
    color: Colors.textMuted,
    fontSize: 10,
    marginTop: 4,
    fontWeight: '500',
    opacity: 0.6,
  },

  // ─── SERVICE PROGRESS ───
  serviceSection: {
    marginHorizontal: Spacing.xl,
    marginTop: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomColor: Colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  serviceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  serviceLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  serviceLabel: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  serviceRight: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  serviceHighlight: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '600',
  },
  serviceUnit: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '400',
  },
  progressTrack: {
    height: 4,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },

  // ─── QUICK CONTROLS ───
  controlsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingVertical: Spacing.xl,
    marginHorizontal: Spacing.lg,
    borderBottomColor: Colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  controlItem: {
    alignItems: 'center',
    gap: 8,
  },
  controlIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  controlLabel: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
    maxWidth: 64,
  },

  // ─── SECTION CARDS (alerts/ride) ───
  sectionCard: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    padding: Spacing.lg,
  },
  sectionCardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionCardTitle: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  sectionCardSub: {
    color: Colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
    fontWeight: '500',
  },

  // ─── LIST ITEMS (Tesla-style) ───
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: Spacing.xl,
    borderBottomColor: Colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  listItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
  },
  listItemContent: {
    flex: 1,
  },
  listItemTitle: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  listItemSub: {
    color: Colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
    fontWeight: '500',
  },
  statusPill: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPillDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
