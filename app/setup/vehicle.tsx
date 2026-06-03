import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { useState, useEffect } from 'react';
import { router, useNavigation } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Colors, Spacing, Radius, Typography } from '@/constants/theme';
import { DeviceBridge } from '../modals/bluetooth-scan';

const POPULAR_MAKES = ['BMW', 'Honda', 'Yamaha', 'Kawasaki', 'Suzuki', 'Ducati', 'KTM', 'Triumph'];

export default function VehicleSetupScreen() {
  const { session, workshop, setVehicle } = useStore();
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [vin, setVin] = useState('');
  const [km, setKm] = useState('');
  const [btDevice, setBtDevice] = useState<{ id: string; name: string } | null>(null);
  const [loading, setLoading] = useState(false);

  // Check for selected device when returning from modal
  useEffect(() => {
    if (DeviceBridge.selectedDevice) {
      setBtDevice(DeviceBridge.selectedDevice);
    }
  }, [DeviceBridge.selectedDevice]);

  async function saveVehicle() {
    if (!make.trim() || !model.trim()) {
      Alert.alert('Date incomplete', 'Marca și modelul sunt obligatorii.');
      return;
    }
    const kmVal = parseInt(km) || 0;
    const yearVal = parseInt(year) || new Date().getFullYear();

    if (!session?.user) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('vehicles')
        .insert({
          user_id: session.user.id,
          workshop_id: workshop?.id ?? null,
          make: make.trim(),
          model: model.trim(),
          year: yearVal,
          vin: vin.trim().toUpperCase() || null,
          current_km: kmVal,
          km_updated_at: new Date().toISOString(),
          bluetooth_id: btDevice?.id || null,
        })
        .select()
        .single();

      if (error) throw error;

      // Log initial km
      await supabase.from('km_updates').insert({
        vehicle_id: data.id,
        km: kmVal,
      });

      setVehicle(data);
      router.replace('/tabs');
    } catch (e: any) {
      Alert.alert('Eroare', e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={s.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={s.header}>
          <Text style={s.emoji}>🏍️</Text>
          <Text style={s.title}>Adaugă motocicleta</Text>
          <Text style={s.subtitle}>
            Introdu datele motocicletei tale pentru a-ți personaliza experiența.
          </Text>
        </View>

        {/* Quick brand picker */}
        <Text style={s.sectionLabel}>MARCĂ POPULARĂ</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.brandRow}
        >
          {POPULAR_MAKES.map((b) => (
            <TouchableOpacity
              key={b}
              style={[s.brandChip, make === b && s.brandChipActive]}
              onPress={() => setMake(b)}
            >
              <Text style={[s.brandChipText, make === b && s.brandChipTextActive]}>{b}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Form */}
        <View style={s.form}>
          <View style={s.row}>
            <View style={[s.field, { flex: 1.2 }]}>
              <Text style={s.label}>MARCĂ *</Text>
              <TextInput
                style={s.input}
                placeholder="BMW, Honda..."
                placeholderTextColor={Colors.textMuted}
                value={make}
                onChangeText={setMake}
                autoCapitalize="words"
              />
            </View>
            <View style={[s.field, { flex: 1 }]}>
              <Text style={s.label}>AN</Text>
              <TextInput
                style={s.input}
                placeholder="2022"
                placeholderTextColor={Colors.textMuted}
                value={year}
                onChangeText={setYear}
                keyboardType="number-pad"
                maxLength={4}
              />
            </View>
          </View>

          <View style={s.field}>
            <Text style={s.label}>MODEL *</Text>
            <TextInput
              style={s.input}
              placeholder="R 1250 GS, CBR 600..."
              placeholderTextColor={Colors.textMuted}
              value={model}
              onChangeText={setModel}
              autoCapitalize="words"
            />
          </View>

          <View style={s.field}>
            <Text style={s.label}>SERIE VIN (opțional)</Text>
            <TextInput
              style={s.input}
              placeholder="WB10A0304MZ123456"
              placeholderTextColor={Colors.textMuted}
              value={vin}
              onChangeText={setVin}
              autoCapitalize="characters"
              maxLength={17}
            />
          </View>

          <View style={s.field}>
            <Text style={s.label}>KM CURENȚI PE BORD</Text>
            <View style={s.kmInputWrap}>
              <TextInput
                style={[s.input, s.kmInput]}
                placeholder="24500"
                placeholderTextColor={Colors.textMuted}
                value={km}
                onChangeText={setKm}
                keyboardType="number-pad"
              />
              <Text style={s.kmUnit}>km</Text>
            </View>
          </View>

          {/* Bluetooth Link */}
          <View style={s.field}>
            <Text style={s.label}>CONEXIUNE INTELIGENTĂ (Opțional)</Text>
            <TouchableOpacity
              style={[s.btCard, btDevice && s.btCardActive]}
              onPress={() => router.push('/modals/bluetooth-scan')}
            >
              <View style={s.btIcon}>
                <Text style={{ fontSize: 18 }}>{btDevice ? '✅' : '📡'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.btTitle}>
                  {btDevice ? btDevice.name : 'Conectează Bluetooth-ul motocicletei'}
                </Text>
                <Text style={s.btSub}>
                  {btDevice ? 'Tracking-ul va porni automat' : 'Apasă pentru a scana dispozitive'}
                </Text>
              </View>
              {!btDevice && <Text style={s.btAction}>CONECTEAZĂ</Text>}
            </TouchableOpacity>
          </View>
        </View>

        {/* Actions */}
        <TouchableOpacity
          style={[s.saveBtn, loading && s.btnDisabled]}
          onPress={saveVehicle}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={s.saveBtnText}>Salvează și continuă →</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={s.skipBtn} onPress={() => router.replace('/tabs')}>
          <Text style={s.skipBtnText}>Adaugă mai târziu</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  brandChip: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    borderWidth: 0.5,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  brandChipActive: {
    backgroundColor: Colors.blueDark,
    borderColor: Colors.blue,
  },

  brandChipText: { color: Colors.textSecondary, fontSize: 12, fontWeight: '500' },
  brandChipTextActive: { color: Colors.blue },
  brandRow: { gap: 8, marginBottom: Spacing.xl, paddingRight: Spacing.xl },
  btAction: { color: Colors.blue, fontSize: 10, fontWeight: '700' },

  btCard: {
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    borderWidth: 0.5,
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
    padding: 12,
  },
  btCardActive: {
    backgroundColor: Colors.blueDark,
    borderColor: Colors.blue,
  },
  btIcon: {
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: 10,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  btSub: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  btTitle: { color: Colors.text, fontSize: 13, fontWeight: '600' },
  btnDisabled: { opacity: 0.5 },

  container: { backgroundColor: Colors.background, flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: 40, paddingTop: 60 },
  emoji: { fontSize: 48, marginBottom: 14 },
  field: { marginBottom: 14 },
  form: { gap: 4 },
  header: { alignItems: 'center', marginBottom: 28 },
  input: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    borderWidth: 0.5,
    color: Colors.text,
    fontSize: 14,
    padding: 13,
  },
  kmInput: { paddingRight: 40 },

  kmInputWrap: { position: 'relative' },
  kmUnit: {
    color: Colors.textMuted,
    fontSize: 13,
    position: 'absolute',
    right: 13,
    top: 13,
  },
  label: { ...Typography.label, marginBottom: 6 },
  row: { flexDirection: 'row', gap: 10 },
  saveBtn: {
    alignItems: 'center',
    backgroundColor: Colors.blue,
    borderRadius: Radius.sm,
    marginBottom: 10,
    marginTop: 10,
    padding: 15,
  },
  saveBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },

  sectionLabel: { ...Typography.label, marginBottom: 10 },
  skipBtn: {
    alignItems: 'center',
    padding: 13,
  },
  skipBtnText: { color: Colors.textMuted, fontSize: 13 },

  subtitle: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
  title: { ...Typography.h1, marginBottom: 8 },
});
