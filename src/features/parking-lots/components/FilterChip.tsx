import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/shared/components/AppText';
import { colors, radii, spacing } from '@/shared/theme/tokens';

/** 켜고 끄는 목록 필터. */
export function FilterChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      style={[styles.chip, selected && styles.selected]}
      hitSlop={4}
    >
      <AppText
        variant="label"
        weight="bold"
        style={{ color: selected ? colors.inverse : colors.ink }}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  selected: { backgroundColor: colors.ink, borderColor: colors.ink },
});
