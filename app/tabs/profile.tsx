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
import { useState, useEffect } from 'react';
import { router, usePathname } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Spacing, Radius, Typography, useThemeColors } from '@/constants/theme';
import { DeviceBridge } from '../modals/bluetooth-scan';
import { TrackingEngine } from '@/lib/tracking-engine';
import { useTranslation, LANGUAGES } from '@/i18n';
import { Ionicons } from '@expo/vector-icons';

export default function ProfileScreen() {
  const { t, language } = useTranslation();
  const setLanguage = useStore((state) => state.setLanguage);
  const Colors = useThemeColors();
  const s = getStyles(Colors);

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

      // Update bluetooth_id in Supabase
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

  function InfoRow({ label, value }: { label: string; value: string }) {
    return (
      <View style={s.infoRow}>
        <Text style={s.infoLabel}>{label}</Text>
        <Text style={s.infoValue}>{value}</Text>
      </View>
    );
  }

  function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
      <View style={s.section}>
        <Text style={s.sectionTitle}>{title}</Text>
        <View style={s.sectionCard}>{children}</View>
      </View>
    );
  }

  function ToggleRow({
    label,
    sub,
    value,
    onChange,
  }: {
    label: string;
    sub: string;
    value: boolean;
    onChange: (v: boolean) => void;
  }) {
    return (
      <View style={s.toggleRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.toggleLabel}>{label}</Text>
          <Text style={s.toggleSub}>{sub}</Text>
        </View>
        <Switch
          value={value}
          onValueChange={onChange}
          trackColor={{ false: Colors.border, true: Colors.blue }}
          thumbColor="#fff"
        />
      </View>
    );
  }

  const lastUpdated = vehicle?.km_updated_at
    ? new Date(vehicle.km_updated_at).toLocaleDateString(language, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—';

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.headerSub}>MOTOSERV</Text>
        <Text style={s.headerTitle}>{t('myProfile')}</Text>
      </View>

      {/* Avatar card */}
      <View style={s.avatarCard}>
        <View style={s.avatarRing}>
          <Text style={s.avatarText}>{initials}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.displayName}>{displayName}</Text>
          <Text style={s.email}>{user?.email ?? '—'}</Text>
          {user?.app_metadata?.provider && (
            <View style={s.providerBadge}>
              <Text style={s.providerText}>via {user.app_metadata.provider}</Text>
            </View>
          )}
        </View>
      </View>

      {/* Vehicle */}
      <Section title={t('myMotorcycle')}>
        {vehicle ? (
          <>
            <InfoRow label={t('brandModel')} value={`${vehicle.make} ${vehicle.model}`} />
            <InfoRow label={t('manufacturingYear')} value={vehicle.year?.toString() ?? '—'} />
            <InfoRow label="VIN" value={vehicle.vin || '—'} />
            <InfoRow
              label={t('currentKm')}
              value={`${vehicle.current_km?.toLocaleString(language)} km`}
            />
            <InfoRow label={t('updated')} value={lastUpdated} />
            <TouchableOpacity style={s.editBtn} onPress={() => router.push('/modals/km-update')}>
              <Ionicons name="create-outline" size={14} color={Colors.blue} style={{ marginRight: 6 }} />
              <Text style={s.editBtnText}>{t('updateKm')}</Text>
            </TouchableOpacity>
          </>
        ) : (
          <View style={s.emptyCard}>
            <Text style={s.emptyText}>{t('noMotorcycleAdded')}</Text>
            <TouchableOpacity style={s.addBtn} onPress={() => router.replace('/setup/vehicle')}>
              <Text style={s.addBtnText}>{t('addMotorcycleBtn')}</Text>
            </TouchableOpacity>
          </View>
        )}
      </Section>

      {/* Workshop */}
      {workshop && (
        <Section title={t('myWorkshop')}>
          <InfoRow label={t('workshopName')} value={workshop.name} />
          {workshop.address && <InfoRow label={t('address')} value={workshop.address} />}
          {workshop.phone && <InfoRow label={t('phone')} value={workshop.phone} />}
          {workshop.email && <InfoRow label={t('email')} value={workshop.email} />}
        </Section>
      )}

      {/* Bluetooth & Tracking */}
      {vehicle && (
        <Section title={t('btAndTracking')}>
          {vehicle.bluetooth_id ? (
            <>
              <View style={s.btStatusRow}>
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
              <View style={s.toggleDivider} />
              <View style={s.btActions}>
                <TouchableOpacity
                  style={s.btActionBtn}
                  onPress={() => router.push('/modals/bluetooth-scan')}
                >
                  <Text style={s.btActionText}>{t('btChangeDevice')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.btActionBtn, s.btActionDanger]}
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
                >
                  <Text style={[s.btActionText, { color: Colors.urgent }]}>
                    {t('btDisconnect')}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <TouchableOpacity
              style={s.btConnectCard}
              onPress={() => router.push('/modals/bluetooth-scan')}
            >
              <Ionicons name="bluetooth" size={24} color={Colors.blue} />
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
      <Section title={t('language') || 'SETTINGS'}>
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
        <View style={s.toggleDivider} />
        <ToggleRow
          label={t('darkMode')}
          sub={t('darkModeDesc')}
          value={theme === 'dark'}
          onChange={(val) => setTheme(val ? 'dark' : 'light')}
        />
      </Section>

      {/* Notifications */}
      <Section title={t('notifications')}>
        <ToggleRow
          label={t('notifAppointments')}
          sub={t('notifAppointmentsDesc')}
          value={notifications}
          onChange={setNotifications}
        />
        <View style={s.toggleDivider} />
        <ToggleRow
          label={t('notifKmReminder')}
          sub={t('notifKmReminderDesc')}
          value={kmReminders}
          onChange={setKmReminders}
        />
      </Section>

      {/* Account */}
      <Section title={t('account')}>
        <TouchableOpacity
          style={s.menuRow}
          onPress={() => Alert.alert(t('terms'), 'Deschide termenii și condițiile.')}
        >
          <Text style={s.menuRowText}>{t('terms')}</Text>
          <Text style={s.menuRowArrow}>›</Text>
        </TouchableOpacity>
        <View style={s.toggleDivider} />
        <TouchableOpacity
          style={s.menuRow}
          onPress={() => Alert.alert(t('privacy'), 'Politica de confidențialitate.')}
        >
          <Text style={s.menuRowText}>{t('privacy')}</Text>
          <Text style={s.menuRowArrow}>›</Text>
        </TouchableOpacity>
        <View style={s.toggleDivider} />
        <TouchableOpacity
          style={s.menuRow}
          onPress={() => Alert.alert(t('appVersion'), 'MotoServ v1.0.0')}
        >
          <Text style={s.menuRowText}>{t('appVersion')}</Text>
          <Text style={[s.menuRowArrow, { color: Colors.textMuted, fontSize: 12 }]}>v1.0.0</Text>
        </TouchableOpacity>
      </Section>

      {/* Sign out */}
      <TouchableOpacity
        style={[s.signOutBtn, signingOut && { opacity: 0.5 }]}
        onPress={signOut}
        disabled={signingOut}
      >
        {signingOut ? (
          <ActivityIndicator color={Colors.urgent} size="small" />
        ) : (
          <Text style={s.signOutText}>{t('signOut')}</Text>
        )}
      </TouchableOpacity>

      <Text style={s.buildInfo}>{t('buildInfo')}</Text>
    </ScrollView>
  );
}

const getStyles = (Colors: any) =>
  StyleSheet.create({
    container: { backgroundColor: Colors.background, flex: 1 },
    content: { paddingBottom: 40 },

    header: {
      backgroundColor: Colors.surfaceElevated,
      borderBottomColor: Colors.border,
      borderBottomWidth: 0.5,
      paddingBottom: Spacing.lg,
      paddingHorizontal: Spacing.xl,
      paddingTop: 60,
    },
    headerSub: { ...Typography.label, color: Colors.blue, marginBottom: 2 },
    headerTitle: { ...Typography.h2, color: Colors.text },

    avatarCard: {
      alignItems: 'center',
      backgroundColor: Colors.surface,
      borderColor: Colors.border,
      borderRadius: Radius.md,
      borderWidth: 0.5,
      flexDirection: 'row',
      gap: 14,
      margin: Spacing.lg,
      padding: Spacing.lg,
    },
    avatarRing: {
      alignItems: 'center',
      backgroundColor: Colors.blueDark,
      borderColor: Colors.blue,
      borderRadius: 28,
      borderWidth: 2,
      height: 56,
      justifyContent: 'center',
      width: 56,
    },
    avatarText: { color: Colors.blue, fontSize: 18, fontWeight: '700' },
    displayName: { ...Typography.h3, color: Colors.text, marginBottom: 2 },
    email: { color: Colors.textSecondary, fontSize: 12 },
    providerBadge: {
      alignSelf: 'flex-start',
      backgroundColor: Colors.blueDark,
      borderRadius: 4,
      marginTop: 4,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    providerText: { color: Colors.blue, fontSize: 9, fontWeight: '600' },

    section: { marginBottom: Spacing.lg, marginHorizontal: Spacing.lg },
    sectionTitle: { ...Typography.label, color: Colors.textMuted, marginBottom: 8 },
    sectionCard: {
      backgroundColor: Colors.surface,
      borderColor: Colors.border,
      borderRadius: Radius.md,
      borderWidth: 0.5,
      overflow: 'hidden',
    },

    infoRow: {
      borderBottomColor: Colors.border,
      borderBottomWidth: 0.5,
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: Spacing.md,
      paddingVertical: 11,
    },
    infoLabel: { color: Colors.textSecondary, fontSize: 12 },
    infoValue: { color: Colors.text, flex: 1, fontSize: 12, fontWeight: '500', textAlign: 'right' },

    editBtn: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'center',
      backgroundColor: Colors.blueDark,
      borderColor: Colors.blueBorder,
      borderRadius: Radius.sm,
      borderWidth: 0.5,
      margin: Spacing.md,
      padding: 10,
    },
    editBtnText: { color: Colors.blue, fontSize: 12, fontWeight: '500' },

    emptyCard: { alignItems: 'center', padding: Spacing.xl },
    emptyText: { color: Colors.textMuted, fontSize: 13, marginBottom: 12 },
    addBtn: {
      backgroundColor: Colors.blue,
      borderRadius: Radius.sm,
      paddingHorizontal: 16,
      paddingVertical: 9,
    },
    addBtnText: { color: '#fff', fontSize: 12, fontWeight: '600' },

    toggleRow: {
      alignItems: 'center',
      flexDirection: 'row',
      paddingHorizontal: Spacing.md,
      paddingVertical: 12,
    },
    toggleLabel: { color: Colors.text, fontSize: 13, marginBottom: 2 },
    toggleSub: { color: Colors.textMuted, fontSize: 11 },
    toggleDivider: { backgroundColor: Colors.border, height: 0.5, marginHorizontal: Spacing.md },

    menuRow: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: Spacing.md,
      paddingVertical: 14,
    },
    menuRowText: { color: Colors.text, fontSize: 13 },
    menuRowArrow: { color: Colors.textMuted, fontSize: 18 },

    signOutBtn: {
      alignItems: 'center',
      backgroundColor: Colors.urgentBg,
      borderColor: Colors.border,
      borderRadius: Radius.sm,
      borderWidth: 0.5,
      marginBottom: Spacing.lg,
      marginHorizontal: Spacing.lg,
      padding: 14,
    },
    signOutText: { color: Colors.urgent, fontSize: 14, fontWeight: '600' },

    // Bluetooth management
    btStatusRow: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: Spacing.md,
      paddingVertical: 12,
    },
    btStatusLeft: { alignItems: 'center', flexDirection: 'row', gap: 10 },
    btStatusDot: { borderRadius: 4, height: 8, width: 8 },
    btDotOn: { backgroundColor: Colors.success },
    btDotOff: { backgroundColor: Colors.textMuted },
    btStatusLabel: { color: Colors.text, fontSize: 13, fontWeight: '500' },
    btStatusId: { color: Colors.textMuted, fontFamily: 'monospace', fontSize: 9, marginTop: 1 },
    btActions: {
      flexDirection: 'row',
      gap: 8,
      padding: Spacing.md,
    },
    btActionBtn: {
      alignItems: 'center',
      backgroundColor: Colors.blueDark,
      borderColor: Colors.blueBorder,
      borderRadius: Radius.sm,
      borderWidth: 0.5,
      flex: 1,
      padding: 10,
    },
    btActionDanger: {
      backgroundColor: Colors.urgentBg,
      borderColor: Colors.border,
    },
    btActionText: { color: Colors.blue, fontSize: 11, fontWeight: '600' },
    btConnectCard: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 12,
      padding: Spacing.md,
    },
    btConnectTitle: { color: Colors.text, fontSize: 13, fontWeight: '600' },
    btConnectSub: { color: Colors.textMuted, fontSize: 11, marginTop: 1 },
    btConnectAction: { color: Colors.blue, fontSize: 10, fontWeight: '700' },

    // Horizontal scroll selector
    langScroll: {
      padding: Spacing.md,
      gap: 10,
    },
    langTab: {
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 20,
      borderWidth: 0.5,
      borderColor: Colors.border,
      backgroundColor: Colors.surfaceElevated,
    },
    langTabActive: {
      backgroundColor: Colors.blueDark,
      borderColor: Colors.blue,
    },
    langTabText: {
      color: Colors.textSecondary,
      fontSize: 13,
      fontWeight: '500',
    },
    langTabTextActive: {
      color: Colors.blue,
      fontWeight: '600',
    },

    buildInfo: {
      color: Colors.textMuted,
      fontSize: 10,
      marginBottom: 20,
      textAlign: 'center',
    },
  });
