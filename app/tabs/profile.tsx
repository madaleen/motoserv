import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Switch, Alert, ActivityIndicator,
} from 'react-native';
import { useState } from 'react';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Colors, Spacing, Radius, Typography } from '@/constants/theme';
import { format } from 'date-fns';
import { ro } from 'date-fns/locale';

export default function ProfileScreen() {
  const { user, session, vehicle, workshop, setSession, setVehicle, setWorkshop } = useStore();
  const [notifications, setNotifications] = useState(true);
  const [kmReminders, setKmReminders] = useState(true);
  const [signingOut, setSigningOut] = useState(false);

  const displayName = user?.user_metadata?.full_name
    ?? user?.user_metadata?.name
    ?? user?.email?.split('@')[0]
    ?? 'Utilizator';

  const avatar = user?.user_metadata?.avatar_url ?? null;
  const initials = displayName.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase();

  async function signOut() {
    Alert.alert(
      'Deconectare',
      'Ești sigur că vrei să te deconectezi?',
      [
        { text: 'Anulează', style: 'cancel' },
        {
          text: 'Deconectează-mă',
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
      ]
    );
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
    label, sub, value, onChange,
  }: { label: string; sub: string; value: boolean; onChange: (v: boolean) => void }) {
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

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.headerSub}>MOTOSERV</Text>
        <Text style={s.headerTitle}>Profilul meu</Text>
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
              <Text style={s.providerText}>
                via {user.app_metadata.provider}
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* Vehicle */}
      <Section title="MOTOCICLETA MEA">
        {vehicle ? (
          <>
            <InfoRow label="Marcă / Model" value={`${vehicle.make} ${vehicle.model}`} />
            <InfoRow label="An fabricație" value={vehicle.year?.toString() ?? '—'} />
            <InfoRow label="VIN" value={vehicle.vin || '—'} />
            <InfoRow
              label="KM curenți"
              value={`${vehicle.current_km?.toLocaleString('ro-RO')} km`}
            />
            <InfoRow
              label="Actualizat"
              value={vehicle.km_updated_at
                ? format(new Date(vehicle.km_updated_at), 'd MMM yyyy', { locale: ro })
                : '—'}
            />
            <TouchableOpacity
              style={s.editBtn}
              onPress={() => router.push('/modals/km-update')}
            >
              <Text style={s.editBtnText}>✏️  Actualizează km</Text>
            </TouchableOpacity>
          </>
        ) : (
          <View style={s.emptyCard}>
            <Text style={s.emptyText}>Nicio motocicletă adăugată</Text>
            <TouchableOpacity
              style={s.addBtn}
              onPress={() => router.replace('/setup/vehicle')}
            >
              <Text style={s.addBtnText}>+ Adaugă motocicletă</Text>
            </TouchableOpacity>
          </View>
        )}
      </Section>

      {/* Workshop */}
      {workshop && (
        <Section title="SERVICE-UL MEU">
          <InfoRow label="Denumire" value={workshop.name} />
          {workshop.address && <InfoRow label="Adresă" value={workshop.address} />}
          {workshop.phone && <InfoRow label="Telefon" value={workshop.phone} />}
          {workshop.email && <InfoRow label="Email" value={workshop.email} />}
        </Section>
      )}

      {/* Notifications */}
      <Section title="NOTIFICĂRI">
        <ToggleRow
          label="Notificări programări"
          sub="Confirmare și reminder 24h înainte"
          value={notifications}
          onChange={setNotifications}
        />
        <View style={s.toggleDivider} />
        <ToggleRow
          label="Reminder km"
          sub="La fiecare 14 zile"
          value={kmReminders}
          onChange={setKmReminders}
        />
      </Section>

      {/* Account */}
      <Section title="CONT">
        <TouchableOpacity
          style={s.menuRow}
          onPress={() => Alert.alert('Termeni', 'Deschide termenii și condițiile.')}
        >
          <Text style={s.menuRowText}>Termeni și condiții</Text>
          <Text style={s.menuRowArrow}>›</Text>
        </TouchableOpacity>
        <View style={s.toggleDivider} />
        <TouchableOpacity
          style={s.menuRow}
          onPress={() => Alert.alert('Confidențialitate', 'Politica de confidențialitate.')}
        >
          <Text style={s.menuRowText}>Politica de confidențialitate</Text>
          <Text style={s.menuRowArrow}>›</Text>
        </TouchableOpacity>
        <View style={s.toggleDivider} />
        <TouchableOpacity
          style={s.menuRow}
          onPress={() => Alert.alert('Versiune', 'MotoServ v1.0.0')}
        >
          <Text style={s.menuRowText}>Versiune aplicație</Text>
          <Text style={[s.menuRowArrow, { color: Colors.textMuted, fontSize: 12 }]}>v1.0.0</Text>
        </TouchableOpacity>
      </Section>

      {/* Sign out */}
      <TouchableOpacity
        style={[s.signOutBtn, signingOut && { opacity: 0.5 }]}
        onPress={signOut}
        disabled={signingOut}
      >
        {signingOut
          ? <ActivityIndicator color={Colors.urgent} size="small" />
          : <Text style={s.signOutText}>Deconectare</Text>}
      </TouchableOpacity>

      <Text style={s.buildInfo}>MotoServ · Platforma de service pentru motociclete</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingBottom: 40 },

  header: {
    paddingTop: 60, paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.lg, backgroundColor: '#111',
    borderBottomWidth: 0.5, borderBottomColor: Colors.border,
  },
  headerSub: { ...Typography.label, color: Colors.blue, marginBottom: 2 },
  headerTitle: { ...Typography.h2 },

  avatarCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    margin: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md, padding: Spacing.lg,
    borderWidth: 0.5, borderColor: Colors.border,
  },
  avatarRing: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: Colors.blueDark,
    borderWidth: 2, borderColor: Colors.blue,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: Colors.blue, fontSize: 18, fontWeight: '700' },
  displayName: { ...Typography.h3, marginBottom: 2 },
  email: { color: Colors.textSecondary, fontSize: 12 },
  providerBadge: {
    marginTop: 4,
    backgroundColor: Colors.blueDark,
    borderRadius: 4, paddingHorizontal: 7, paddingVertical: 2,
    alignSelf: 'flex-start',
  },
  providerText: { color: Colors.blue, fontSize: 9, fontWeight: '600' },

  section: { marginHorizontal: Spacing.lg, marginBottom: Spacing.lg },
  sectionTitle: { ...Typography.label, marginBottom: 8 },
  sectionCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 0.5, borderColor: Colors.border,
    overflow: 'hidden',
  },

  infoRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingHorizontal: Spacing.md, paddingVertical: 11,
    borderBottomWidth: 0.5, borderBottomColor: Colors.border,
  },
  infoLabel: { color: Colors.textSecondary, fontSize: 12 },
  infoValue: { color: Colors.text, fontSize: 12, fontWeight: '500', flex: 1, textAlign: 'right' },

  editBtn: {
    margin: Spacing.md, padding: 10,
    backgroundColor: Colors.blueDark,
    borderRadius: Radius.sm, alignItems: 'center',
    borderWidth: 0.5, borderColor: Colors.blueBorder,
  },
  editBtnText: { color: Colors.blue, fontSize: 12, fontWeight: '500' },

  emptyCard: { padding: Spacing.xl, alignItems: 'center' },
  emptyText: { color: Colors.textMuted, fontSize: 13, marginBottom: 12 },
  addBtn: {
    backgroundColor: Colors.blue,
    borderRadius: Radius.sm, paddingHorizontal: 16, paddingVertical: 9,
  },
  addBtnText: { color: '#fff', fontSize: 12, fontWeight: '600' },

  toggleRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.md, paddingVertical: 12,
  },
  toggleLabel: { color: Colors.text, fontSize: 13, marginBottom: 2 },
  toggleSub: { color: Colors.textMuted, fontSize: 11 },
  toggleDivider: { height: 0.5, backgroundColor: Colors.border, marginHorizontal: Spacing.md },

  menuRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.md, paddingVertical: 14,
  },
  menuRowText: { color: Colors.text, fontSize: 13 },
  menuRowArrow: { color: Colors.textMuted, fontSize: 18 },

  signOutBtn: {
    marginHorizontal: Spacing.lg, marginBottom: Spacing.lg,
    padding: 14, borderRadius: Radius.sm, alignItems: 'center',
    borderWidth: 0.5, borderColor: '#7f1f1f',
    backgroundColor: Colors.urgentBg,
  },
  signOutText: { color: Colors.urgent, fontSize: 14, fontWeight: '600' },

  buildInfo: {
    color: Colors.textMuted, fontSize: 10,
    textAlign: 'center', marginBottom: 20,
  },
});
