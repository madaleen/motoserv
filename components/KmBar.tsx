import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Colors, Spacing, Radius } from '@/constants/theme';

type Props = {
  currentKm: number;
  lastServiceKm: number;
  nextServiceKm: number;
  onUpdatePress: () => void;
};

export function KmBar({ currentKm, lastServiceKm, nextServiceKm, onUpdatePress }: Props) {
  const interval = nextServiceKm - lastServiceKm;
  const used = currentKm - lastServiceKm;
  const progress = Math.min(100, Math.round((used / interval) * 100));
  const remaining = nextServiceKm - currentKm;

  const isWarning = remaining <= 1000;
  const barColor = remaining <= 0
    ? Colors.urgent
    : isWarning
    ? Colors.warning
    : Colors.blue;

  return (
    <View style={s.wrap}>
      <View style={s.top}>
        <View>
          <Text style={s.km}>
            {currentKm.toLocaleString('ro-RO')}
            <Text style={s.kmUnit}> km</Text>
          </Text>
          <Text style={s.sub}>
            Service la{' '}
            <Text style={{ color: isWarning ? Colors.warning : Colors.textSecondary }}>
              {nextServiceKm.toLocaleString('ro-RO')} km
            </Text>
          </Text>
        </View>
        <TouchableOpacity style={s.editBtn} onPress={onUpdatePress}>
          <Text style={s.editBtnText}>✎ Actualizează</Text>
        </TouchableOpacity>
      </View>

      <View style={s.track}>
        <View style={[s.fill, { width: `${progress}%`, backgroundColor: barColor }]} />
      </View>

      <View style={s.labels}>
        <Text style={s.labelText}>{lastServiceKm.toLocaleString('ro-RO')} km</Text>
        <Text style={s.labelText}>{remaining.toLocaleString('ro-RO')} km rămași</Text>
      </View>

      {isWarning && (
        <View style={[s.alert, { backgroundColor: remaining <= 0 ? Colors.urgentBg : Colors.warningBg }]}>
          <View style={[s.dot, { backgroundColor: remaining <= 0 ? Colors.urgent : Colors.warning }]} />
          <Text style={[s.alertText, { color: remaining <= 0 ? Colors.urgent : Colors.warning }]}>
            {remaining <= 0
              ? 'Service depășit cu ' + Math.abs(remaining).toLocaleString('ro-RO') + ' km'
              : 'Service recomandat în curând'}
          </Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    marginHorizontal: Spacing.lg, marginBottom: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md, padding: Spacing.md,
    borderWidth: 0.5, borderColor: Colors.border,
  },
  top: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-end', marginBottom: 12,
  },
  km: { color: Colors.text, fontSize: 22, fontWeight: '700' },
  kmUnit: { color: Colors.textMuted, fontSize: 13, fontWeight: '400' },
  sub: { color: Colors.textMuted, fontSize: 10, marginTop: 2 },
  editBtn: {
    backgroundColor: Colors.blueDark,
    borderWidth: 0.5, borderColor: Colors.blueBorder,
    borderRadius: 7, paddingHorizontal: 10, paddingVertical: 5,
  },
  editBtnText: { color: Colors.blue, fontSize: 10, fontWeight: '600' },

  track: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 4, height: 6, overflow: 'hidden', marginBottom: 8,
  },
  fill: { height: '100%', borderRadius: 4 },

  labels: { flexDirection: 'row', justifyContent: 'space-between' },
  labelText: { color: Colors.textMuted, fontSize: 9 },

  alert: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginTop: 10, borderRadius: 8, padding: 8,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  alertText: { fontSize: 10 },
});
