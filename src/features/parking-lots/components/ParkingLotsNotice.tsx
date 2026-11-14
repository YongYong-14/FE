import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/shared/components/Button';
import { StateView } from '@/shared/components/StateView';
import { colors } from '@/shared/theme/tokens';
import type { ParkingLotsError, ParkingRadius } from '../hooks/useNearbyParkingLots';

interface ParkingLotsNoticeProps {
  /** 기준 위치(주차 위치·현재 위치)를 아직 얻지 못한 상태. */
  location: { loading: boolean; error: string | null; onRetry: () => void } | null;
  loading: boolean;
  /** 불러오는 동안 차지할 높이. 목록 두 줄과 같게 맞춘다. */
  loadingHeight: number;
  error: ParkingLotsError;
  radius: ParkingRadius;
  /** 필터를 적용하기 전 결과가 있는지. 서버 결과가 빈 것과 필터로 빈 것을 구분한다. */
  hasLots: boolean;
  filtered: boolean;
  openOnly: boolean;
  widerCount: number | null;
  onAgree: () => void;
  onReload: () => void;
  onResetFilters: () => void;
  onWiden: () => void;
  onOpenMap: () => void;
}

/** 주차장 목록 대신 보여 주는 안내. 위치 없음·불러오는 중·오류·결과 없음을 구분한다. */
export function ParkingLotsNotice({
  location,
  loading,
  loadingHeight,
  error,
  radius,
  hasLots,
  filtered,
  openOnly,
  widerCount,
  onAgree,
  onReload,
  onResetFilters,
  onWiden,
  onOpenMap,
}: ParkingLotsNoticeProps) {
  if (location) {
    return (
      <StateView
        compact
        loading={location.loading}
        icon="location-outline"
        title={location.loading ? '현재 위치를 확인하고 있어요' : '현재 위치를 확인해 주세요'}
        description={location.error ?? '위치 권한과 휴대폰 GPS를 확인해 주세요.'}
        actions={
          <Button label="위치 다시 확인" variant="outline" size="md" onPress={location.onRetry} />
        }
      />
    );
  }
  if (loading) {
    return (
      <View style={[styles.loading, { height: loadingHeight }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (error === 'consent') {
    return (
      <StateView
        compact
        icon="location-outline"
        title="위치기반서비스 동의가 필요해요"
        description="주변 주차장을 찾으려면 위치기반서비스 이용약관에 동의해 주세요."
        actions={<Button label="동의하러 가기" size="md" onPress={onAgree} />}
      />
    );
  }
  if (error) {
    return (
      <StateView
        compact
        icon="alert-circle-outline"
        title="주차장을 불러오지 못했어요"
        description="잠시 후 다시 시도해 주세요."
        actions={<Button label="다시 시도" variant="outline" size="md" onPress={onReload} />}
      />
    );
  }
  const resetButton =
    filtered && hasLots ? <Button label="필터 초기화" size="md" onPress={onResetFilters} /> : null;
  if (radius === 500) {
    return (
      <StateView
        compact
        icon="car-outline"
        title={hasLots ? '500m 안에 조건에 맞는\n주차장이 없어요' : '500m 안에 주차장이 없어요'}
        description={
          hasLots
            ? '필터를 바꾸거나 반경을 1km로 넓혀 보세요.'
            : widerCount
              ? `1km로 넓히면 ${widerCount}곳을 볼 수 있어요.`
              : '반경을 1km로 넓혀 다시 찾아보세요.'
        }
        actions={
          <>
            {resetButton}
            <Button
              label="1km로 넓히기"
              size="md"
              variant={resetButton ? 'outline' : 'primary'}
              onPress={onWiden}
            />
          </>
        }
      />
    );
  }
  return (
    <StateView
      compact
      icon="car-outline"
      title={
        hasLots && openOnly
          ? '반경 1km 안에 지금 운영 중인\n주차장이 없어요'
          : hasLots
            ? '반경 1km 안에 조건에 맞는\n주차장이 없어요'
            : '반경 1km 안에 주차장이 없어요'
      }
      description={
        hasLots
          ? '필터를 바꾸거나 지도 앱에서 더 넓은 범위를 찾아보세요.'
          : '지도 앱에서 더 넓은 범위를 찾아보세요.'
      }
      actions={
        <>
          {resetButton}
          <Button label="지도 앱에서 찾기" variant="outline" size="md" onPress={onOpenMap} />
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', justifyContent: 'center' },
});
