import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/shared/components/AppText';
import { Icon } from '@/shared/components/Icon';
import { colors, radii, shadows, spacing } from '@/shared/theme/tokens';
import type { SelectedPlace } from '@/shared/types/location';
import type { PlaceSearchState } from '../hooks/usePlaceSearch';

/** 검색창 아래에 뜨는 결과 목록. 찾는 중·실패·결과 없음을 구분해 보여 준다. */
export function PlaceSearchResults({
  search,
  onChoose,
  onRetry,
}: {
  search: PlaceSearchState;
  onChoose: (place: SelectedPlace) => void;
  onRetry: () => void;
}) {
  return (
    <View style={styles.results}>
      {search.status === 'loading' ? (
        <View style={styles.state}>
          <ActivityIndicator color={colors.primary} />
          <AppText variant="caption" tone="secondary">
            찾고 있어요
          </AppText>
        </View>
      ) : search.status === 'error' ? (
        <View style={styles.state}>
          <AppText variant="caption" tone="danger" style={styles.flex}>
            장소를 불러오지 못했어요.
          </AppText>
          <Pressable onPress={onRetry} hitSlop={8} accessibilityRole="button">
            <AppText variant="caption" weight="bold" tone="primary">
              다시 시도
            </AppText>
          </Pressable>
        </View>
      ) : search.status === 'done' && search.results.length === 0 ? (
        <View style={styles.stateColumn}>
          <AppText variant="label" weight="bold">
            검색 결과가 없어요
          </AppText>
          <AppText variant="caption" tone="secondary">
            용인시 안의 다른 장소 이름이나 주소로 찾아보세요.
          </AppText>
        </View>
      ) : search.status === 'done' ? (
        <ScrollView keyboardShouldPersistTaps="handled" style={styles.list}>
          {search.results.map((place) => (
            <Pressable
              key={place.id}
              onPress={() => onChoose(place)}
              android_ripple={{ color: 'rgba(0,0,0,0.06)' }}
              style={styles.row}
              accessibilityRole="button"
            >
              <Icon name="location-outline" color={colors.textSecondary} />
              <View style={styles.flex}>
                <AppText variant="label" weight="bold">
                  {place.name}
                </AppText>
                <AppText variant="micro" tone="secondary">
                  {place.address}
                </AppText>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  results: {
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    boxShadow: shadows.floating,
    overflow: 'hidden',
  },
  list: { maxHeight: 300 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  state: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.lg },
  stateColumn: { gap: spacing.xs, padding: spacing.lg },
});
