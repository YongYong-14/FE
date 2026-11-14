import { useCallback, useEffect, useState } from 'react';

import { isApiError, parkingLotService } from '@/services';
import type { Coordinate } from '@/shared/types/location';
import type { ParkingLot } from '@/shared/types/map';

export type ParkingRadius = 500 | 1000;
export type ParkingLotsError = 'consent' | 'failed' | null;

/**
 * 기준 위치 주변 주차장(GET /parking-lots/nearby)을 조회한다.
 * 서버는 500m에 없으면 1km까지 넓혀 돌려주지만, 500m를 고른 화면에는 500m 안의 결과만 준다.
 */
export function useNearbyParkingLots(
  { latitude, longitude }: Coordinate,
  radius: ParkingRadius,
  enabled: boolean,
) {
  const [lots, setLots] = useState<ParkingLot[]>([]);
  /** 500m에 없어 서버가 1km까지 넓혀 찾은 주차장 수. 500m 빈 화면의 안내에만 쓴다. */
  const [widerCount, setWiderCount] = useState<number | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState<ParkingLotsError>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const requestKey = `${latitude},${longitude},${radius},${reloadKey}`;

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    parkingLotService
      .search({ latitude, longitude }, radius)
      .then((result) => {
        if (!active) return;
        setLots(
          radius === 500 ? result.lots.filter((lot) => lot.distanceMeters <= 500) : result.lots,
        );
        setWiderCount(radius === 500 && result.expanded ? result.lots.length : null);
        setError(null);
        setLoadedKey(requestKey);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(isApiError(cause, 'LOCATION_CONSENT_REQUIRED') ? 'consent' : 'failed');
        setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [latitude, longitude, radius, requestKey, enabled]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { lots, widerCount, loading: loadedKey !== requestKey, error, reload };
}
