import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, RefreshControl, ActivityIndicator, Alert,
} from 'react-native';
import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { supabase, Appointment } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Colors, Spacing, Radius, Typography } from '@/constants/theme';
import { format } from 'date-fns';
import { ro } from 'date-fns/locale';

type Tab = 'upcoming' | 'past';

const STATUS_CONFIG: Record<string, { bg: string; color: string; label: string; border: string }> = {
  pending:   { bg: '#1e1a00', color: Colors.warning,   label: 'ÎN AȘTEPTARE', border: '#4a3800' },
  confirmed: { bg: Colors.blueDark, color: Colors.blue, label: 'CONFIRMAT',    border: Colors.blueBorder },
  completed: { bg: Colors.successBg, color: Colors.success, label: 'FINALIZAT', border: '#1a5c38' },
  cancelled: { bg: '#1a1a1a', color: Colors.textMuted,  label: 'ANULAT',       border: Colors.border },
};

const PAYMENT_CONFIG: Record<string, { bg: string; color: string; label: string }> = {
  paid:   { bg: Colors.successBg, color: Colors.success, label: 'PLĂTIT' },
  unpaid: { bg: Colors.urgentBg,  color: Colors.urgent,  label: 'NEPLĂTIT' },
};

export default function AppointmentsScreen() {
  const { vehicle } = useStore();
  const [tab, setTab] = useState<Tab>('upcoming');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => { fetchAppointments(); }, [vehicle, tab]);

  async function fetchAppointments() {
    if (!vehicle) { setLoading(false); return; }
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
    await supabase
      .from('appointments')
      .update({ status: 'cancelled' })
      .eq('id', id);
    fetchAppointments();
  }

  function confirmCancel(id: string) {
    Alert.alert(
      'Anulezi programarea?',
      'Această acțiune nu poate fi revocată.',
      [
        { text: 'Nu', style: 'cancel' },
        {
          text: 'Anulează programarea',
          style: 'destructive',
          onPress: () => cancelAppointment(id),
        },
      ]
    );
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
                  <Text style={s.serviceDesc} numberOfLines={2}>{appt.service_description}</Text>
                ) : null}

                {/* Date & time */}
                <View style={s.dateRow}>
                  <Text style={s.dateIcon}>🗓</Text>
                  <Text style={s.dateText}>{date} · {time}</Text>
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
                      onPress={() => router.push({
                        pathname: '/modals/payment',
                        params: { appointmentId: appt.id, amount: appt.price?.toString() ?? '0' },
                      })}
                    >
                      <Text style={s.payBtnText}>💳 Plătește</Text>
                    </TouchableOpacity>
                  )}
                  {appt.status === 'completed' && (
                    <TouchableOpacity
                      style={s.receiptBtn}
                      onPress={() => router.push({
                        pathname: '/modals/receipt',
                        params: { appointmentId: appt.id },
                      })}
                    >
                      <Text style={s.receiptBtnText}>📄 Chitanță</Text>
                    </TouchableOpacity>
                  )}
                  {appt.status === 'pending' && (
                    <TouchableOpacity
                      style={s.cancelBtn}
                      onPress={() => confirmCancel(appt.id)}
                    >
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
      <TouchableOpacity
        style={s.fab}
        onPress={() => router.push('/modals/book-appointment')}
      >
        <Text style={s.fabText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.lg, paddingBottom: 100 },

  header: {
    paddingTop: 60, paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.lg, backgroundColor: '#111',
    borderBottomWidth: 0.5, borderBottomColor: Colors.border,
  },
  headerSub: { ...Typography.label, color: Colors.blue, marginBottom: 2 },
  headerTitle: { ...Typography.h2, marginBottom: 14 },

  tabs: {
    flexDirection: 'row', gap: 8,
  },
  tabBtn: {
    paddingHorizontal: 16, paddingVertical: 7,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surface,
    borderWidth: 0.5, borderColor: Colors.border,
  },
  tabBtnActive: {
    backgroundColor: Colors.blueDark,
    borderColor: Colors.blue,
  },
  tabBtnText: { color: Colors.textMuted, fontSize: 12, fontWeight: '500' },
  tabBtnTextActive: { color: Colors.blue },

  emptyWrap: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 40 },
  emptyEmoji: { fontSize: 48, marginBottom: 14 },
  emptyTitle: { ...Typography.h3, marginBottom: 8, textAlign: 'center' },
  emptyText: {
    color: Colors.textSecondary, fontSize: 13,
    textAlign: 'center', lineHeight: 20, marginBottom: 20,
  },
  bookBtn: {
    backgroundColor: Colors.blue,
    borderRadius: Radius.sm, paddingHorizontal: 20, paddingVertical: 12,
  },
  bookBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },

  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md, padding: Spacing.md,
    borderWidth: 0.5, borderColor: Colors.border,
    borderLeftWidth: 3, marginBottom: 12,
  },
  cardHead: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  statusBadge: {
    borderRadius: 5, paddingHorizontal: 7, paddingVertical: 3,
    borderWidth: 0.5,
  },
  statusText: { fontSize: 8, fontWeight: '700', letterSpacing: 0.8 },
  payBadge: {
    borderRadius: 5, paddingHorizontal: 7, paddingVertical: 3,
  },
  payText: { fontSize: 8, fontWeight: '700', letterSpacing: 0.8 },

  serviceType: { ...Typography.h3, marginBottom: 4 },
  serviceDesc: { color: Colors.textSecondary, fontSize: 12, lineHeight: 18, marginBottom: 10 },

  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  dateIcon: { fontSize: 12 },
  dateText: { color: Colors.textSecondary, fontSize: 12 },

  priceRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    marginTop: 10, paddingTop: 10,
    borderTopWidth: 0.5, borderTopColor: Colors.border,
  },
  priceLabel: { color: Colors.textSecondary, fontSize: 12 },
  priceVal: { color: Colors.text, fontSize: 14, fontWeight: '700' },

  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  payBtn: {
    flex: 1, backgroundColor: Colors.blue,
    borderRadius: Radius.sm, padding: 10, alignItems: 'center',
  },
  payBtnText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  receiptBtn: {
    flex: 1, backgroundColor: Colors.surface,
    borderWidth: 0.5, borderColor: Colors.blueBorder,
    borderRadius: Radius.sm, padding: 10, alignItems: 'center',
  },
  receiptBtnText: { color: Colors.blue, fontSize: 12, fontWeight: '500' },
  cancelBtn: {
    borderWidth: 0.5, borderColor: Colors.border,
    borderRadius: Radius.sm, paddingHorizontal: 14, paddingVertical: 10,
  },
  cancelBtnText: { color: Colors.textMuted, fontSize: 11 },

  fab: {
    position: 'absolute', right: 20, bottom: 20,
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: Colors.blue,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: Colors.blue, shadowOpacity: 0.5,
    shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  fabText: { color: '#fff', fontSize: 28, lineHeight: 32 },
});
