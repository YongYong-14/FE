import { StyleSheet, View } from 'react-native';

import { AppText } from '@/shared/components/AppText';
import { colors, radii, shadows, spacing } from '@/shared/theme/tokens';

function LegendItem({
  color,
  label,
  shape = 'rect',
}: {
  color: string;
  label: string;
  shape?: 'circle' | 'rect';
}) {
  return (
    <View style={styles.item}>
      <View
        style={[
          styles.swatch,
          { borderColor: color, backgroundColor: `${color}40` },
          shape === 'circle' && styles.circle,
        ]}
      />
      <AppText variant="micro" weight="bold">
        {label}
      </AppText>
    </View>
  );
}

/** 지도 탭의 구역 범례. */
export function MapLegend() {
  return (
    <View
      style={styles.legend}
      accessible
      accessibilityLabel="범례. 회색 원은 주정차 금지 구역, 주황 네모는 신고 다발 구역"
    >
      <LegendItem color={colors.mapLevelOne} label="금지 구역" shape="circle" />
      <LegendItem color={colors.warning} label="신고 다발" />
    </View>
  );
}

const styles = StyleSheet.create({
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    minHeight: 36,
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    boxShadow: shadows.floating,
    flexShrink: 1,
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 12, height: 12, borderRadius: 2, borderWidth: 1.2 },
  circle: { borderRadius: 6 },
});
