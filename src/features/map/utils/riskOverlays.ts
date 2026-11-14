import { countBubbleSize } from '@/shared/map/MapMarkers';
import type { Coordinate } from '@/shared/types/location';
import type { MapPoint, RiskArea, RiskZoneData } from '@/shared/types/map';
import type { Projector } from '@/shared/utils/mercator';

/** 조회 칸 하나의 결과. 실패한 칸은 0건으로 취급하지 않고 따로 표시한다. */
export type BoxEntry = { status: 'done'; data: RiskZoneData } | { status: 'error' };

const coordinateKey = (coordinate: Coordinate) =>
  `${coordinate.latitude.toFixed(6)}:${coordinate.longitude.toFixed(6)}`;

/** 여러 칸의 조회 결과를 합친다. 칸 경계의 같은 구역은 한 번만 그린다. */
export function mergeZones(entries: (BoxEntry | undefined)[]): RiskZoneData | null {
  const done = entries.flatMap((entry) => (entry?.status === 'done' ? [entry.data] : []));
  const first = done[0];
  if (!first) return null;
  const facilities = new Map<string, RiskZoneData['facilityZones'][number]>();
  const cells = new Map<string, RiskZoneData['cells'][number]>();
  for (const data of done) {
    for (const zone of data.facilityZones) {
      facilities.set(`${zone.zoneType}:${coordinateKey(zone.coordinate)}`, zone);
    }
    for (const cell of data.cells) cells.set(coordinateKey(cell.coordinate), cell);
  }
  return {
    facilityZones: [...facilities.values()],
    cells: [...cells.values()],
    dataPeriod: done.find((data) => data.dataPeriod)?.dataPeriod ?? null,
    slot: first.slot,
  };
}

export interface Overlays {
  areas: RiskArea[];
  bubbles: { id: string; point: MapPoint; count: number; placement: 'above' | 'below' }[];
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const intersects = (a: Box, b: Box) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** 좌표 구역 → 화면 px 표시 요소. 화면 밖은 그리지 않고, 겹치는 말풍선은 건수가 많은 것만 남긴다. */
export function toOverlays(
  data: RiskZoneData,
  projector: Projector,
  withBubbles: boolean,
): Overlays {
  const { width, height } = projector.size;
  const margin = 80;
  const visible = (x: number, y: number) =>
    x > -margin && y > -margin && x < width + margin && y < height + margin;

  const areas: RiskArea[] = [];
  const candidates: { id: string; x: number; top: number; bottom: number; count: number }[] = [];
  data.cells.forEach((cell, index) => {
    const { x, y } = projector.toScreen(cell.coordinate);
    if (!visible(x, y)) return;
    const side = Math.max(0, projector.metersToPixels(cell.sizeMeters));
    const id = `cell-${index}`;
    areas.push({
      id,
      level: 2,
      shape: {
        kind: 'rect',
        rect: { left: x - side / 2, top: y - side / 2, width: side, height: side },
      },
      badge: { left: x, top: y - side / 2 },
      reportCount: cell.reportCount,
    });
    // 신고 건수 0은 문구를 숨긴다(명세 5절).
    if (cell.reportCount > 0) {
      candidates.push({ id, x, top: y - side / 2, bottom: y + side / 2, count: cell.reportCount });
    }
  });
  data.facilityZones.forEach((zone, index) => {
    const { x, y } = projector.toScreen(zone.coordinate);
    if (!visible(x, y)) return;
    const center = { left: x, top: y };
    areas.push({
      id: `facility-${index}`,
      level: 1,
      shape: {
        kind: 'circle',
        center,
        size: Math.max(0, projector.metersToPixels(zone.radiusMeters * 2)),
      },
      badge: center,
      reportCount: 0,
    });
  });

  const bubbles: Overlays['bubbles'] = [];
  if (withBubbles) {
    // 건수가 많은 칸부터 칸 위에, 자리가 없으면 칸 아래에 놓고 그래도 겹치면 생략한다.
    const placed: Box[] = [];
    for (const candidate of [...candidates].sort((a, b) => b.count - a.count)) {
      const size = countBubbleSize(candidate.count);
      const horizontal = {
        left: candidate.x - size.width / 2 - 1,
        right: candidate.x + size.width / 2 + 1,
      };
      const options = [
        {
          placement: 'above' as const,
          anchor: candidate.top,
          box: { ...horizontal, top: candidate.top - size.height - 1, bottom: candidate.top + 1 },
        },
        {
          placement: 'below' as const,
          anchor: candidate.bottom,
          box: {
            ...horizontal,
            top: candidate.bottom - 1,
            bottom: candidate.bottom + size.height + 1,
          },
        },
      ];
      const choice = options.find(
        (option) => !placed.some((other) => intersects(option.box, other)),
      );
      if (!choice) continue;
      placed.push(choice.box);
      bubbles.push({
        id: candidate.id,
        point: { left: candidate.x, top: choice.anchor },
        count: candidate.count,
        placement: choice.placement,
      });
    }
  }
  return { areas, bubbles };
}
