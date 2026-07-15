import { View, Text, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { useEffect, useState, useMemo } from 'react';
import { router } from 'expo-router';
import { supabase, PartLog } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { Spacing, Radius, Typography, useThemeColors } from '@/constants/theme';
import { DEFAULT_PARTS, getPartStatus, estimateWeeks, PartStatus } from '@/constants/parts';
import { useTranslation } from '@/i18n';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { AnimatedButton } from '@/components/AnimatedButton';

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
  const { t, language } = useTranslation();
  const Colors = useThemeColors();
  const s = useMemo(() => getStyles(Colors), [Colors]);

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
        return { color: Colors.urgent, text: t('statusUrgent') };
      case 'warning':
        return { color: Colors.warning, text: t('statusWarning') };
      case 'soon':
        return { color: Colors.blue, text: t('statusSoon') };
      default:
        return { color: Colors.success, text: t('statusOk') };
    }
  }

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={s.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.blue} />
      }
    >
      <Animated.View entering={FadeInDown.duration(500)} style={s.header}>
        <Text style={s.title}>{t('parts')}</Text>
        <AnimatedButton
          title={t('updateKm')?.replace('✏️ ', '')}
          variant="secondary"
          onPress={() => router.push('/modals/km-update')}
          style={{ paddingVertical: 8, paddingHorizontal: 12 }}
          textStyle={{ fontSize: 11 }}
        />
      </Animated.View>

      {/* Summary chips */}
      <Animated.View entering={FadeInUp.delay(100).duration(500)} style={s.chips}>
        <View style={s.chip}>
          <Text style={[s.chipVal, { color: Colors.urgent }]}>{urgentCount}</Text>
          <Text style={s.chipLbl}>{t('urgentPlural')}</Text>
        </View>
        <View style={s.chipDivider} />
        <View style={s.chip}>
          <Text style={[s.chipVal, { color: Colors.warning }]}>{warningCount}</Text>
          <Text style={s.chipLbl}>{t('warningPlural')}</Text>
        </View>
        <View style={s.chipDivider} />
        <View style={s.chip}>
          <Text style={s.chipVal}>{currentKm.toLocaleString(language)}</Text>
          <Text style={s.chipLbl}>{t('currentKmLabel')}</Text>
        </View>
      </Animated.View>

      <Animated.View entering={FadeInUp.delay(200).duration(500)} style={s.listContainer}>
        {parts.map((part, index) => {
          const sc = getStatusColors(part.status);
          const weeks = part.remaining > 0 ? estimateWeeks(part.remaining) : 0;
          return (
            <View key={part.name} style={[s.listItem, index === parts.length - 1 && s.listLastItem]}>
              <View style={s.itemTop}>
                <View style={s.nameRow}>
                  <Text style={s.icon}>{part.icon}</Text>
                  <Text style={s.partName}>{part.name}</Text>
                </View>
                <Text style={[s.statusText, { color: sc.color }]}>{sc.text}</Text>
              </View>

              <View style={s.metaRow}>
                <Text style={s.metaText}>
                  {t('changeAt', { km: part.nextKm.toLocaleString(language) })}
                  {weeks > 0 ? `  ·  ${t('weeksRemaining', { weeks })}` : ''}
                </Text>
                <Text style={[s.remaining, { color: sc.color }]}>
                  {part.remaining <= 0
                    ? t('kmExceeded', { km: Math.abs(part.remaining).toLocaleString(language) })
                    : t('kmRemaining', { km: part.remaining.toLocaleString(language) })}
                </Text>
              </View>

              <View style={s.track}>
                <View style={[s.fill, { width: `${part.progress}%`, backgroundColor: sc.color }]} />
              </View>
            </View>
          );
        })}
      </Animated.View>
    </ScrollView>
  );
}

const getStyles = (Colors: any) => StyleSheet.create({
  container: { backgroundColor: Colors.background, flex: 1 },
  content: { paddingBottom: 40 },
  header: {
    alignItems: 'center',
    backgroundColor: 'transparent',
    borderBottomWidth: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    paddingTop: 60,
  },
  title: { ...Typography.h1, color: Colors.text },

  chips: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.xl,
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  chip: {
    alignItems: 'center',
    flex: 1,
  },
  chipDivider: {
    width: StyleSheet.hairlineWidth,
    height: 30,
    backgroundColor: Colors.border,
  },
  chipVal: { color: Colors.text, fontSize: 18, fontWeight: '700' },
  chipLbl: {
    color: Colors.textMuted,
    fontSize: 9,
    letterSpacing: 1,
    marginTop: 4,
    textTransform: 'uppercase',
  },

  listContainer: {
    marginHorizontal: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  listItem: {
    padding: Spacing.lg,
    borderBottomColor: Colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  listLastItem: {
    borderBottomWidth: 0,
  },
  itemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  nameRow: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  icon: { fontSize: 16 },
  partName: { color: Colors.text, fontSize: 15, fontWeight: '600' },
  statusText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },

  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  metaText: { color: Colors.textSecondary, fontSize: 12, fontWeight: '500' },
  remaining: { fontSize: 12, fontWeight: '600' },

  track: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 2,
    height: 4,
    overflow: 'hidden',
  },
  fill: { borderRadius: 2, height: '100%' },
});
