import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useEffect, useState, useMemo } from 'react';
import { router } from 'expo-router';
import { supabase, Appointment } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Spacing, Radius, Typography, useThemeColors } from '@/constants/theme';
import { format } from 'date-fns';
import { ro, enUS, de, es, it, nl, fr, pt } from 'date-fns/locale';
import { useTranslation } from '@/i18n';
import Animated, { FadeInDown, FadeInUp, Layout } from 'react-native-reanimated';
import { PremiumCard } from '@/components/PremiumCard';
import { AnimatedButton } from '@/components/AnimatedButton';
import { Ionicons } from '@expo/vector-icons';

type Tab = 'upcoming' | 'past';

const getStatusConfig = (Colors: any, t: any) => ({
  pending: { bg: 'transparent', color: Colors.warning, label: t('statusPending'), border: Colors.warning },
  confirmed: {
    bg: 'transparent',
    color: Colors.blue,
    label: t('statusConfirmed'),
    border: Colors.blueBorder,
  },
  completed: {
    bg: 'transparent',
    color: Colors.success,
    label: t('statusCompleted'),
    border: Colors.success,
  },
  cancelled: { bg: 'transparent', color: Colors.textMuted, label: t('statusCancelled'), border: Colors.border },
});

const getPaymentConfig = (Colors: any, t: any) => ({
  paid: { bg: Colors.successBg, color: Colors.success, label: t('statusPaid') },
  unpaid: { bg: Colors.urgentBg, color: Colors.urgent, label: t('statusUnpaid') },
});

const getLocale = (lang: string) => {
  switch (lang) {
    case 'en': return enUS;
    case 'de': return de;
    case 'es': return es;
    case 'it': return it;
    case 'nl': return nl;
    case 'fr': return fr;
    case 'pt': return pt;
    default: return ro;
  }
};

export default function AppointmentsScreen() {
  const { t, language } = useTranslation();
  const Colors = useThemeColors();
  const s = useMemo(() => getStyles(Colors), [Colors]);
  const STATUS_CONFIG = useMemo(() => getStatusConfig(Colors, t), [Colors, t]);
  const PAYMENT_CONFIG = useMemo(() => getPaymentConfig(Colors, t), [Colors, t]);

  const { vehicle } = useStore();
  const [tab, setTab] = useState<Tab>('upcoming');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchAppointments();
  }, [vehicle, tab]);

  async function fetchAppointments() {
    if (!vehicle) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const now = new Date().toISOString();

    const query = supabase
      .from('appointments')
      .select('*')
      .eq('vehicle_id', vehicle.id)
      .order('scheduled_at', { ascending: tab === 'upcoming' });

    if (tab === 'upcoming') {
      query.gte('scheduled_at', now).in('status', ['pending', 'confirmed']);
    } else {
      query.or(`status.eq.completed,status.eq.cancelled,scheduled_at.lt.${now}`);
    }

    const { data } = await query;
    setAppointments(data ?? []);
    setLoading(false);
  }

  async function onRefresh() {
    setRefreshing(true);
    await fetchAppointments();
    setRefreshing(false);
  }

  async function cancelAppointment(id: string) {
    await supabase.from('appointments').update({ status: 'cancelled' }).eq('id', id);
    fetchAppointments();
  }

  function confirmCancel(id: string) {
    Alert.alert(t('cancel'), 'Această acțiune nu poate fi revocată.', [
      { text: t('no'), style: 'cancel' },
      {
        text: t('yes'),
        style: 'destructive',
        onPress: () => cancelAppointment(id),
      },
    ]);
  }

  return (
    <View style={s.container}>
      {/* Header */}
      <Animated.View entering={FadeInDown.duration(500)} style={s.header}>
        <Text style={s.headerTitle}>{t('appointments')}</Text>

        {/* Tab switcher */}
        <View style={s.tabs}>
          {(['upcoming', 'past'] as Tab[]).map((tValue) => (
            <TouchableOpacity
              key={tValue}
              style={[s.tabBtn, tab === tValue && s.tabBtnActive]}
              onPress={() => setTab(tValue)}
            >
              <Text style={[s.tabBtnText, tab === tValue && s.tabBtnTextActive]}>
                {tValue === 'upcoming' ? t('appointmentsUpcoming') : t('appointmentsPast')}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </Animated.View>

      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.blue} />
        }
      >
        {loading ? (
          <View style={s.emptyWrap}>
            <ActivityIndicator color={Colors.blue} size="large" />
          </View>
        ) : appointments.length === 0 ? (
          <Animated.View entering={FadeInUp.duration(500)} style={s.emptyWrap}>
            <Ionicons
              name={tab === 'upcoming' ? 'calendar-outline' : 'time-outline'}
              size={48}
              color={Colors.textMuted}
              style={{ marginBottom: 16 }}
            />
            <Text style={s.emptyTitle}>
              {tab === 'upcoming' ? t('noAppointments') : t('noAppointments')}
            </Text>
            <Text style={s.emptyText}>
              {tab === 'upcoming'
                ? 'Programează un service nou pentru motocicleta ta.'
                : 'Programările finalizate vor apărea aici.'}
            </Text>
            {tab === 'upcoming' && (
              <AnimatedButton
                title={t('bookService')}
                onPress={() => router.push('/modals/book-appointment')}
                icon="add"
              />
            )}
          </Animated.View>
        ) : (
          appointments.map((appt, index) => {
            const sc = STATUS_CONFIG[appt.status] ?? STATUS_CONFIG.pending;
            const pc = PAYMENT_CONFIG[appt.payment_status] ?? PAYMENT_CONFIG.unpaid;
            const dateLocale = getLocale(language);
            const date = format(new Date(appt.scheduled_at), 'EEEE, d MMM yyyy', { locale: dateLocale });
            const time = format(new Date(appt.scheduled_at), 'HH:mm', { locale: dateLocale });

            return (
              <Animated.View key={appt.id} entering={FadeInUp.delay(index * 100).duration(500)}>
                <PremiumCard intensity={40} style={[s.card]}>
                  {/* Service info */}
                  <View style={s.cardHeaderRow}>
                    <Text style={s.serviceType}>{appt.service_type}</Text>
                    <View style={[s.statusBadge, { borderColor: sc.border }]}>
                      <Text style={[s.statusText, { color: sc.color }]}>{sc.label}</Text>
                    </View>
                  </View>

                  {appt.service_description ? (
                    <Text style={s.serviceDesc} numberOfLines={2}>
                      {appt.service_description}
                    </Text>
                  ) : null}

                  {/* Meta Grid */}
                  <View style={s.metaGrid}>
                    <View style={s.metaItem}>
                      <Ionicons name="calendar-outline" size={14} color={Colors.textMuted} />
                      <Text style={s.metaText}>{date}</Text>
                    </View>
                    <View style={s.metaItem}>
                      <Ionicons name="time-outline" size={14} color={Colors.textMuted} />
                      <Text style={s.metaText}>{time}</Text>
                    </View>
                    {appt.km_at_service > 0 && (
                      <View style={s.metaItem}>
                        <Ionicons name="speedometer-outline" size={14} color={Colors.textMuted} />
                        <Text style={s.metaText}>{appt.km_at_service.toLocaleString(language)} km</Text>
                      </View>
                    )}
                  </View>

                  {/* Price Row */}
                  {appt.price > 0 && (
                    <View style={s.priceRow}>
                      <Text style={s.priceLabel}>Total</Text>
                      <View style={s.priceRight}>
                        <View style={[s.payBadge, { backgroundColor: pc.bg }]}>
                          <Text style={[s.payText, { color: pc.color }]}>{pc.label}</Text>
                        </View>
                        <Text style={s.priceVal}>{appt.price} lei</Text>
                      </View>
                    </View>
                  )}

                  {/* Actions */}
                  {(appt.status === 'pending' || appt.status === 'completed' || (appt.payment_status === 'unpaid' && appt.status !== 'cancelled')) && (
                    <View style={s.actions}>
                      {appt.payment_status === 'unpaid' && appt.status !== 'cancelled' && (
                        <TouchableOpacity
                          style={[s.actionBtn, s.actionBtnPrimary]}
                          onPress={() =>
                            router.push({
                              pathname: '/modals/payment',
                              params: { appointmentId: appt.id, amount: appt.price?.toString() ?? '0' },
                            })
                          }
                        >
                          <Ionicons name="card" size={16} color="#fff" />
                          <Text style={[s.actionBtnText, { color: '#fff' }]}>Plătește</Text>
                        </TouchableOpacity>
                      )}
                      
                      {appt.status === 'completed' && (
                        <TouchableOpacity
                          style={s.actionBtn}
                          onPress={() =>
                            router.push({
                              pathname: '/modals/receipt',
                              params: { appointmentId: appt.id },
                            })
                          }
                        >
                          <Ionicons name="document-text-outline" size={16} color={Colors.text} />
                          <Text style={s.actionBtnText}>Chitanță</Text>
                        </TouchableOpacity>
                      )}

                      {appt.status === 'pending' && (
                        <TouchableOpacity
                          style={s.actionBtn}
                          onPress={() => confirmCancel(appt.id)}
                        >
                          <Text style={[s.actionBtnText, { color: Colors.urgent }]}>{t('cancel')}</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}
                </PremiumCard>
              </Animated.View>
            );
          })
        )}
      </ScrollView>

      {/* FAB */}
      <TouchableOpacity style={s.fab} onPress={() => router.push('/modals/book-appointment')}>
        <Ionicons name="add" size={32} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

const getStyles = (Colors: any) => StyleSheet.create({
  container: { backgroundColor: Colors.background, flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: 100 },
  header: {
    backgroundColor: 'transparent',
    borderBottomColor: Colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingTop: 60,
  },
  headerTitle: {
    ...Typography.h1,
    marginBottom: 20,
    color: Colors.text,
  },
  tabs: {
    flexDirection: 'row',
    gap: 12,
  },
  tabBtn: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radius.round,
    paddingHorizontal: 20,
    paddingVertical: 10,
    flex: 1,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: Colors.text,
  },
  tabBtnText: { color: Colors.textMuted, fontSize: 13, fontWeight: '600' },
  tabBtnTextActive: { color: Colors.background, fontWeight: '700' },

  emptyWrap: { alignItems: 'center', paddingHorizontal: 40, paddingTop: 100 },
  emptyTitle: { ...Typography.h3, marginBottom: 8, textAlign: 'center', color: Colors.text },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 32,
    textAlign: 'center',
  },

  card: {
    marginBottom: Spacing.lg,
    padding: Spacing.xl,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  serviceType: {
    ...Typography.h2,
    color: Colors.text,
    flex: 1,
    paddingRight: 16,
    letterSpacing: -0.5,
  },
  statusBadge: {
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },
  serviceDesc: { color: Colors.textSecondary, fontSize: 14, lineHeight: 22, marginBottom: 16 },

  metaGrid: {
    gap: 8,
    marginBottom: 16,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaText: { color: Colors.textSecondary, fontSize: 13, fontWeight: '500' },

  priceRow: {
    borderTopColor: Colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
    marginBottom: 16,
  },
  priceLabel: { color: Colors.textSecondary, fontSize: 14, fontWeight: '600' },
  priceRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  payBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  payText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase' },
  priceVal: { color: Colors.text, fontSize: 18, fontWeight: '800' },

  actions: { flexDirection: 'row', gap: 12, borderTopColor: Colors.border, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 16 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.surfaceElevated,
    paddingVertical: 12,
    borderRadius: Radius.md,
  },
  actionBtnPrimary: {
    backgroundColor: Colors.blue,
  },
  actionBtnText: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '600',
  },

  fab: {
    alignItems: 'center',
    backgroundColor: Colors.blue,
    borderRadius: 32,
    bottom: 24,
    elevation: 8,
    height: 64,
    justifyContent: 'center',
    position: 'absolute',
    right: 24,
    shadowColor: Colors.blue,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    width: 64,
  },
});
