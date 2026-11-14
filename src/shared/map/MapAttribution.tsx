import { Linking, Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/shared/components/AppText';
import { colors, spacing } from '@/shared/theme/tokens';
import { MAP_ATTRIBUTION } from './GeoMap';

/** 타일 지도를 쓸 때 왼쪽 아래에 두는 출처 링크. 카카오 지도는 SDK가 로고를 직접 그린다. */
export function MapAttribution() {
  if (!MAP_ATTRIBUTION) return null;
  const { label, url } = MAP_ATTRIBUTION;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="지도 출처 OpenStreetMap"
      style={styles.attribution}
      onPress={() => void Linking.openURL(url).catch(() => undefined)}
    >
      <AppText variant="micro" tone="secondary">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  attribution: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.xs,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.xs,
  },
});
