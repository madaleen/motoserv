import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { supabase, Appointment } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Colors, Spacing, Radius, Typography } from '@/constants/theme';
import { format } from 'date-fns';
import { ro } from 'date-fns/locale';

export default function HistoryScreen() {
  const { vehicle } = useStore();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchHistory();
  }, [vehicle]);

  async function fetchHistory() {
    if (!vehicle) return;
    const { data } = await supabase
      .from('appointments')
      .select('*')
      .eq('vehicle_id', vehicle.id)
      .eq('status', 'completed')
      .order('scheduled_at', { ascending: false });
    setAppointments(data ?? []);
  }

  async function onRefresh() {
    setRefreshing(true);
    await fetchHistory();
    setRefreshing(false);
  }

  function getStatusStyle(status: string) {
    switch (status) {
      case 'paid':
        return { bg: Colors.successBg, color: Colors.success, label: 'PLĂTIT' };
      case 'unpaid':
        return { bg: Colors.urgentBg, color: Colors.urgent, label: 'NEPLĂTIT' };
      default:
        return { bg: Colors.surface, color: Colors.textSecondary, label: status.toUpperCase() };
    }
  }

  // Group by year
  const grouped: Record<string, Appointment[]> = {};
  appointments.forEach((a) => {
    const year = new Date(a.scheduled_at).getFullYear().toString();
    if (!grouped[year]) grouped[year] = [];
    grouped[year].push(a);
  });

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={s.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.blue} />
      }
    >
      <View style={s.header}>
        <Text style={s.title}>Istoric service</Text>
        <Text style={s.subtitle}>{appointments.length} înregistrări</Text>
      </View>

      {Object.keys(grouped)
        .sort((a, b) => Number(b) - Number(a))
        .map((year) => (
          <View key={year}>
            <Text style={s.yearLabel}>{year}</Text>
            {grouped[year].map((appt) => {
              const st = getStatusStyle(appt.payment_status);
              return (
                <View key={appt.id} style={s.card}>
                  <View style={s.cardTop}>
                    <View style={s.cardLeft}>
                      <Text style={s.cardName}>{appt.service_type}</Text>
                      <Text style={s.cardDate}>
                        {format(new Date(appt.scheduled_at), 'd MMM yyyy', { locale: ro })}
                      </Text>
                      <Text style={s.cardKm}>
                        la {appt.km_at_service.toLocaleString('ro-RO')} km
                      </Text>
                    </View>
                    <View style={s.cardRight}>
                      <Text style={s.cardPrice}>{appt.price} lei</Text>
                      <View style={[s.badge, { backgroundColor: st.bg }]}>
                        <Text style={[s.badgeText, { color: st.color }]}>{st.label}</Text>
                      </View>
                      <TouchableOpacity
                        style={s.receiptBtn}
                        onPress={() =>
                          router.push({
                            pathname: '/modals/receipt',
                            params: { appointmentId: appt.id },
                          })
                        }
                      >
                        <Text style={s.receiptBtnText}>Chitanță →</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  {appt.technician && (
                    <Text style={s.technician}>Tehnician: {appt.technician}</Text>
                  )}
                </View>
              );
            })}
          </View>
        ))}

      {appointments.length === 0 && (
        <View style={s.empty}>
          <Text style={s.emptyText}>Niciun service înregistrat încă.</Text>
        </View>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  badge: { borderRadius: 5, paddingHorizontal: 7, paddingVertical: 3 },
  badgeText: { fontSize: 8, fontWeight: '700', letterSpacing: 0.8 },
  card: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    borderWidth: 0.5,
    marginBottom: Spacing.sm,
    marginHorizontal: Spacing.lg,
    padding: Spacing.md,
  },
  cardDate: { color: Colors.textMuted, fontSize: 10, marginTop: 3 },
  cardKm: { color: Colors.textMuted, fontSize: 9, marginTop: 2 },

  cardLeft: { flex: 1 },
  cardName: { ...Typography.body, fontWeight: '500' },
  cardPrice: { color: Colors.text, fontSize: 13, fontWeight: '600' },
  cardRight: { alignItems: 'flex-end', gap: 5 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between' },
  container: { backgroundColor: Colors.background, flex: 1 },
  content: { paddingBottom: 40 },
  empty: { alignItems: 'center', marginTop: 80 },
  emptyText: { color: Colors.textMuted, fontSize: 13 },
  header: {
    backgroundColor: '#111',
    borderBottomColor: Colors.border,
    borderBottomWidth: 0.5,
    paddingBottom: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    paddingTop: 60,
  },
  receiptBtn: {
    borderColor: Colors.blueBorder,
    borderRadius: 5,
    borderWidth: 0.5,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  receiptBtnText: { color: Colors.blue, fontSize: 9 },
  subtitle: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  technician: { color: Colors.textMuted, fontSize: 9, marginTop: 8 },
  title: { ...Typography.h2 },
  yearLabel: {
    ...Typography.label,
    marginBottom: Spacing.sm,
    marginHorizontal: Spacing.xl,
    marginTop: Spacing.lg,
  },
});
