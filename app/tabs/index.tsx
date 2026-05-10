import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, RefreshControl,
} from 'react-native';
import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { supabase, Appointment, Vehicle } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Colors, Spacing, Radius, Typography } from '@/constants/theme';
import { KmBar } from '@/components/KmBar';

export default function HomeScreen() {
  const { vehicle, workshop, currentKm } = useStore();
  const [nextAppt, setNextAppt] = useState<Appointment | null>(null);
  const [refreshing, setRefreshing] = useState(false);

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
  const lastServiceKm = currentKm - ((currentKm % SERVICE_INTERVAL) || SERVICE_INTERVAL);
  const nextServiceKm = lastServiceKm + SERVICE_INTERVAL;
  const kmLeft = nextServiceKm - currentKm;

  const needsCalibration = vehicle && (!vehicle.last_calibrated_km || (currentKm - vehicle.last_calibrated_km) > 500);

  async function calibrate() {
    if (!vehicle) return;
    const { error } = await supabase
      .from('vehicles')
      .update({ 
        last_calibrated_km: currentKm,
        last_calibrated_at: new Date().toISOString() 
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
        <Text style={s.headerTitle}>{workshop?.name ?? 'Dashboard'}</Text>
      </View>

      {/* Calibration Alert */}
      {needsCalibration && (
        <View style={s.calibAlert}>
          <View style={{ flex: 1 }}>
            <Text style={s.calibTitle}>Verifică bordul</Text>
            <Text style={s.calibSub}>
              App arată {currentKm.toLocaleString('ro-RO')} km. Corespunde cu bordul?
            </Text>
          </View>
          <View style={s.calibActions}>
            <TouchableOpacity style={s.calibBtnNo} onPress={() => router.push('/modals/km-update')}>
              <Text style={s.calibBtnNoText}>Nu</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.calibBtnYes} onPress={calibrate}>
              <Text style={s.calibBtnYesText}>Da</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Bike card */}
      <View style={s.bikeCard}>
        <View style={s.bikeTop}>
          <View>
            <Text style={s.bikeName}>
              {vehicle ? `${vehicle.make} ${vehicle.model}` : 'Nicio motocicletă'}
            </Text>
            <Text style={s.bikeYear}>
              {vehicle ? `${vehicle.year}` : '—'}
            </Text>
            <Text style={s.bikeVin}>VIN: {vehicle?.vin ?? '—'}</Text>
          </View>
          <View style={s.activeBadge}>
            <Text style={s.activeBadgeText}>ACTIV</Text>
          </View>
        </View>

        {/* KM stats row */}
        <View style={s.statsRow}>
          <View style={s.stat}>
            <Text style={s.statVal}>{currentKm.toLocaleString('ro-RO')}</Text>
            <Text style={s.statLbl}>KM total</Text>
          </View>
          <View style={s.statDivider} />
          <View style={s.stat}>
            <Text style={s.statVal}>{kmLeft.toLocaleString('ro-RO')}</Text>
            <Text style={s.statLbl}>KM până la service</Text>
          </View>
          <View style={s.statDivider} />
          <View style={s.stat}>
            <Text style={s.statVal}>{nextServiceKm.toLocaleString('ro-RO')}</Text>
            <Text style={s.statLbl}>Următor service</Text>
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
          <Text style={s.apptLabel}>PROGRAMARE URMĂTOARE</Text>
          <Text style={s.apptTitle}>{nextAppt.service_type}</Text>
          <Text style={s.apptDate}>
            {new Date(nextAppt.scheduled_at).toLocaleDateString('ro-RO', {
              day: 'numeric', month: 'long', year: 'numeric',
            })}
            {' · '}
            {new Date(nextAppt.scheduled_at).toLocaleTimeString('ro-RO', {
              hour: '2-digit', minute: '2-digit',
            })}
          </Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          style={s.bookBtn}
          onPress={() => router.push('/modals/book-appointment')}
        >
          <Text style={s.bookBtnText}>+ Programează service</Text>
        </TouchableOpacity>
      )}

      {/* Quick actions */}
      <Text style={s.sectionTitle}>ACȚIUNI RAPIDE</Text>
      <View style={s.quickGrid}>
        <TouchableOpacity style={s.quickBtn} onPress={() => router.push('/tabs/history')}>
          <Text style={s.quickBtnTitle}>Istoric service</Text>
          <Text style={s.quickBtnSub}>Toate service-urile</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.quickBtn} onPress={() => router.push('/tabs/parts')}>
          <Text style={s.quickBtnTitle}>Stare piese</Text>
          <Text style={s.quickBtnSub}>Alerte & intervale</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingBottom: 40 },
  header: {
    paddingTop: 60, paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.lg, backgroundColor: '#111',
  },
  headerSub: { ...Typography.label, color: Colors.blue, marginBottom: 2 },
  headerTitle: { ...Typography.h2 },

  bikeCard: {
    margin: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    borderWidth: 0.5, borderColor: Colors.border,
  },
  calibAlert: {
    margin: Spacing.lg, marginBottom: 0,
    backgroundColor: Colors.blueDark,
    borderWidth: 0.5, borderColor: Colors.blueBorder,
    borderRadius: Radius.md, padding: 12,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  calibTitle: { color: Colors.blue, fontSize: 13, fontWeight: '700' },
  calibSub: { color: '#fff', fontSize: 11, marginTop: 2, opacity: 0.8 },
  calibActions: { flexDirection: 'row', gap: 8 },
  calibBtnNo: {
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 6, borderWidth: 0.5, borderColor: Colors.blueBorder,
  },
  calibBtnNoText: { color: Colors.blue, fontSize: 11, fontWeight: '600' },
  calibBtnYes: {
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 6, backgroundColor: Colors.blue,
  },
  calibBtnYesText: { color: '#fff', fontSize: 11, fontWeight: '600' },

  bikeTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.lg },
  bikeName: { ...Typography.h3 },
  bikeYear: { color: Colors.blue, fontSize: 11, marginTop: 2, fontWeight: '500' },
  bikeVin: { color: Colors.textMuted, fontSize: 9, letterSpacing: 1, marginTop: 2 },
  activeBadge: {
    backgroundColor: Colors.blueDark,
    borderWidth: 0.5, borderColor: Colors.blueBorder,
    borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  activeBadgeText: { color: Colors.blue, fontSize: 9, fontWeight: '700', letterSpacing: 0.8 },
  statsRow: { flexDirection: 'row', alignItems: 'center' },
  stat: { flex: 1, alignItems: 'center' },
  statVal: { color: Colors.text, fontSize: 14, fontWeight: '600' },
  statLbl: { color: Colors.textMuted, fontSize: 8, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2, textAlign: 'center' },
  statDivider: { width: 0.5, height: 32, backgroundColor: Colors.border },

  apptCard: {
    marginHorizontal: Spacing.lg, marginBottom: Spacing.lg,
    backgroundColor: Colors.blueDark,
    borderWidth: 0.5, borderColor: Colors.blueBorder,
    borderRadius: Radius.md, padding: Spacing.md,
  },
  apptLabel: { ...Typography.label, color: Colors.blue, marginBottom: 4 },
  apptTitle: { ...Typography.body, fontWeight: '600' },
  apptDate: { color: Colors.blue, fontSize: 11, marginTop: 3, opacity: 0.8 },

  bookBtn: {
    marginHorizontal: Spacing.lg, marginBottom: Spacing.lg,
    backgroundColor: Colors.blue,
    borderRadius: Radius.sm, padding: 14, alignItems: 'center',
  },
  bookBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },

  sectionTitle: { ...Typography.label, marginHorizontal: Spacing.lg, marginBottom: 10 },
  quickGrid: {
    flexDirection: 'row', gap: 10,
    marginHorizontal: Spacing.lg,
  },
  quickBtn: {
    flex: 1, backgroundColor: Colors.surface,
    borderWidth: 0.5, borderColor: Colors.border,
    borderRadius: Radius.md, padding: Spacing.md,
  },
  quickBtnTitle: { color: Colors.text, fontSize: 12, fontWeight: '500' },
  quickBtnSub: { color: Colors.textMuted, fontSize: 10, marginTop: 3 },
});
