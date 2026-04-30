import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ActivityIndicator, Alert,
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
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={s.confirmBtnText}>Salvează și recalculează</Text>}
      </TouchableOpacity>

      <TouchableOpacity style={s.skipBtn} onPress={() => router.back()}>
        <Text style={s.skipBtnText}>Amintește-mi mai târziu</Text>
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1, backgroundColor: Colors.surface,
    padding: Spacing.xl, paddingTop: Spacing.md,
  },
  handle: {
    width: 36, height: 4, borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center', marginBottom: Spacing.xl,
  },
  iconWrap: { alignItems: 'center', marginBottom: Spacing.lg },
  icon: {
    width: 52, height: 52, borderRadius: 14,
    backgroundColor: Colors.blueDark, alignItems: 'center', justifyContent: 'center',
    borderWidth: 0.5, borderColor: Colors.blueBorder,
  },
  iconText: { fontSize: 24, color: Colors.blue },

  title: { ...Typography.h2, textAlign: 'center', marginBottom: 8 },
  sub: {
    color: Colors.textSecondary, fontSize: 13,
    textAlign: 'center', lineHeight: 20, marginBottom: 20,
  },
  lastUpdate: { color: Colors.textMuted, fontSize: 11, textAlign: 'center' },
  lastVal: { color: Colors.textMuted, fontSize: 11, textAlign: 'center', marginBottom: 24 },

  inputWrap: { position: 'relative', marginBottom: Spacing.lg },
  inputLabel: { ...Typography.label, marginBottom: 8 },
  input: {
    backgroundColor: Colors.background,
    borderWidth: 0.5, borderColor: Colors.blueBorder,
    borderRadius: Radius.sm, padding: 16,
    color: Colors.text, fontSize: 28, fontWeight: '700',
    textAlign: 'center',
  },
  inputUnit: {
    position: 'absolute', right: 16, bottom: 18,
    color: Colors.textMuted, fontSize: 13,
  },

  confirmBtn: {
    backgroundColor: Colors.blue, borderRadius: Radius.sm,
    padding: 14, alignItems: 'center', marginBottom: 10,
  },
  btnDisabled: { opacity: 0.6 },
  confirmBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },

  skipBtn: {
    backgroundColor: Colors.surface,
    borderWidth: 0.5, borderColor: Colors.border,
    borderRadius: Radius.sm, padding: 13, alignItems: 'center',
  },
  skipBtnText: { color: Colors.textSecondary, fontSize: 13 },
});
