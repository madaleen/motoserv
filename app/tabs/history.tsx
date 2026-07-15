import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { useEffect, useState, useMemo } from 'react';
import { router } from 'expo-router';
import { supabase, Appointment } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Spacing, Radius, Typography, useThemeColors } from '@/constants/theme';
import { format } from 'date-fns';
import { ro, enUS, de, es, it, nl, fr, pt } from 'date-fns/locale';
import { useTranslation } from '@/i18n';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { PremiumCard } from '@/components/PremiumCard';
import { Ionicons } from '@expo/vector-icons';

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

export default function HistoryScreen() {
  const { t, language } = useTranslation();
  const Colors = useThemeColors();
  const s = useMemo(() => getStyles(Colors), [Colors]);
  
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
        return { color: Colors.success, label: t('statusPaid') };
      case 'unpaid':
        return { color: Colors.urgent, label: t('statusUnpaid') };
      default:
        return { color: Colors.textMuted, label: status.toUpperCase() };
    }
  }

  // Group by year
  const grouped: Record<string, Appointment[]> = {};
  appointments.forEach((a) => {
    const year = new Date(a.scheduled_at).getFullYear().toString();
    if (!grouped[year]) grouped[year] = [];
    grouped[year].push(a);
  });

  const dateLocale = getLocale(language);

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={s.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.blue} />
      }
    >
      <Animated.View entering={FadeInDown.duration(500)} style={s.header}>
        <Text style={s.title}>{t('history')}</Text>
        <Text style={s.subtitle}>{appointments.length} records</Text>
      </Animated.View>

      {Object.keys(grouped)
        .sort((a, b) => Number(b) - Number(a))
        .map((year, yearIndex) => (
          <View key={year}>
            <Animated.Text entering={FadeInUp.delay(yearIndex * 100).duration(500)} style={s.yearLabel}>
              {year}
            </Animated.Text>
            
            {grouped[year].map((appt, apptIndex) => {
              const st = getStatusStyle(appt.payment_status);
              return (
                <Animated.View key={appt.id} entering={FadeInUp.delay((yearIndex * 100) + (apptIndex * 50)).duration(500)}>
                  <PremiumCard intensity={40} style={s.card}>
                    <View style={s.cardTop}>
                      <View style={s.cardLeft}>
                        <Text style={s.cardName}>{appt.service_type}</Text>
                        <View style={s.metaRow}>
                          <Ionicons name="calendar-outline" size={12} color={Colors.textMuted} />
                          <Text style={s.cardDate}>
                            {format(new Date(appt.scheduled_at), 'd MMM', { locale: dateLocale })}
                          </Text>
                          <View style={s.dot} />
                          <Ionicons name="speedometer-outline" size={12} color={Colors.textMuted} />
                          <Text style={s.cardKm}>
                            {appt.km_at_service.toLocaleString(language)} km
                          </Text>
                        </View>
                      </View>
                      <View style={s.cardRight}>
                        <Text style={s.cardPrice}>{appt.price} lei</Text>
                        <Text style={[s.paymentStatus, { color: st.color }]}>{st.label}</Text>
                      </View>
                    </View>

                    <View style={s.cardBottom}>
                      {appt.technician ? (
                        <Text style={s.technician}>
                          <Ionicons name="person-outline" size={12} color={Colors.textMuted} /> {appt.technician}
                        </Text>
                      ) : (
                        <View />
                      )}
                      <TouchableOpacity
                        style={s.receiptBtn}
                        onPress={() =>
                          router.push({
                            pathname: '/modals/receipt',
                            params: { appointmentId: appt.id },
                          })
                        }
                      >
                        <Text style={s.receiptBtnText}>View Receipt</Text>
                        <Ionicons name="chevron-forward" size={12} color={Colors.text} />
                      </TouchableOpacity>
                    </View>
                  </PremiumCard>
                </Animated.View>
              );
            })}
          </View>
        ))}

      {appointments.length === 0 && (
        <Animated.View entering={FadeInUp.duration(500)} style={s.empty}>
          <Ionicons name="time-outline" size={48} color={Colors.textMuted} style={{ marginBottom: 16 }} />
          <Text style={s.emptyText}>No service history yet.</Text>
        </Animated.View>
      )}
    </ScrollView>
  );
}

const getStyles = (Colors: any) => StyleSheet.create({
  container: { backgroundColor: Colors.background, flex: 1 },
  content: { paddingBottom: 40 },
  header: {
    backgroundColor: 'transparent',
    paddingBottom: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    paddingTop: 60,
  },
  title: { ...Typography.h1, color: Colors.text },
  subtitle: { color: Colors.textSecondary, fontSize: 13, marginTop: 4, fontWeight: '500' },
  
  yearLabel: {
    ...Typography.label,
    marginBottom: Spacing.md,
    marginHorizontal: Spacing.xl,
    marginTop: Spacing.lg,
    color: Colors.textMuted,
    fontSize: 12,
  },

  card: {
    marginBottom: Spacing.md,
    marginHorizontal: Spacing.lg,
    padding: Spacing.lg,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardLeft: { flex: 1, paddingRight: 16 },
  cardName: { ...Typography.h2, fontSize: 18, color: Colors.text, marginBottom: 8 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardDate: { color: Colors.textSecondary, fontSize: 13, fontWeight: '500' },
  dot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: Colors.border, marginHorizontal: 2 },
  cardKm: { color: Colors.textSecondary, fontSize: 13, fontWeight: '500' },

  cardRight: { alignItems: 'flex-end', gap: 4 },
  cardPrice: { color: Colors.text, fontSize: 16, fontWeight: '700' },
  paymentStatus: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },

  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 16,
    borderTopColor: Colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  technician: { color: Colors.textMuted, fontSize: 12, fontWeight: '500' },
  receiptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  receiptBtnText: { color: Colors.text, fontSize: 12, fontWeight: '600' },

  empty: { alignItems: 'center', marginTop: 100 },
  emptyText: { color: Colors.textSecondary, fontSize: 14 },
});
