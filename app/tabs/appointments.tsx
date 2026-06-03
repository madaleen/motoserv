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
import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { supabase, Appointment } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Colors, Spacing, Radius, Typography } from '@/constants/theme';
import { format } from 'date-fns';
import { ro } from 'date-fns/locale';

type Tab = 'upcoming' | 'past';

const STATUS_CONFIG: Record<string, { bg: string; color: string; label: string; border: string }> =
  {
    pending: { bg: '#1e1a00', color: Colors.warning, label: 'ÎN AȘTEPTARE', border: '#4a3800' },
    confirmed: {
      bg: Colors.blueDark,
      color: Colors.blue,
      label: 'CONFIRMAT',
      border: Colors.blueBorder,
    },
    completed: {
      bg: Colors.successBg,
      color: Colors.success,
      label: 'FINALIZAT',
      border: '#1a5c38',
    },
    cancelled: { bg: '#1a1a1a', color: Colors.textMuted, label: 'ANULAT', border: Colors.border },
  };

const PAYMENT_CONFIG: Record<string, { bg: string; color: string; label: string }> = {
  paid: { bg: Colors.successBg, color: Colors.success, label: 'PLĂTIT' },
  unpaid: { bg: Colors.urgentBg, color: Colors.urgent, label: 'NEPLĂTIT' },
};

export default function AppointmentsScreen() {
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
    Alert.alert('Anulezi programarea?', 'Această acțiune nu poate fi revocată.', [
      { text: 'Nu', style: 'cancel' },
      {
        text: 'Anulează programarea',
        style: 'destructive',
        onPress: () => cancelAppointment(id),
      },
    ]);
  }

  return (
    <View style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.headerSub}>MOTOSERV</Text>
        <Text style={s.headerTitle}>Programările mele</Text>

        {/* Tab switcher */}
        <View style={s.tabs}>
          {(['upcoming', 'past'] as Tab[]).map((t) => (
            <TouchableOpacity
              key={t}
              style={[s.tabBtn, tab === t && s.tabBtnActive]}
              onPress={() => setTab(t)}
            >
              <Text style={[s.tabBtnText, tab === t && s.tabBtnTextActive]}>
                {t === 'upcoming' ? 'Viitoare' : 'Trecute'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.blue} />
        }
      >
        {loading ? (
          <View style={s.emptyWrap}>
            <ActivityIndicator color={Colors.blue} size="large" />
          </View>
        ) : appointments.length === 0 ? (
          <View style={s.emptyWrap}>
            <Text style={s.emptyEmoji}>{tab === 'upcoming' ? '📅' : '📋'}</Text>
            <Text style={s.emptyTitle}>
              {tab === 'upcoming' ? 'Nicio programare viitoare' : 'Niciun istoric'}
            </Text>
            <Text style={s.emptyText}>
              {tab === 'upcoming'
                ? 'Programează un service nou pentru motocicleta ta.'
                : 'Programările finalizate vor apărea aici.'}
            </Text>
            {tab === 'upcoming' && (
              <TouchableOpacity
                style={s.bookBtn}
                onPress={() => router.push('/modals/book-appointment')}
              >
                <Text style={s.bookBtnText}>+ Programează acum</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          appointments.map((appt) => {
            const sc = STATUS_CONFIG[appt.status] ?? STATUS_CONFIG.pending;
            const pc = PAYMENT_CONFIG[appt.payment_status] ?? PAYMENT_CONFIG.unpaid;
            const date = format(new Date(appt.scheduled_at), 'EEEE, d MMM yyyy', { locale: ro });
            const time = format(new Date(appt.scheduled_at), 'HH:mm', { locale: ro });

            return (
              <View key={appt.id} style={[s.card, { borderLeftColor: sc.color }]}>
                {/* Top row */}
                <View style={s.cardHead}>
                  <View style={[s.statusBadge, { backgroundColor: sc.bg, borderColor: sc.border }]}>
                    <Text style={[s.statusText, { color: sc.color }]}>{sc.label}</Text>
                  </View>
                  <View style={[s.payBadge, { backgroundColor: pc.bg }]}>
                    <Text style={[s.payText, { color: pc.color }]}>{pc.label}</Text>
                  </View>
                </View>

                {/* Service info */}
                <Text style={s.serviceType}>{appt.service_type}</Text>
                {appt.service_description ? (
                  <Text style={s.serviceDesc} numberOfLines={2}>
                    {appt.service_description}
                  </Text>
                ) : null}

                {/* Date & time */}
                <View style={s.dateRow}>
                  <Text style={s.dateIcon}>🗓</Text>
                  <Text style={s.dateText}>
                    {date} · {time}
                  </Text>
                </View>

                {appt.km_at_service > 0 && (
                  <View style={s.dateRow}>
                    <Text style={s.dateIcon}>📍</Text>
                    <Text style={s.dateText}>{appt.km_at_service.toLocaleString('ro-RO')} km</Text>
                  </View>
                )}

                {/* Price */}
                {appt.price > 0 && (
                  <View style={s.priceRow}>
                    <Text style={s.priceLabel}>Total</Text>
                    <Text style={s.priceVal}>{appt.price} lei</Text>
                  </View>
                )}

                {/* Actions */}
                <View style={s.actions}>
                  {appt.payment_status === 'unpaid' && appt.status !== 'cancelled' && (
                    <TouchableOpacity
                      style={s.payBtn}
                      onPress={() =>
                        router.push({
                          pathname: '/modals/payment',
                          params: { appointmentId: appt.id, amount: appt.price?.toString() ?? '0' },
                        })
                      }
                    >
                      <Text style={s.payBtnText}>💳 Plătește</Text>
                    </TouchableOpacity>
                  )}
                  {appt.status === 'completed' && (
                    <TouchableOpacity
                      style={s.receiptBtn}
                      onPress={() =>
                        router.push({
                          pathname: '/modals/receipt',
                          params: { appointmentId: appt.id },
                        })
                      }
                    >
                      <Text style={s.receiptBtnText}>📄 Chitanță</Text>
                    </TouchableOpacity>
                  )}
                  {appt.status === 'pending' && (
                    <TouchableOpacity style={s.cancelBtn} onPress={() => confirmCancel(appt.id)}>
                      <Text style={s.cancelBtnText}>Anulează</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* FAB */}
      <TouchableOpacity style={s.fab} onPress={() => router.push('/modals/book-appointment')}>
        <Text style={s.fabText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  bookBtn: {
    backgroundColor: Colors.blue,
    borderRadius: Radius.sm,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },

  bookBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  cancelBtn: {
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    borderWidth: 0.5,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  cancelBtnText: { color: Colors.textMuted, fontSize: 11 },

  card: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderLeftWidth: 3,
    borderRadius: Radius.md,
    borderWidth: 0.5,
    marginBottom: 12,
    padding: Spacing.md,
  },
  cardHead: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  container: { backgroundColor: Colors.background, flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: 100 },
  dateIcon: { fontSize: 12 },

  dateRow: { alignItems: 'center', flexDirection: 'row', gap: 6, marginBottom: 4 },
  dateText: { color: Colors.textSecondary, fontSize: 12 },
  emptyEmoji: { fontSize: 48, marginBottom: 14 },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 20,
    textAlign: 'center',
  },
  emptyTitle: { ...Typography.h3, marginBottom: 8, textAlign: 'center' },
  emptyWrap: { alignItems: 'center', paddingHorizontal: 40, paddingTop: 60 },

  fab: {
    alignItems: 'center',
    backgroundColor: Colors.blue,
    borderRadius: 28,
    bottom: 20,
    elevation: 8,
    height: 56,
    justifyContent: 'center',
    position: 'absolute',
    right: 20,
    shadowColor: Colors.blue,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    width: 56,
  },
  fabText: { color: '#fff', fontSize: 28, lineHeight: 32 },
  header: {
    backgroundColor: '#111',
    borderBottomColor: Colors.border,
    borderBottomWidth: 0.5,
    paddingBottom: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    paddingTop: 60,
  },
  headerSub: { ...Typography.label, color: Colors.blue, marginBottom: 2 },
  headerTitle: { ...Typography.h2, marginBottom: 14 },
  payBadge: {
    borderRadius: 5,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },

  payBtn: {
    alignItems: 'center',
    backgroundColor: Colors.blue,
    borderRadius: Radius.sm,
    flex: 1,
    padding: 10,
  },
  payBtnText: { color: '#fff', fontSize: 12, fontWeight: '600' },

  payText: { fontSize: 8, fontWeight: '700', letterSpacing: 0.8 },
  priceLabel: { color: Colors.textSecondary, fontSize: 12 },
  priceRow: {
    borderTopColor: Colors.border,
    borderTopWidth: 0.5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
  },

  priceVal: { color: Colors.text, fontSize: 14, fontWeight: '700' },
  receiptBtn: {
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderColor: Colors.blueBorder,
    borderRadius: Radius.sm,
    borderWidth: 0.5,
    flex: 1,
    padding: 10,
  },
  receiptBtnText: { color: Colors.blue, fontSize: 12, fontWeight: '500' },

  serviceDesc: { color: Colors.textSecondary, fontSize: 12, lineHeight: 18, marginBottom: 10 },
  serviceType: { ...Typography.h3, marginBottom: 4 },
  statusBadge: {
    borderRadius: 5,
    borderWidth: 0.5,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  statusText: { fontSize: 8, fontWeight: '700', letterSpacing: 0.8 },
  tabBtn: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    borderWidth: 0.5,
    paddingHorizontal: 16,
    paddingVertical: 7,
  },
  tabBtnActive: {
    backgroundColor: Colors.blueDark,
    borderColor: Colors.blue,
  },
  tabBtnText: { color: Colors.textMuted, fontSize: 12, fontWeight: '500' },

  tabBtnTextActive: { color: Colors.blue },
  tabs: {
    flexDirection: 'row',
    gap: 8,
  },
});
