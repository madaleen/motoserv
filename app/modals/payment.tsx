import {
  View, Text, StyleSheet, ActivityIndicator, Alert, TouchableOpacity,
} from 'react-native';
import { useEffect, useState } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import { StripeProvider, usePaymentSheet } from '@stripe/stripe-react-native';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Colors, Spacing, Radius, Typography } from '@/constants/theme';

// ─── Inner component (needs StripeProvider context) ──────────────────────────

function PaymentInner({
  appointmentId, amount,
}: { appointmentId: string; amount: number }) {
  const { session } = useStore();
  const { initPaymentSheet, presentPaymentSheet, loading } = usePaymentSheet();
  const [ready, setReady] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [serviceLabel, setServiceLabel] = useState('');

  useEffect(() => {
    initSheet();
  }, []);

  async function initSheet() {
    try {
      // Fetch appointment details
      const { data: appt } = await supabase
        .from('appointments')
        .select('service_type, price')
        .eq('id', appointmentId)
        .single();

      if (appt) setServiceLabel(appt.service_type);

      // Call edge function to create PaymentIntent
      const { data, error } = await supabase.functions.invoke('create-payment-intent', {
        body: {
          appointmentId,
          amount: Math.round(amount * 100), // RON → bani (cents equivalent)
          currency: 'ron',
          userId: session?.user?.id,
        },
      });

      if (error) throw new Error(error.message);

      const { error: initErr } = await initPaymentSheet({
        merchantDisplayName: 'MotoServ',
        paymentIntentClientSecret: data.clientSecret,
        defaultBillingDetails: {
          email: session?.user?.email ?? undefined,
        },
        style: 'alwaysDark',
        appearance: {
          colors: {
            primary: Colors.blue,
            background: Colors.surface,
            componentBackground: Colors.surfaceElevated,
            componentBorder: Colors.border,
            componentDivider: Colors.border,
            primaryText: Colors.text,
            secondaryText: Colors.textSecondary,
            componentText: Colors.text,
            placeholderText: Colors.textMuted,
            icon: Colors.textSecondary,
            error: Colors.urgent,
          },
        },
      });

      if (initErr) throw initErr;
      setReady(true);
    } catch (e: any) {
      Alert.alert('Eroare inițializare plată', e.message, [
        { text: 'Înapoi', onPress: () => router.back() },
      ]);
    } finally {
      setInitializing(false);
    }
  }

  async function pay() {
    const { error } = await presentPaymentSheet();

    if (error) {
      if (error.code !== 'Canceled') {
        Alert.alert('Plată eșuată', error.message);
      }
      return;
    }

    // Update appointment payment status in Supabase
    await supabase
      .from('appointments')
      .update({ payment_status: 'paid' })
      .eq('id', appointmentId);

    Alert.alert(
      'Plată efectuată! ✅',
      'Plata a fost procesată cu succes. Vei găsi chitanța în secțiunea Istoricul meu.',
      [
        {
          text: 'Vezi chitanța',
          onPress: () =>
            router.replace({
              pathname: '/modals/receipt',
              params: { appointmentId },
            }),
        },
        {
          text: 'Înapoi la programări',
          onPress: () => router.replace('/tabs/appointments'),
        },
      ]
    );
  }

  if (initializing) {
    return (
      <View style={s.centered}>
        <ActivityIndicator color={Colors.blue} size="large" />
        <Text style={s.loadingText}>Inițializăm plata...</Text>
      </View>
    );
  }

  return (
    <View style={s.inner}>
      {/* Receipt preview */}
      <View style={s.receiptPreview}>
        <View style={s.previewHeader}>
          <Text style={s.previewBrand}>MOTOSERV</Text>
          <View style={s.pendingBadge}>
            <Text style={s.pendingBadgeText}>ÎN AȘTEPTARE</Text>
          </View>
        </View>

        <View style={s.previewRow}>
          <Text style={s.previewLabel}>Serviciu</Text>
          <Text style={s.previewValue}>{serviceLabel}</Text>
        </View>
        <View style={s.previewRow}>
          <Text style={s.previewLabel}>Referință</Text>
          <Text style={s.previewValue}>#MS-{appointmentId.slice(-6).toUpperCase()}</Text>
        </View>
        <View style={s.previewDivider} />
        <View style={s.totalRow}>
          <Text style={s.totalLabel}>Total</Text>
          <Text style={s.totalAmount}>{amount} lei</Text>
        </View>
      </View>

      {/* Security note */}
      <View style={s.securityRow}>
        <Text style={s.securityIcon}>🔒</Text>
        <Text style={s.securityText}>
          Plată securizată prin Stripe. Datele cardului nu sunt stocate pe serverele noastre.
        </Text>
      </View>

      {/* Pay button */}
      <TouchableOpacity
        style={[s.payBtn, (!ready || loading) && s.payBtnDisabled]}
        onPress={pay}
        disabled={!ready || loading}
      >
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={s.payBtnText}>Plătește {amount} lei →</Text>}
      </TouchableOpacity>

      <TouchableOpacity style={s.cancelBtn} onPress={() => router.back()}>
        <Text style={s.cancelBtnText}>Plătesc mai târziu</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Main export — wraps with StripeProvider ──────────────────────────────────

export default function PaymentModal() {
  const { appointmentId, amount } = useLocalSearchParams<{
    appointmentId: string;
    amount: string;
  }>();

  const amountNum = parseFloat(amount ?? '0');

  return (
    <StripeProvider
      publishableKey={process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY!}
      merchantIdentifier="merchant.com.motoserv"
    >
      <View style={s.container}>
        {/* Handle */}
        <View style={s.handle} />

        {/* Header */}
        <View style={s.header}>
          <Text style={s.headerLabel}>PLATĂ SECURIZATĂ</Text>
          <Text style={s.headerTitle}>Finalizează plata</Text>
        </View>

        {appointmentId ? (
          <PaymentInner appointmentId={appointmentId} amount={amountNum} />
        ) : (
          <View style={s.centered}>
            <Text style={{ color: Colors.urgent }}>Programare invalidă.</Text>
          </View>
        )}
      </View>
    </StripeProvider>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surface },

  handle: {
    width: 36, height: 4, borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center', marginTop: 12, marginBottom: 4,
  },
  header: {
    paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md,
    borderBottomWidth: 0.5, borderBottomColor: Colors.border,
  },
  headerLabel: { ...Typography.label, color: Colors.blue },
  headerTitle: { ...Typography.h2, marginTop: 4 },

  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { color: Colors.textSecondary, fontSize: 13 },

  inner: { flex: 1, padding: Spacing.xl },

  receiptPreview: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radius.md, padding: Spacing.lg,
    borderWidth: 0.5, borderColor: Colors.border,
    marginBottom: Spacing.lg,
  },
  previewHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: Spacing.md, paddingBottom: Spacing.md,
    borderBottomWidth: 0.5, borderBottomColor: Colors.border,
  },
  previewBrand: { color: Colors.text, fontSize: 14, fontWeight: '700', letterSpacing: 1.5 },
  pendingBadge: {
    backgroundColor: '#1e1a00', borderRadius: 5,
    paddingHorizontal: 7, paddingVertical: 3,
    borderWidth: 0.5, borderColor: '#4a3800',
  },
  pendingBadgeText: { color: Colors.warning, fontSize: 8, fontWeight: '700', letterSpacing: 0.8 },

  previewRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 6,
  },
  previewLabel: { color: Colors.textSecondary, fontSize: 12 },
  previewValue: { color: Colors.text, fontSize: 12, fontWeight: '500' },
  previewDivider: { height: 0.5, backgroundColor: Colors.border, marginVertical: 8 },

  totalRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  totalLabel: { color: Colors.text, fontSize: 14, fontWeight: '600' },
  totalAmount: { color: Colors.blue, fontSize: 22, fontWeight: '700' },

  securityRow: {
    flexDirection: 'row', gap: 10, alignItems: 'flex-start',
    backgroundColor: Colors.successBg, borderRadius: Radius.sm,
    padding: Spacing.md, marginBottom: Spacing.xl,
    borderWidth: 0.5, borderColor: '#1a5c38',
  },
  securityIcon: { fontSize: 14 },
  securityText: { color: Colors.success, fontSize: 11, flex: 1, lineHeight: 16 },

  payBtn: {
    backgroundColor: Colors.stripe ?? '#635bff',
    borderRadius: Radius.sm, padding: 16, alignItems: 'center', marginBottom: 10,
  },
  payBtnDisabled: { opacity: 0.5 },
  payBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  cancelBtn: { padding: 13, alignItems: 'center' },
  cancelBtnText: { color: Colors.textMuted, fontSize: 13 },
});
