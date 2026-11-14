import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { mapService } from '@/services';
import type { GeoBounds } from '@/shared/types/map';
import { queryBoxes } from '@/shared/utils/mercator';
import { mergeZones, type BoxEntry } from '../utils/riskOverlays';

/** 한 화면에서 동시에 조회하는 칸 수(칸 하나는 약 1.8km). */
const MAX_BOXES = 12;
/** 이동·확대를 멈춘 뒤 조회를 시작하기까지 기다리는 시간. */
const FETCH_DELAY_MS = 250;
/** 같은 칸을 다시 조회하기 전까지 쓰는 시간(요일·시간대가 바뀔 수 있음). */
const BOX_TTL_MS = 10 * 60 * 1000;

/** 화면 범위의 위험 구역(GET /map/risk-zones)을 칸 단위로 조회하고 받은 칸은 잠시 보관한다. */
export function useRiskZones({ minLat, maxLat, minLng, maxLng }: GeoBounds, ready: boolean) {
  const [boxCache, setBoxCache] = useState<Record<string, BoxEntry>>({});
  const inFlight = useRef(new Set<string>());
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const { boxes, truncated } = useMemo(
    () =>
      ready
        ? queryBoxes({ minLat, maxLat, minLng, maxLng }, MAX_BOXES)
        : { boxes: [], truncated: false },
    [ready, minLat, maxLat, minLng, maxLng],
  );

  // 이동·확대를 멈추면 화면 범위의 칸 중 아직 받지 않은 칸만 조회한다.
  useEffect(() => {
    const missing = boxes.filter((box) => !boxCache[box.key] && !inFlight.current.has(box.key));
    if (missing.length === 0) return;
    const timer = setTimeout(() => {
      for (const box of missing) {
        inFlight.current.add(box.key);
        mapService
          .riskZones(box.bounds)
          .then(
            (data): BoxEntry => ({ status: 'done', data }),
            // 조회 실패를 0건으로 보여주지 않는다.
            (): BoxEntry => ({ status: 'error' }),
          )
          .then((entry) => {
            inFlight.current.delete(box.key);
            if (!mounted.current) return;
            setBoxCache((previous) => ({ ...previous, [box.key]: entry }));
            // 요일·시간대 기준이 바뀔 수 있어 받은 칸은 일정 시간 뒤 버리고 다시 조회한다.
            if (entry.status === 'done') {
              setTimeout(() => {
                if (!mounted.current) return;
                setBoxCache((previous) => {
                  const { [box.key]: expired, ...rest } = previous;
                  return expired ? rest : previous;
                });
              }, BOX_TTL_MS);
            }
          });
      }
    }, FETCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [boxes, boxCache]);

  const entries = useMemo(() => boxes.map((box) => boxCache[box.key]), [boxes, boxCache]);
  const status: 'loading' | 'error' | 'done' = entries.some((entry) => entry?.status === 'error')
    ? 'error'
    : entries.some((entry) => !entry) || !ready
      ? 'loading'
      : 'done';
  const data = useMemo(() => mergeZones(entries), [entries]);

  /** 실패한 칸만 버려 다시 조회하게 한다. */
  const retry = useCallback(() => {
    setBoxCache((previous) =>
      Object.fromEntries(Object.entries(previous).filter(([, entry]) => entry.status === 'done')),
    );
  }, []);

  return { data, status, truncated, retry };
}
