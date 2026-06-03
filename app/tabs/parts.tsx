import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { supabase, PartLog } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Colors, Spacing, Radius, Typography } from '@/constants/theme';
import { DEFAULT_PARTS, getPartStatus, estimateWeeks, PartStatus } from '@/constants/parts';

type PartDisplay = {
  id?: string;
  name: string;
  icon: string;
  replacedAtKm: number;
  intervalKm: number;
  nextKm: number;
  remaining: number;
  progress: number; // 0-100
  status: PartStatus;
};

export default function PartsScreen() {
  const { vehicle, currentKm } = useStore();
  const [parts, setParts] = useState<PartDisplay[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    buildPartsList();
  }, [vehicle, currentKm]);

  async function buildPartsList() {
    if (!vehicle) return;

    const { data: logs } = await supabase
      .from('parts_log')
      .select('*')
      .eq('vehicle_id', vehicle.id)
      .order('replaced_at_km', { ascending: false });

    // For each default part, find the latest log entry or use defaults
    const display: PartDisplay[] = DEFAULT_PARTS.map((cfg) => {
      const latestLog = logs?.find((l: PartLog) => l.part_name === cfg.name);
      const replacedAtKm =
        latestLog?.replaced_at_km ?? currentKm - Math.floor(Math.random() * cfg.intervalKm * 0.5);
      const intervalKm = latestLog?.interval_km ?? cfg.intervalKm;
      const nextKm = replacedAtKm + intervalKm;
      const remaining = nextKm - currentKm;
      const usedSince = currentKm - replacedAtKm;
      const progress = Math.min(100, Math.round((usedSince / intervalKm) * 100));
      const status = getPartStatus(remaining, intervalKm);

      return {
        id: latestLog?.id,
        name: cfg.name,
        icon: cfg.icon,
        replacedAtKm,
        intervalKm,
        nextKm,
        remaining,
        progress,
        status,
      };
    });

    // Sort: urgent → warning → soon → ok
    const order: Record<PartStatus, number> = { urgent: 0, warning: 1, soon: 2, ok: 3 };
    display.sort((a, b) => order[a.status] - order[b.status]);
    setParts(display);
  }

  async function onRefresh() {
    setRefreshing(true);
    await buildPartsList();
    setRefreshing(false);
  }

  const urgentCount = parts.filter((p) => p.status === 'urgent').length;
  const warningCount = parts.filter((p) => p.status === 'warning').length;

  function getStatusColors(status: PartStatus) {
    switch (status) {
      case 'urgent':
        return { fill: Colors.urgent, bg: Colors.urgentBg, text: 'URGENT', border: '#7f1f1f' };
      case 'warning':
        return { fill: Colors.warning, bg: Colors.warningBg, text: 'ATENȚIE', border: '#6b4000' };
      case 'soon':
        return {
          fill: Colors.blue,
          bg: Colors.blueDark,
          text: 'ÎN CURÂND',
          border: Colors.blueBorder,
        };
      default:
        return { fill: Colors.success, bg: Colors.successBg, text: 'OK', border: '#1a5c38' };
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
      <View style={s.header}>
        <Text style={s.title}>Stare piese</Text>
        <TouchableOpacity style={s.updateKmBtn} onPress={() => router.push('/modals/km-update')}>
          <Text style={s.updateKmBtnText}>+ Actualizează km</Text>
        </TouchableOpacity>
      </View>

      {/* Summary chips */}
      <View style={s.chips}>
        <View style={s.chip}>
          <Text style={[s.chipVal, { color: Colors.urgent }]}>{urgentCount}</Text>
          <Text style={s.chipLbl}>urgente</Text>
        </View>
        <View style={s.chip}>
          <Text style={[s.chipVal, { color: Colors.warning }]}>{warningCount}</Text>
          <Text style={s.chipLbl}>atenție</Text>
        </View>
        <View style={s.chip}>
          <Text style={s.chipVal}>{currentKm.toLocaleString('ro-RO')}</Text>
          <Text style={s.chipLbl}>km curenți</Text>
        </View>
      </View>

      {/* Parts list */}
      {parts.map((part) => {
        const sc = getStatusColors(part.status);
        const weeks = part.remaining > 0 ? estimateWeeks(part.remaining) : 0;
        return (
          <View
            key={part.name}
            style={[s.card, { borderColor: part.status !== 'ok' ? sc.border : Colors.border }]}
          >
            <View style={s.cardTop}>
              <View style={s.nameRow}>
                <Text style={s.icon}>{part.icon}</Text>
                <Text style={s.partName}>{part.name}</Text>
              </View>
              <View style={[s.badge, { backgroundColor: sc.bg, borderColor: sc.border }]}>
                <Text style={[s.badgeText, { color: sc.fill }]}>{sc.text}</Text>
              </View>
            </View>

            {/* Progress bar */}
            <View style={s.track}>
              <View style={[s.fill, { width: `${part.progress}%`, backgroundColor: sc.fill }]} />
            </View>

            <View style={s.cardBottom}>
              <Text style={s.metaText}>
                Schimb la {part.nextKm.toLocaleString('ro-RO')} km
                {weeks > 0 ? `  ·  ~${weeks} săpt.` : ''}
              </Text>
              <Text style={[s.remaining, { color: sc.fill }]}>
                {part.remaining <= 0
                  ? `${Math.abs(part.remaining).toLocaleString('ro-RO')} km depășit`
                  : `${part.remaining.toLocaleString('ro-RO')} km rămași`}
              </Text>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  badge: {
    borderRadius: 5,
    borderWidth: 0.5,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  badgeText: { fontSize: 8, fontWeight: '700', letterSpacing: 0.8 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 0.5,
    marginBottom: Spacing.sm,
    marginHorizontal: Spacing.lg,
    padding: Spacing.md,
  },
  cardBottom: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  cardTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  chip: {
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    borderWidth: 0.5,
    flex: 1,
    padding: 10,
  },

  chipLbl: {
    color: Colors.textMuted,
    fontSize: 8,
    letterSpacing: 0.5,
    marginTop: 2,
    textTransform: 'uppercase',
  },
  chipVal: { color: Colors.text, fontSize: 14, fontWeight: '600' },
  chips: {
    flexDirection: 'row',
    gap: 8,
    padding: Spacing.lg,
  },
  container: { backgroundColor: Colors.background, flex: 1 },

  content: { paddingBottom: 40 },
  fill: { borderRadius: 3, height: '100%' },
  header: {
    alignItems: 'flex-end',
    backgroundColor: '#111',
    borderBottomColor: Colors.border,
    borderBottomWidth: 0.5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    paddingTop: 60,
  },
  icon: { fontSize: 16 },
  metaText: { color: Colors.textMuted, flex: 1, fontSize: 9 },
  nameRow: { alignItems: 'center', flexDirection: 'row', flex: 1, gap: 8 },
  partName: { color: Colors.text, flex: 1, fontSize: 12, fontWeight: '500' },
  remaining: { fontSize: 10, fontWeight: '600' },
  title: { ...Typography.h2 },
  track: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 3,
    height: 5,
    marginBottom: 8,
    overflow: 'hidden',
  },
  updateKmBtn: {
    backgroundColor: Colors.blueDark,
    borderColor: Colors.blueBorder,
    borderRadius: Radius.sm,
    borderWidth: 0.5,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  updateKmBtnText: { color: Colors.blue, fontSize: 11, fontWeight: '600' },
});
