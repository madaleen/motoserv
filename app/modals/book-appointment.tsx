import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useState } from 'react';
import { router } from 'expo-router';
import { Calendar, DateData } from 'react-native-calendars';
import { supabase, SERVICE_TYPES } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Colors, Spacing, Radius, Typography } from '@/constants/theme';
import { addDays, format, isBefore, startOfDay } from 'date-fns';
import { ro } from 'date-fns/locale';

type Step = 1 | 2 | 3 | 4;

const TIME_SLOTS = [
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
];

const today = startOfDay(new Date());
const minDate = format(addDays(today, 1), 'yyyy-MM-dd');
const maxDate = format(addDays(today, 60), 'yyyy-MM-dd');

export default function BookAppointmentModal() {
  const { vehicle, workshop, currentKm, session } = useStore();

  const [step, setStep] = useState<Step>(1);
  const [serviceIndex, setServiceIndex] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  const selectedService = serviceIndex !== null ? SERVICE_TYPES[serviceIndex] : null;

  function stepTitle() {
    switch (step) {
      case 1:
        return 'Tip service';
      case 2:
        return 'Alege data';
      case 3:
        return 'Alege ora';
      case 4:
        return 'Confirmare';
    }
  }

  function canGoNext() {
    if (step === 1) return serviceIndex !== null;
    if (step === 2) return !!selectedDate;
    if (step === 3) return !!selectedTime;
    return true;
  }

  function next() {
    if (step < 4) setStep((s) => (s + 1) as Step);
  }

  function back() {
    if (step > 1) setStep((s) => (s - 1) as Step);
    else router.back();
  }

  async function confirmBooking(payNow = false) {
    if (!session?.user || !vehicle) return;
    setLoading(true);

    try {
      const scheduledAt = new Date(`${selectedDate}T${selectedTime}:00`).toISOString();

      const { data, error } = await supabase
        .from('appointments')
        .insert({
          user_id: session.user.id,
          vehicle_id: vehicle.id,
          workshop_id: workshop?.id ?? null,
          service_type: selectedService!.label,
          service_description: notes.trim() || null,
          scheduled_at: scheduledAt,
          km_at_service: currentKm,
          price: selectedService!.basePrice,
          status: 'pending',
          payment_status: 'unpaid',
        })
        .select()
        .single();

      if (error) throw error;

      if (payNow && data.price > 0) {
        router.replace({
          pathname: '/modals/payment',
          params: { appointmentId: data.id, amount: data.price.toString() },
        });
      } else {
        Alert.alert(
          'Programare înregistrată! 🎉',
          `${selectedService!.label} programat pe ${format(new Date(scheduledAt), 'd MMMM yyyy, HH:mm', { locale: ro })}.`,
          [{ text: 'OK', onPress: () => router.replace('/tabs/appointments') }],
        );
      }
    } catch (e: any) {
      Alert.alert('Eroare', e.message);
    } finally {
      setLoading(false);
    }
  }

  const formattedDate = selectedDate
    ? format(new Date(selectedDate + 'T12:00:00'), 'EEEE, d MMMM yyyy', { locale: ro })
    : '';

  return (
    <KeyboardAvoidingView
      style={s.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Handle */}
      <View style={s.handle} />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={back} style={s.backBtn}>
          <Text style={s.backBtnText}>←</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.headerLabel}>PROGRAMARE NOUĂ</Text>
          <Text style={s.headerTitle}>{stepTitle()}</Text>
        </View>

        {/* Step indicator */}
        <View style={s.steps}>
          {([1, 2, 3, 4] as Step[]).map((n) => (
            <View
              key={n}
              style={[s.stepDot, step >= n && s.stepDotActive, step === n && s.stepDotCurrent]}
            />
          ))}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ── Step 1: Service type ── */}
        {step === 1 && (
          <View>
            <Text style={s.stepHint}>Ce lucrare ai nevoie?</Text>
            {SERVICE_TYPES.map((svc, idx) => (
              <TouchableOpacity
                key={svc.id}
                style={[s.serviceCard, serviceIndex === idx && s.serviceCardActive]}
                onPress={() => setServiceIndex(idx)}
              >
                <Text style={s.serviceIcon}>{svc.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[s.serviceLabel, serviceIndex === idx && s.serviceLabelActive]}>
                    {svc.label}
                  </Text>
                  {svc.basePrice > 0 && (
                    <Text style={s.servicePrice}>de la {svc.basePrice} lei</Text>
                  )}
                  {svc.basePrice === 0 && <Text style={s.servicePrice}>preț la evaluare</Text>}
                </View>
                <View style={[s.radio, serviceIndex === idx && s.radioActive]}>
                  {serviceIndex === idx && <View style={s.radioDot} />}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* ── Step 2: Pick date ── */}
        {step === 2 && (
          <View>
            <Text style={s.stepHint}>Alege o dată disponibilă:</Text>
            <Calendar
              minDate={minDate}
              maxDate={maxDate}
              onDayPress={(day: DateData) => setSelectedDate(day.dateString)}
              markedDates={
                selectedDate
                  ? {
                      [selectedDate]: {
                        selected: true,
                        selectedColor: Colors.blue,
                      },
                    }
                  : {}
              }
              theme={{
                backgroundColor: Colors.surface,
                calendarBackground: Colors.surface,
                textSectionTitleColor: Colors.textMuted,
                dayTextColor: Colors.text,
                todayTextColor: Colors.blue,
                selectedDayBackgroundColor: Colors.blue,
                selectedDayTextColor: '#fff',
                monthTextColor: Colors.text,
                arrowColor: Colors.blue,
                disabledArrowColor: Colors.border,
                textDisabledColor: Colors.textMuted,
                textDayFontSize: 13,
                textMonthFontSize: 14,
                textDayHeaderFontSize: 11,
              }}
              style={s.calendar}
              firstDay={1}
            />
            {selectedDate ? (
              <View style={s.selectedDateBanner}>
                <Text style={s.selectedDateBannerText}>📅 {formattedDate}</Text>
              </View>
            ) : null}
          </View>
        )}

        {/* ── Step 3: Pick time ── */}
        {step === 3 && (
          <View>
            <Text style={s.stepHint}>
              {formattedDate}
              {'\n'}Alege ora potrivită:
            </Text>
            <View style={s.slotsGrid}>
              {TIME_SLOTS.map((slot) => (
                <TouchableOpacity
                  key={slot}
                  style={[s.slotBtn, selectedTime === slot && s.slotBtnActive]}
                  onPress={() => setSelectedTime(slot)}
                >
                  <Text style={[s.slotText, selectedTime === slot && s.slotTextActive]}>
                    {slot}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.notesLabel}>NOTE SUPLIMENTARE (opțional)</Text>
            <TextInput
              style={s.notesInput}
              placeholder="Descriere problemă, cerere specială..."
              placeholderTextColor={Colors.textMuted}
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>
        )}

        {/* ── Step 4: Confirm ── */}
        {step === 4 && selectedService && (
          <View>
            <Text style={s.stepHint}>Verifică detaliile programării:</Text>

            <View style={s.summaryCard}>
              {/* Service */}
              <View style={s.summaryRow}>
                <Text style={s.summaryIcon}>{selectedService.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.summaryLabel}>SERVICIU</Text>
                  <Text style={s.summaryValue}>{selectedService.label}</Text>
                </View>
              </View>

              <View style={s.summaryDivider} />

              {/* Date & time */}
              <View style={s.summaryRow}>
                <Text style={s.summaryIcon}>📅</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.summaryLabel}>DATA ȘI ORA</Text>
                  <Text style={s.summaryValue}>{formattedDate}</Text>
                  <Text style={s.summaryValueSub}>ora {selectedTime}</Text>
                </View>
              </View>

              <View style={s.summaryDivider} />

              {/* Vehicle */}
              {vehicle && (
                <>
                  <View style={s.summaryRow}>
                    <Text style={s.summaryIcon}>🏍️</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={s.summaryLabel}>MOTOCICLETĂ</Text>
                      <Text style={s.summaryValue}>
                        {vehicle.make} {vehicle.model}
                      </Text>
                      <Text style={s.summaryValueSub}>{currentKm.toLocaleString('ro-RO')} km</Text>
                    </View>
                  </View>
                  <View style={s.summaryDivider} />
                </>
              )}

              {/* Workshop */}
              {workshop && (
                <>
                  <View style={s.summaryRow}>
                    <Text style={s.summaryIcon}>🔧</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={s.summaryLabel}>SERVICE</Text>
                      <Text style={s.summaryValue}>{workshop.name}</Text>
                      {workshop.address && (
                        <Text style={s.summaryValueSub}>{workshop.address}</Text>
                      )}
                    </View>
                  </View>
                  <View style={s.summaryDivider} />
                </>
              )}

              {/* Notes */}
              {notes.trim() !== '' && (
                <>
                  <View style={s.summaryRow}>
                    <Text style={s.summaryIcon}>📝</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={s.summaryLabel}>NOTE</Text>
                      <Text style={s.summaryValue}>{notes}</Text>
                    </View>
                  </View>
                  <View style={s.summaryDivider} />
                </>
              )}

              {/* Price */}
              <View style={s.priceRow}>
                <Text style={s.priceLabel}>Estimat</Text>
                <Text style={s.priceValue}>
                  {selectedService.basePrice > 0
                    ? `de la ${selectedService.basePrice} lei`
                    : 'la evaluare'}
                </Text>
              </View>
            </View>

            {/* Actions */}
            <TouchableOpacity
              style={[s.confirmBtn, loading && s.btnDisabled]}
              onPress={() => confirmBooking(false)}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={s.confirmBtnText}>✓ Confirmă programarea</Text>
              )}
            </TouchableOpacity>

            {selectedService.basePrice > 0 && (
              <TouchableOpacity
                style={[s.payNowBtn, loading && s.btnDisabled]}
                onPress={() => confirmBooking(true)}
                disabled={loading}
              >
                <Text style={s.payNowBtnText}>
                  💳 Plătește acum — {selectedService.basePrice} lei
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </ScrollView>

      {/* Bottom bar */}
      {step < 4 && (
        <View style={s.bottomBar}>
          <TouchableOpacity
            style={[s.nextBtn, !canGoNext() && s.btnDisabled]}
            onPress={next}
            disabled={!canGoNext()}
          >
            <Text style={s.nextBtnText}>{step === 3 ? 'Verifică →' : 'Continuă →'}</Text>
          </TouchableOpacity>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { backgroundColor: Colors.surface, flex: 1 },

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
    alignItems: 'center',
    borderBottomColor: Colors.border,
    borderBottomWidth: 0.5,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  backBtn: { padding: 4 },
  backBtnText: { color: Colors.blue, fontSize: 22 },
  headerLabel: { ...Typography.label, color: Colors.blue },
  headerTitle: { ...Typography.h3, marginTop: 2 },

  steps: { flexDirection: 'row', gap: 5 },
  stepDot: {
    backgroundColor: Colors.border,
    borderRadius: 3,
    height: 6,
    width: 6,
  },
  stepDotActive: { backgroundColor: Colors.blueBorder },
  stepDotCurrent: { backgroundColor: Colors.blue, width: 14 },

  content: { padding: Spacing.xl, paddingBottom: 120 },
  stepHint: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 16,
  },

  // Service cards
  serviceCard: {
    alignItems: 'center',
    backgroundColor: Colors.surfaceElevated,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    borderWidth: 0.5,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
    padding: Spacing.md,
  },
  serviceCardActive: {
    backgroundColor: Colors.blueDark,
    borderColor: Colors.blue,
  },
  serviceIcon: { fontSize: 22, textAlign: 'center', width: 30 },
  serviceLabel: { color: Colors.text, fontSize: 13, fontWeight: '500' },
  serviceLabelActive: { color: Colors.blue },
  servicePrice: { color: Colors.textMuted, fontSize: 10, marginTop: 2 },
  radio: {
    alignItems: 'center',
    borderColor: Colors.border,
    borderRadius: 10,
    borderWidth: 1.5,
    height: 20,
    justifyContent: 'center',
    width: 20,
  },
  radioActive: { borderColor: Colors.blue },
  radioDot: {
    backgroundColor: Colors.blue,
    borderRadius: 5,
    height: 10,
    width: 10,
  },

  // Calendar
  calendar: {
    borderColor: Colors.border,
    borderRadius: Radius.md,
    borderWidth: 0.5,
    overflow: 'hidden',
  },
  selectedDateBanner: {
    alignItems: 'center',
    backgroundColor: Colors.blueDark,
    borderColor: Colors.blueBorder,
    borderRadius: Radius.sm,
    borderWidth: 0.5,
    marginTop: 12,
    padding: 12,
  },
  selectedDateBannerText: { color: Colors.blue, fontSize: 13, fontWeight: '500' },

  // Time slots
  slotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  slotBtn: {
    alignItems: 'center',
    backgroundColor: Colors.surfaceElevated,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    borderWidth: 0.5,
    paddingVertical: 12,
    width: '22%',
  },
  slotBtnActive: {
    backgroundColor: Colors.blueDark,
    borderColor: Colors.blue,
  },
  slotText: { color: Colors.textSecondary, fontSize: 13, fontWeight: '500' },
  slotTextActive: { color: Colors.blue },

  notesLabel: { ...Typography.label, marginBottom: 8 },
  notesInput: {
    backgroundColor: Colors.background,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    borderWidth: 0.5,
    color: Colors.text,
    fontSize: 13,
    minHeight: 100,
    padding: 12,
  },

  // Summary card
  summaryCard: {
    backgroundColor: Colors.surfaceElevated,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    borderWidth: 0.5,
    marginBottom: 16,
    overflow: 'hidden',
  },
  summaryRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
    padding: Spacing.md,
  },
  summaryDivider: { backgroundColor: Colors.border, height: 0.5 },
  summaryIcon: { fontSize: 18, marginTop: 2 },
  summaryLabel: { ...Typography.label, marginBottom: 3 },
  summaryValue: { color: Colors.text, fontSize: 13, fontWeight: '500' },
  summaryValueSub: { color: Colors.textSecondary, fontSize: 11, marginTop: 2 },

  priceRow: {
    alignItems: 'center',
    backgroundColor: Colors.blueDark,
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: Spacing.md,
  },
  priceLabel: { color: Colors.textSecondary, fontSize: 13 },
  priceValue: { color: Colors.blue, fontSize: 15, fontWeight: '700' },

  // Buttons
  confirmBtn: {
    alignItems: 'center',
    backgroundColor: Colors.blue,
    borderRadius: Radius.sm,
    marginBottom: 10,
    padding: 15,
  },
  confirmBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },

  payNowBtn: {
    alignItems: 'center',
    backgroundColor: Colors.stripe ?? '#635bff',
    borderRadius: Radius.sm,
    padding: 15,
  },
  payNowBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },

  btnDisabled: { opacity: 0.4 },

  bottomBar: {
    backgroundColor: Colors.surface,
    borderTopColor: Colors.border,
    borderTopWidth: 0.5,
    bottom: 0,
    left: 0,
    padding: Spacing.xl,
    paddingBottom: 36,
    position: 'absolute',
    right: 0,
  },
  nextBtn: {
    alignItems: 'center',
    backgroundColor: Colors.blue,
    borderRadius: Radius.sm,
    padding: 15,
  },
  nextBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
});
