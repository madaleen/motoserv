import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Switch,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useState, useEffect, useMemo } from 'react';
import { router, usePathname } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Spacing, Radius, Typography, useThemeColors } from '@/constants/theme';
import { DeviceBridge } from '../modals/bluetooth-scan';
import { TrackingEngine } from '@/lib/tracking-engine';
import { useTranslation, LANGUAGES } from '@/i18n';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeInUp, Layout } from 'react-native-reanimated';
import { AnimatedButton } from '@/components/AnimatedButton';

function InfoRow({ label, value, s, isLast = false }: { label: string; value: string; s: any; isLast?: boolean }) {
  return (
    <View style={[s.infoRow, isLast && s.lastRow]}>
      <Text style={s.infoLabel}>{label}</Text>
      <Text style={s.infoValue}>{value}</Text>
    </View>
  );
}

function Section({ title, children, delay, s }: { title: string; children: React.ReactNode; delay: number; s: any }) {
  return (
    <Animated.View entering={FadeInUp.delay(delay).duration(600)} layout={Layout.springify()} style={s.section}>
      <Text style={s.sectionTitle}>{title}</Text>
      <View style={s.sectionCard}>
        {children}
      </View>
    </Animated.View>
  );
}

function ToggleRow({
  label,
  sub,
  value,
  onChange,
  s,
  Colors,
  isLast = false,
}: {
  label: string;
  sub: string;
  value: boolean;
  onChange: (v: boolean) => void;
  s: any;
  Colors: any;
  isLast?: boolean;
}) {
  return (
    <View style={[s.toggleRow, isLast && s.lastRow]}>
      <View style={{ flex: 1 }}>
        <Text style={s.toggleLabel}>{label}</Text>
        <Text style={s.toggleSub}>{sub}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: Colors.border, true: Colors.success }}
        thumbColor="#fff"
      />
    </View>
  );
}

export default function ProfileScreen() {
  const { t, language } = useTranslation();
  const setLanguage = useStore((state) => state.setLanguage);
  const Colors = useThemeColors();
  const s = useMemo(() => getStyles(Colors), [Colors]);

  const {
    user,
    vehicle,
    workshop,
    setSession,
    setVehicle,
    setWorkshop,
    isRideActive,
    bluetoothConnected,
    theme,
    setTheme,
  } = useStore();
  const [notifications, setNotifications] = useState(true);
  const [kmReminders, setKmReminders] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const pathname = usePathname();

  // Check for selected device when returning from bluetooth-scan modal
  useEffect(() => {
    if (DeviceBridge.selectedDevice && vehicle) {
      const device = DeviceBridge.selectedDevice;
      DeviceBridge.selectedDevice = null;

      supabase
        .from('vehicles')
        .update({ bluetooth_id: device.id })
        .eq('id', vehicle.id)
        .then(({ error }) => {
          if (!error) {
            setVehicle({ ...vehicle, bluetooth_id: device.id });
            TrackingEngine.init(vehicle.id, device.id);
          }
        });
    }
  }, [pathname]);

  const displayName =
    user?.user_metadata?.full_name ??
    user?.user_metadata?.name ??
    user?.email?.split('@')[0] ??
    'Utilizator';

  const initials = displayName
    .split(' ')
    .map((w: string) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  async function signOut() {
    Alert.alert(t('signOut'), t('signOutConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('signOutBtn'),
        style: 'destructive',
        onPress: async () => {
          setSigningOut(true);
          await supabase.auth.signOut();
          setSession(null);
          setVehicle(null);
          setWorkshop(null);
          router.replace('/auth');
        },
      },
    ]);
  }

  const lastUpdated = vehicle?.km_updated_at
    ? new Date(vehicle.km_updated_at).toLocaleDateString(language, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—';

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <Animated.View entering={FadeInDown.duration(600).delay(100)} style={s.header}>
        <Text style={s.headerTitle}>{t('profileTab')}</Text>
      </Animated.View>

      {/* Avatar card */}
      <Animated.View entering={FadeInUp.duration(600).delay(200)}>
        <View style={s.avatarCard}>
          <View style={s.avatarRing}>
            <Text style={s.avatarText}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.displayName}>{displayName}</Text>
            <Text style={s.email}>{user?.email ?? '—'}</Text>
          </View>
        </View>
      </Animated.View>

      {/* Vehicle */}
      <Section title={t('myMotorcycle')} delay={300} s={s}>
        {vehicle ? (
          <>
            <InfoRow label={t('brandModel')} value={`${vehicle.make} ${vehicle.model}`} s={s} />
            <InfoRow label={t('manufacturingYear')} value={vehicle.year?.toString() ?? '—'} s={s} />
            <InfoRow label="VIN" value={vehicle.vin || '—'} s={s} />
            <InfoRow
              label={t('currentKm')}
              value={`${vehicle.current_km?.toLocaleString(language)} km`}
              s={s}
            />
            <InfoRow label={t('updated')} value={lastUpdated} s={s} isLast />
            <AnimatedButton
              title={t('updateKm')?.replace('✏️ ', '')}
              onPress={() => router.push('/modals/km-update')}
              variant="secondary"
              icon="speedometer-outline"
              style={{ margin: Spacing.md }}
              textStyle={{ fontSize: 13 }}
            />
          </>
        ) : (
          <View style={s.emptyCard}>
            <Text style={s.emptyText}>{t('noMotorcycleAdded')}</Text>
            <AnimatedButton
              title={t('addMotorcycleBtn')}
              onPress={() => router.replace('/setup/vehicle')}
            />
          </View>
        )}
      </Section>

      {/* Workshop */}
      {workshop && (
        <Section title={t('myWorkshop')} delay={400} s={s}>
          <InfoRow label={t('workshopName')} value={workshop.name} s={s} />
          {workshop.address && <InfoRow label={t('address')} value={workshop.address} s={s} />}
          {workshop.phone && <InfoRow label={t('phone')} value={workshop.phone} s={s} />}
          {workshop.email && <InfoRow label={t('email')} value={workshop.email} s={s} isLast />}
        </Section>
      )}

      {/* Bluetooth & Tracking */}
      {vehicle && (
        <Section title={t('btAndTracking')} delay={500} s={s}>
          {vehicle.bluetooth_id ? (
            <>
              <View style={[s.btStatusRow, s.lastRow]}>
                <View style={s.btStatusLeft}>
                  <View style={[s.btStatusDot, bluetoothConnected ? s.btDotOn : s.btDotOff]} />
                  <View>
                    <Text style={s.btStatusLabel}>
                      {isRideActive
                        ? t('rideActive')
                        : bluetoothConnected
                          ? t('rideConnected')
                          : t('btSearchingStatus')}
                    </Text>
                    <Text style={s.btStatusId}>ID: {vehicle.bluetooth_id}</Text>
                  </View>
                </View>
                <Ionicons
                  name={bluetoothConnected ? 'bluetooth' : 'bluetooth-outline'}
                  size={20}
                  color={bluetoothConnected ? Colors.success : Colors.textMuted}
                />
              </View>
              <View style={s.btActions}>
                <AnimatedButton
                  title={t('btChangeDevice')}
                  onPress={() => router.push('/modals/bluetooth-scan')}
                  variant="secondary"
                  style={{ flex: 1 }}
                  textStyle={{ fontSize: 11 }}
                />
                <AnimatedButton
                  title={t('btDisconnect')}
                  onPress={() => {
                    Alert.alert(t('btDisconnectTitle'), t('btDisconnectDesc'), [
                      { text: t('cancel'), style: 'cancel' },
                      {
                        text: t('btDisconnect'),
                        style: 'destructive',
                        onPress: async () => {
                          TrackingEngine.destroy();
                          await supabase
                            .from('vehicles')
                            .update({ bluetooth_id: null })
                            .eq('id', vehicle.id);
                          setVehicle({ ...vehicle, bluetooth_id: undefined });
                        },
                      },
                    ]);
                  }}
                  variant="secondary"
                  style={{ flex: 1 }}
                  textStyle={{ fontSize: 11, color: Colors.urgent }}
                />
              </View>
            </>
          ) : (
            <TouchableOpacity
              style={[s.btConnectCard, s.lastRow]}
              onPress={() => router.push('/modals/bluetooth-scan')}
            >
              <View style={s.btConnectIconWrap}>
                <Ionicons name="bluetooth-outline" size={20} color={Colors.blue} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.btConnectTitle}>{t('btConnectTitle')}</Text>
                <Text style={s.btConnectSub}>{t('btConnectDesc')}</Text>
              </View>
              <Text style={s.btConnectAction}>{t('connect')}</Text>
            </TouchableOpacity>
          )}
        </Section>
      )}

      {/* Language & Style Settings Section */}
      <Section title={t('language') || 'SETTINGS'} delay={600} s={s}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.langScroll}
        >
          {Object.entries(LANGUAGES).map(([code, { name }]) => {
            const isSelected = language === code;
            return (
              <TouchableOpacity
                key={code}
                style={[s.langTab, isSelected && s.langTabActive]}
                onPress={() => setLanguage(code)}
              >
                <Text style={[s.langTabText, isSelected && s.langTabTextActive]}>
                  {name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        <ToggleRow
          label={t('darkMode')}
          sub={t('darkModeDesc')}
          value={theme === 'dark'}
          onChange={(val) => setTheme(val ? 'dark' : 'light')}
          s={s}
          Colors={Colors}
          isLast
        />
      </Section>

      {/* Notifications */}
      <Section title={t('notifications')} delay={700} s={s}>
        <ToggleRow
          label={t('notifAppointments')}
          sub={t('notifAppointmentsDesc')}
          value={notifications}
          onChange={setNotifications}
          s={s}
          Colors={Colors}
        />
        <ToggleRow
          label={t('notifKmReminder')}
          sub={t('notifKmReminderDesc')}
          value={kmReminders}
          onChange={setKmReminders}
          s={s}
          Colors={Colors}
          isLast
        />
      </Section>

      {/* Account */}
      <Section title={t('account')} delay={800} s={s}>
        <TouchableOpacity
          style={s.menuRow}
          onPress={() => Alert.alert(t('terms'), 'Deschide termenii și condițiile.')}
        >
          <Text style={s.menuRowText}>{t('terms')}</Text>
          <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
        </TouchableOpacity>
        <TouchableOpacity
          style={s.menuRow}
          onPress={() => Alert.alert(t('privacy'), 'Politica de confidențialitate.')}
        >
          <Text style={s.menuRowText}>{t('privacy')}</Text>
          <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.menuRow, s.lastRow]}
          onPress={() => Alert.alert(t('appVersion'), 'MotoServ v1.0.0')}
        >
          <Text style={s.menuRowText}>{t('appVersion')}</Text>
          <Text style={s.menuVersion}>v1.0.0</Text>
        </TouchableOpacity>
      </Section>

      {/* Sign out */}
      <Animated.View entering={FadeInUp.duration(600).delay(900)}>
        <AnimatedButton
          title={signingOut ? '' : t('signOut')}
          onPress={signOut}
          variant="secondary"
          icon="log-out-outline"
          disabled={signingOut}
          style={{ marginHorizontal: Spacing.lg, marginBottom: Spacing.xl }}
          textStyle={{ color: Colors.urgent }}
        />
        {signingOut && (
          <ActivityIndicator color={Colors.urgent} size="small" style={{ position: 'absolute', alignSelf: 'center', top: 16 }} />
        )}
      </Animated.View>
    </ScrollView>
  );
}

const getStyles = (Colors: any) =>
  StyleSheet.create({
    container: { backgroundColor: Colors.background, flex: 1 },
    content: { paddingBottom: 40 },

    header: {
      backgroundColor: 'transparent',
      paddingBottom: Spacing.lg,
      paddingHorizontal: Spacing.xl,
      paddingTop: 60,
    },
    headerTitle: { ...Typography.h1, color: Colors.text },

    avatarCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      marginHorizontal: Spacing.lg,
      marginBottom: Spacing.xl,
      padding: Spacing.lg,
      backgroundColor: Colors.surface,
      borderRadius: Radius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: Colors.border,
    },
    avatarRing: {
      alignItems: 'center',
      backgroundColor: Colors.surfaceElevated,
      borderRadius: 30,
      height: 60,
      justifyContent: 'center',
      width: 60,
    },
    avatarText: { color: Colors.text, fontSize: 20, fontWeight: '700' },
    displayName: { ...Typography.h2, fontSize: 18, color: Colors.text, marginBottom: 2 },
    email: { color: Colors.textSecondary, fontSize: 13, fontWeight: '500' },

    section: { marginBottom: Spacing.xl, marginHorizontal: Spacing.lg },
    sectionTitle: { ...Typography.label, color: Colors.textMuted, marginBottom: 8, marginLeft: 4 },
    sectionCard: {
      backgroundColor: Colors.surface,
      borderRadius: Radius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: Colors.border,
      overflow: 'hidden',
    },

    infoRow: {
      borderBottomColor: Colors.border,
      borderBottomWidth: StyleSheet.hairlineWidth,
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: Spacing.lg,
      paddingVertical: 16,
    },
    lastRow: { borderBottomWidth: 0 },
    infoLabel: { color: Colors.text, fontSize: 14, fontWeight: '500' },
    infoValue: { color: Colors.textSecondary, flex: 1, fontSize: 14, fontWeight: '400', textAlign: 'right' },

    emptyCard: { alignItems: 'center', padding: Spacing.xl },
    emptyText: { color: Colors.textMuted, fontSize: 14, marginBottom: 16, fontWeight: '500' },

    toggleRow: {
      alignItems: 'center',
      flexDirection: 'row',
      paddingHorizontal: Spacing.lg,
      paddingVertical: 14,
      borderBottomColor: Colors.border,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    toggleLabel: { color: Colors.text, fontSize: 14, fontWeight: '500', marginBottom: 2 },
    toggleSub: { color: Colors.textMuted, fontSize: 12 },

    menuRow: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: Spacing.lg,
      paddingVertical: 16,
      borderBottomColor: Colors.border,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    menuRowText: { color: Colors.text, fontSize: 14, fontWeight: '500' },
    menuVersion: { color: Colors.textMuted, fontSize: 13 },

    btStatusRow: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: Spacing.lg,
      paddingVertical: 16,
      borderBottomColor: Colors.border,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    btStatusLeft: { alignItems: 'center', flexDirection: 'row', gap: 12 },
    btStatusDot: { borderRadius: 4, height: 8, width: 8 },
    btDotOn: { backgroundColor: Colors.success },
    btDotOff: { backgroundColor: Colors.textMuted },
    btStatusLabel: { color: Colors.text, fontSize: 14, fontWeight: '500' },
    btStatusId: { color: Colors.textMuted, fontFamily: 'monospace', fontSize: 10, marginTop: 4, letterSpacing: 1 },
    btActions: {
      flexDirection: 'row',
      gap: 12,
      padding: Spacing.md,
      paddingTop: 0,
    },
    btConnectCard: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 16,
      padding: Spacing.lg,
    },
    btConnectIconWrap: {
      backgroundColor: Colors.surfaceElevated,
      padding: 10,
      borderRadius: 10,
    },
    btConnectTitle: { color: Colors.text, fontSize: 14, fontWeight: '500' },
    btConnectSub: { color: Colors.textMuted, fontSize: 12, marginTop: 2 },
    btConnectAction: { color: Colors.blue, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },

    langScroll: {
      padding: Spacing.md,
      gap: 8,
      borderBottomColor: Colors.border,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    langTab: {
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: Radius.round,
      backgroundColor: Colors.surfaceElevated,
    },
    langTabActive: {
      backgroundColor: Colors.text,
    },
    langTabText: {
      color: Colors.textSecondary,
      fontSize: 13,
      fontWeight: '500',
    },
    langTabTextActive: {
      color: Colors.background,
      fontWeight: '600',
    },
  });
