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
  const barColor = remaining <= 0 ? Colors.urgent : isWarning ? Colors.warning : Colors.blue;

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
        <View
          style={[
            s.alert,
            { backgroundColor: remaining <= 0 ? Colors.urgentBg : Colors.warningBg },
          ]}
        >
          <View
            style={[s.dot, { backgroundColor: remaining <= 0 ? Colors.urgent : Colors.warning }]}
          />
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
  alert: {
    alignItems: 'center',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    padding: 8,
  },
  alertText: { fontSize: 10 },
  dot: { borderRadius: 3, height: 6, width: 6 },
  editBtn: {
    backgroundColor: Colors.blueDark,
    borderColor: Colors.blueBorder,
    borderRadius: 7,
    borderWidth: 0.5,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  editBtnText: { color: Colors.blue, fontSize: 10, fontWeight: '600' },
  fill: { borderRadius: 4, height: '100%' },
  km: { color: Colors.text, fontSize: 22, fontWeight: '700' },

  kmUnit: { color: Colors.textMuted, fontSize: 13, fontWeight: '400' },
  labelText: { color: Colors.textMuted, fontSize: 9 },

  labels: { flexDirection: 'row', justifyContent: 'space-between' },
  sub: { color: Colors.textMuted, fontSize: 10, marginTop: 2 },

  top: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  track: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 4,
    height: 6,
    marginBottom: 8,
    overflow: 'hidden',
  },
  wrap: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    borderWidth: 0.5,
    marginBottom: Spacing.lg,
    marginHorizontal: Spacing.lg,
    padding: Spacing.md,
  },
});
