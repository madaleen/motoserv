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
} from 'react-native';
import { useState } from 'react';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Colors, Spacing, Radius, Typography } from '@/constants/theme';
import { format } from 'date-fns';
import { ro } from 'date-fns/locale';

export default function KmUpdateModal() {
  const { vehicle, currentKm, setCurrentKm } = useStore();
  const [km, setKm] = useState(currentKm.toString());
  const [loading, setLoading] = useState(false);

  async function saveKm() {
    const newKm = parseInt(km);
    if (!newKm || newKm < currentKm) {
      Alert.alert('Km invalid', 'Introdu o valoare mai mare decât cea curentă.');
      return;
    }
    if (!vehicle) return;

    setLoading(true);
    try {
      // Update vehicle current_km
      const { error: vErr } = await supabase
        .from('vehicles')
        .update({ current_km: newKm, km_updated_at: new Date().toISOString() })
        .eq('id', vehicle.id);
      if (vErr) throw vErr;

      // Log km history
      await supabase.from('km_updates').insert({
        vehicle_id: vehicle.id,
        km: newKm,
        recorded_at: new Date().toISOString(),
      });

      setCurrentKm(newKm);
      router.back();
    } catch (e: any) {
      Alert.alert('Eroare', e.message);
    } finally {
      setLoading(false);
    }
  }

  const lastUpdated = vehicle?.km_updated_at
    ? format(new Date(vehicle.km_updated_at), 'd MMM yyyy', { locale: ro })
    : '—';

  return (
    <KeyboardAvoidingView
      style={s.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Drag handle */}
      <View style={s.handle} />

      <View style={s.iconWrap}>
        <View style={s.icon}>
          <Text style={s.iconText}>⊙</Text>
        </View>
      </View>

      <Text style={s.title}>Câți km ai acum?</Text>
      <Text style={s.sub}>
        Actualizează odometrul pentru a recalcula{'\n'}termenele de schimb ale pieselor.
      </Text>

      <Text style={s.lastUpdate}>Ultima actualizare: {lastUpdated}</Text>
      <Text style={s.lastVal}>Valoarea anterioară: {currentKm.toLocaleString('ro-RO')} km</Text>

      <View style={s.inputWrap}>
        <Text style={s.inputLabel}>KM CURENȚI PE BORD</Text>
        <TextInput
          style={s.input}
          value={km}
          onChangeText={setKm}
          keyboardType="number-pad"
          selectTextOnFocus
          placeholder={currentKm.toString()}
          placeholderTextColor={Colors.textMuted}
        />
        <Text style={s.inputUnit}>km</Text>
      </View>

      <TouchableOpacity
        style={[s.confirmBtn, loading && s.btnDisabled]}
        onPress={saveKm}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={s.confirmBtnText}>Salvează și recalculează</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity style={s.skipBtn} onPress={() => router.back()}>
        <Text style={s.skipBtnText}>Amintește-mi mai târziu</Text>
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  btnDisabled: { opacity: 0.6 },
  confirmBtn: {
    alignItems: 'center',
    backgroundColor: Colors.blue,
    borderRadius: Radius.sm,
    marginBottom: 10,
    padding: 14,
  },
  confirmBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  container: {
    backgroundColor: Colors.surface,
    flex: 1,
    padding: Spacing.xl,
    paddingTop: Spacing.md,
  },
  handle: {
    alignSelf: 'center',
    backgroundColor: Colors.border,
    borderRadius: 2,
    height: 4,
    marginBottom: Spacing.xl,
    width: 36,
  },

  icon: {
    alignItems: 'center',
    backgroundColor: Colors.blueDark,
    borderColor: Colors.blueBorder,
    borderRadius: 14,
    borderWidth: 0.5,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  iconText: { color: Colors.blue, fontSize: 24 },
  iconWrap: { alignItems: 'center', marginBottom: Spacing.lg },
  input: {
    backgroundColor: Colors.background,
    borderColor: Colors.blueBorder,
    borderRadius: Radius.sm,
    borderWidth: 0.5,
    color: Colors.text,
    fontSize: 28,
    fontWeight: '700',
    padding: 16,
    textAlign: 'center',
  },

  inputLabel: { ...Typography.label, marginBottom: 8 },
  inputUnit: {
    bottom: 18,
    color: Colors.textMuted,
    fontSize: 13,
    position: 'absolute',
    right: 16,
  },
  inputWrap: { marginBottom: Spacing.lg, position: 'relative' },
  lastUpdate: { color: Colors.textMuted, fontSize: 11, textAlign: 'center' },

  lastVal: { color: Colors.textMuted, fontSize: 11, marginBottom: 24, textAlign: 'center' },
  skipBtn: {
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    borderWidth: 0.5,
    padding: 13,
  },
  skipBtnText: { color: Colors.textSecondary, fontSize: 13 },

  sub: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 20,
    textAlign: 'center',
  },
  title: { ...Typography.h2, marginBottom: 8, textAlign: 'center' },
});
