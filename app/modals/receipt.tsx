import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useEffect, useState } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { supabase, Appointment } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Colors, Spacing, Radius, Typography } from '@/constants/theme';
import { format } from 'date-fns';
import { ro } from 'date-fns/locale';

export default function ReceiptModal() {
  const { appointmentId } = useLocalSearchParams<{ appointmentId: string }>();
  const { vehicle, workshop } = useStore();
  const [appt, setAppt] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    fetchAppointment();
  }, [appointmentId]);

  async function fetchAppointment() {
    if (!appointmentId) return;
    const { data } = await supabase
      .from('appointments')
      .select('*')
      .eq('id', appointmentId)
      .single();
    setAppt(data);
    setLoading(false);
  }

  function buildReceiptHtml(appt: Appointment): string {
    const receiptNum = `#MS-${appt.id.slice(-6).toUpperCase()}`;
    const date = format(new Date(appt.scheduled_at), 'd MMM yyyy, HH:mm', { locale: ro });
    const vehicleLine = vehicle ? `${vehicle.make} ${vehicle.model} (${vehicle.year})` : '—';

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <style>
    body { font-family: -apple-system, Arial, sans-serif; margin: 0; padding: 32px; color: #111; background: #fff; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111; padding-bottom: 16px; margin-bottom: 20px; }
    .brand { font-size: 22px; font-weight: 800; letter-spacing: 3px; }
    .brand-sub { font-size: 11px; color: #666; margin-top: 4px; letter-spacing: 1px; }
    .receipt-num { font-size: 12px; color: #666; text-align: right; margin-top: 4px; }
    .paid-badge { background: #e8faf0; color: #1e8a4a; font-size: 10px; font-weight: 700; padding: 4px 10px; border-radius: 4px; letter-spacing: 1px; display: inline-block; }
    .section { margin-bottom: 18px; }
    .section-title { font-size: 9px; font-weight: 700; letter-spacing: 2px; color: #888; text-transform: uppercase; margin-bottom: 8px; }
    .row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 0.5px solid #e5e5e5; font-size: 12px; }
    .row-label { color: #666; }
    .row-value { font-weight: 500; }
    .total-row { display: flex; justify-content: space-between; align-items: center; padding: 14px 0; border-top: 2px solid #111; margin-top: 8px; }
    .total-label { font-size: 16px; font-weight: 700; }
    .total-value { font-size: 26px; font-weight: 800; color: #1c69d4; }
    .footer { text-align: center; font-size: 9px; color: #999; margin-top: 24px; border-top: 0.5px solid #e5e5e5; padding-top: 12px; }
    .divider { border: none; border-top: 0.5px solid #e5e5e5; margin: 16px 0; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">MOTOSERV</div>
      <div class="brand-sub">${workshop?.name ?? 'Service autorizat moto'}</div>
      ${workshop?.address ? `<div style="font-size:10px;color:#888;margin-top:2px">${workshop.address}</div>` : ''}
    </div>
    <div style="text-align:right">
      <span class="paid-badge">PLĂTIT</span>
      <div class="receipt-num">Chitanță ${receiptNum}</div>
      <div class="receipt-num">${date}</div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Motocicletă</div>
    <div class="row"><span class="row-label">Model</span><span class="row-value">${vehicleLine}</span></div>
    <div class="row"><span class="row-label">VIN</span><span class="row-value">${vehicle?.vin ?? '—'}</span></div>
    <div class="row"><span class="row-label">Km la service</span><span class="row-value">${appt.km_at_service?.toLocaleString('ro-RO') ?? '—'} km</span></div>
  </div>

  <hr class="divider"/>

  <div class="section">
    <div class="section-title">Servicii efectuate</div>
    <div class="row"><span class="row-label">${appt.service_type}</span><span class="row-value">${appt.price} lei</span></div>
    ${appt.service_description ? `<div style="font-size:11px;color:#666;margin-top:6px">${appt.service_description}</div>` : ''}
    ${appt.technician ? `<div class="row"><span class="row-label">Tehnician</span><span class="row-value">${appt.technician}</span></div>` : ''}
  </div>

  <div class="total-row">
    <span class="total-label">Total plătit</span>
    <span class="total-value">${appt.price} lei</span>
  </div>

  <div class="footer">
    Document generat electronic de MotoServ · Nu necesită semnătură<br/>
    Chitanță ${receiptNum} · Generat la ${format(new Date(), 'd MMM yyyy, HH:mm', { locale: ro })}
  </div>
</body>
</html>`;
  }

  async function exportPdf() {
    if (!appt) return;
    setExporting(true);
    try {
      const html = buildReceiptHtml(appt);
      const { uri } = await Print.printToFileAsync({ html, base64: false });

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: `Chitanță MotoServ #MS-${appt.id.slice(-6).toUpperCase()}`,
          UTI: 'com.adobe.pdf',
        });
      } else {
        Alert.alert('PDF creat', `Salvat la: ${uri}`);
      }
    } catch (e: any) {
      Alert.alert('Eroare', 'Nu s-a putut genera chitanța PDF.');
    } finally {
      setExporting(false);
    }
  }

  async function printReceipt() {
    if (!appt) return;
    setExporting(true);
    try {
      const html = buildReceiptHtml(appt);
      await Print.printAsync({ html });
    } catch (e: any) {
      Alert.alert('Eroare', 'Imprimarea a eșuat.');
    } finally {
      setExporting(false);
    }
  }

  if (loading) {
    return (
      <View style={s.loadingContainer}>
        <ActivityIndicator color={Colors.blue} size="large" />
      </View>
    );
  }

  if (!appt) {
    return (
      <View style={s.loadingContainer}>
        <Text style={{ color: Colors.textSecondary }}>Chitanța nu a fost găsită.</Text>
        <TouchableOpacity style={s.closeBtn} onPress={() => router.back()}>
          <Text style={s.closeBtnText}>Înapoi</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const receiptNum = `#MS-${appt.id.slice(-6).toUpperCase()}`;
  const date = format(new Date(appt.scheduled_at), 'd MMM yyyy, HH:mm', { locale: ro });

  return (
    <View style={s.container}>
      {/* Drag handle */}
      <View style={s.handle} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
        {/* Header */}
        <View style={s.header}>
          <View>
            <Text style={s.brand}>MOTOSERV</Text>
            <Text style={s.brandSub}>{workshop?.name ?? 'Service autorizat'}</Text>
          </View>
          <View style={s.headerRight}>
            <View style={s.paidBadge}>
              <Text style={s.paidBadgeText}>PLĂTIT</Text>
            </View>
            <Text style={s.receiptNum}>{receiptNum}</Text>
          </View>
        </View>

        {/* Vehicle */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>MOTOCICLETĂ</Text>
          <Row label="Model" value={`${vehicle?.make ?? ''} ${vehicle?.model ?? ''}`} />
          <Row label="An fabricație" value={vehicle?.year?.toString() ?? '—'} />
          <Row label="VIN" value={vehicle?.vin ?? '—'} />
          <Row
            label="Km la service"
            value={`${appt.km_at_service?.toLocaleString('ro-RO') ?? '—'} km`}
          />
        </View>

        <View style={s.divider} />

        {/* Services */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>SERVICII EFECTUATE</Text>
          <Row label={appt.service_type} value={`${appt.price} lei`} />
          {appt.service_description && (
            <Text style={s.description}>{appt.service_description}</Text>
          )}
          {appt.notes && <Text style={s.description}>Note: {appt.notes}</Text>}
        </View>

        <View style={s.divider} />

        {/* Payment */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>PLATĂ</Text>
          <Row label="Data" value={date} />
          {appt.technician && <Row label="Tehnician" value={appt.technician} />}
        </View>

        <View style={s.divider} />

        {/* Total */}
        <View style={s.totalRow}>
          <Text style={s.totalLabel}>Total plătit</Text>
          <Text style={s.totalValue}>{appt.price} lei</Text>
        </View>

        <Text style={s.footer}>Document generat electronic · Nu necesită semnătură</Text>

        {/* Actions */}
        <TouchableOpacity
          style={[s.downloadBtn, exporting && { opacity: 0.6 }]}
          onPress={exportPdf}
          disabled={exporting}
        >
          {exporting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={s.downloadBtnText}>⬇ Exportă PDF</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={s.printBtn} onPress={printReceipt} disabled={exporting}>
          <Text style={s.printBtnText}>🖨 Printează</Text>
        </TouchableOpacity>

        <TouchableOpacity style={s.closeBtn} onPress={() => router.back()}>
          <Text style={s.closeBtnText}>Închide</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={r.row}>
      <Text style={r.label}>{label}</Text>
      <Text style={r.value}>{value}</Text>
    </View>
  );
}

const r = StyleSheet.create({
  label: { color: Colors.textSecondary, fontSize: 12 },
  row: {
    borderBottomColor: Colors.border,
    borderBottomWidth: 0.5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  value: { color: Colors.text, flex: 1, fontSize: 12, fontWeight: '500', textAlign: 'right' },
});

const s = StyleSheet.create({
  brand: { color: Colors.text, fontSize: 16, fontWeight: '800', letterSpacing: 2 },
  brandSub: { color: Colors.textMuted, fontSize: 10, letterSpacing: 0.5, marginTop: 2 },
  closeBtn: { alignItems: 'center', padding: 13 },
  closeBtnText: { color: Colors.textMuted, fontSize: 13 },

  container: {
    backgroundColor: Colors.surface,
    flex: 1,
  },
  description: { color: Colors.textSecondary, fontSize: 11, lineHeight: 16, marginTop: 6 },
  divider: { backgroundColor: Colors.border, height: 0.5, marginBottom: Spacing.lg },
  downloadBtn: {
    alignItems: 'center',
    backgroundColor: Colors.blue,
    borderRadius: Radius.sm,
    marginBottom: 10,
    padding: 14,
  },
  downloadBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  footer: { color: Colors.textMuted, fontSize: 9, marginBottom: 24, textAlign: 'center' },
  handle: {
    alignSelf: 'center',
    backgroundColor: Colors.border,
    borderRadius: 2,
    height: 4,
    marginBottom: 4,
    marginTop: 12,
    width: 36,
  },

  header: {
    alignItems: 'flex-start',
    borderBottomColor: Colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  headerRight: { alignItems: 'flex-end', gap: 4 },
  loadingContainer: {
    alignItems: 'center',
    backgroundColor: Colors.surface,
    flex: 1,
    gap: 12,
    justifyContent: 'center',
  },

  paidBadge: {
    backgroundColor: Colors.successBg,
    borderRadius: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },

  paidBadgeText: { color: Colors.success, fontSize: 8, fontWeight: '700', letterSpacing: 0.8 },
  printBtn: {
    alignItems: 'center',
    backgroundColor: Colors.surfaceElevated,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    borderWidth: 0.5,
    marginBottom: 10,
    padding: 13,
  },
  printBtnText: { color: Colors.text, fontSize: 13 },

  receiptNum: { color: Colors.textMuted, fontSize: 10 },

  scroll: { padding: Spacing.xl, paddingBottom: 40 },
  section: { marginBottom: Spacing.lg },

  sectionTitle: { ...Typography.label, marginBottom: 10 },
  totalLabel: { color: Colors.text, fontSize: 16, fontWeight: '700' },

  totalRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingVertical: Spacing.md,
  },
  totalValue: { color: Colors.blue, fontSize: 24, fontWeight: '800' },
});
