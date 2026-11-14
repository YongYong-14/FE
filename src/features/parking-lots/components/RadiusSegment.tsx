import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/shared/components/AppText';
import { colors, radii, shadows, spacing } from '@/shared/theme/tokens';
import type { ParkingRadius } from '../hooks/useNearbyParkingLots';

const options: { value: ParkingRadius; label: string }[] = [
  { value: 500, label: '500m' },
  { value: 1000, label: '1km' },
];

/** 조회 반경 선택. */
export function RadiusSegment({
  value,
  onChange,
}: {
  value: ParkingRadius;
  onChange: (next: ParkingRadius) => void;
}) {
  return (
    <View style={styles.segment} accessibilityRole="radiogroup">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            style={[styles.item, selected && styles.selected]}
          >
            <AppText
              variant="label"
              weight="bold"
              style={{ color: selected ? colors.ink : colors.textSecondary }}
            >
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  segment: {
    flexDirection: 'row',
    padding: spacing.xxs,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  item: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
  },
  selected: { backgroundColor: colors.surface, boxShadow: shadows.raised },
});
