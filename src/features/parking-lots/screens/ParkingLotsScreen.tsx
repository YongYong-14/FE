import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { AppState, Linking, Share, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FilterChip } from '../components/FilterChip';
import { ParkingLotCard } from '../components/ParkingLotCard';
import { ParkingLotsNotice } from '../components/ParkingLotsNotice';
import { ParkingLotSortDropdown } from '../components/ParkingLotSortDropdown';
import { RadiusSegment } from '../components/RadiusSegment';
import { useNearbyParkingLots, type ParkingRadius } from '../hooks/useNearbyParkingLots';
import {
  kakaoParkingSearchUrl,
  kakaoRouteUrl,
  parkingLotShareMessage,
} from '../utils/kakaoMapLinks';
import { filterParkingLots } from '../utils/parkingLotVisibility';
import { sortParkingLots, type ParkingLotSort } from '../utils/sortParkingLots';
import { useSession } from '@/features/auth';
import { useParking } from '@/features/parking';
import { mapService } from '@/services';
import { useDeviceLocation } from '@/shared/hooks/useDeviceLocation';
import { AppText } from '@/shared/components/AppText';
import { MapBottomSheet, type MapBottomSheetHandle } from '@/shared/components/MapBottomSheet';
import { CoordinateMap } from '@/shared/map/CoordinateMap';
import { LotPin } from '@/shared/map/MapMarkers';
import { colors, radii, spacing, touchTarget } from '@/shared/theme/tokens';
import type { ParkingLot } from '@/shared/types/map';

// 시트 손잡이 + 반경·정렬 줄 + 필터 줄. 접힘에서는 여기까지, 중간에서는 주차장 두 곳까지 보인다.
const SHEET_HEADER_HEIGHT = touchTarget + touchTarget + spacing.md + 36 + spacing.md;
/** 접힌 주차장 한 줄의 높이(ParkingLotCard의 최소 높이 + 위아래 여백). */
const LOT_ROW_HEIGHT = 96;

const distanceText = (lot: ParkingLot) => `${Math.round(lot.distanceMeters)}m`;
/**
 * 주변 주차장(GET /parking-lots/nearby). 최근 주차 위치(없으면 현재 위치) 기준 직선 거리순이다.
 * 500m 안에 없으면 서버가 1km까지 넓혀 찾는다. 운영 중·공영·유료 필터는 앱이 응답으로 거른다.
 * 공유는 OS 공유 창, 길안내·외부 검색은 카카오 지도 링크로 연다.
 */
export function ParkingLotsScreen() {
  const insets = useSafeAreaInsets();
  const safeHorizontalPadding = {
    paddingLeft: spacing.xl + insets.left,
    paddingRight: spacing.xl + insets.right,
  };
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const sheet = useRef<MapBottomSheetHandle>(null);
  const lotOffsets = useRef(new Map<string, number>());
  const pendingPinId = useRef<string | null>(null);
  const scrollFrame = useRef<number | null>(null);
  const scrollToPinnedLot = useCallback(() => {
    if (!pendingPinId.current) return;
    if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current);
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = null;
      const y = pendingPinId.current ? lotOffsets.current.get(pendingPinId.current) : undefined;
      if (y !== undefined) list.current?.scrollTo({ y, animated: true });
    });
  }, []);
  useEffect(
    () => () => {
      if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current);
    },
    [],
  );
  const { requireAgreement } = useSession();
  const { records, latest } = useParking();
  const parkedAt =
    latest?.coordinate ?? records.find((record) => record.place.coordinate)?.place.coordinate;
  const gps = useDeviceLocation(!parkedAt);
  const origin = parkedAt ?? gps.coordinate ?? mapService.currentLocation();
  const missingLocation = !parkedAt && !gps.coordinate;
  const [radius, setRadius] = useState<ParkingRadius>(500);
  const [openOnly, setOpenOnly] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [recenterKey, setRecenterKey] = useState(0);
  useFocusEffect(
    useCallback(() => {
      const refreshTime = () => setNow(Date.now());
      refreshTime();
      // 탭에 들어올 때마다 지도를 기준 위치 가운데로 되돌린다. 그 뒤 사용자가 옮긴 위치는 유지한다.
      setRecenterKey((key) => key + 1);
      const timer = setInterval(refreshTime, 30_000);
      const listener = AppState.addEventListener('change', (state) => {
        if (state === 'active') refreshTime();
      });
      return () => {
        clearInterval(timer);
        listener.remove();
      };
    }, []),
  );
  const [publicOnly, setPublicOnly] = useState(false);
  const [paidOnly, setPaidOnly] = useState(false);
  const [sort, setSort] = useState<ParkingLotSort>('distance');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  /** 접힌 상태의 첫 두 주차장 줄 높이와, 안내 문구만 있을 때의 내용 높이. 시트 기본 높이를 여기에 맞춘다. */
  const [rowHeights, setRowHeights] = useState<[number, number]>([LOT_ROW_HEIGHT, LOT_ROW_HEIGHT]);
  const [noticeHeight, setNoticeHeight] = useState(LOT_ROW_HEIGHT * 2);
  const { lots, widerCount, loading, error, reload } = useNearbyParkingLots(
    origin,
    radius,
    !missingLocation,
  );
  const visible = useMemo(
    () =>
      sortParkingLots(
        filterParkingLots(lots, { openOnly, publicOnly, paidOnly }, new Date(now)),
        sort,
      ),
    [lots, now, openOnly, publicOnly, paidOnly, sort],
  );
  useEffect(scrollToPinnedLot, [expandedId, visible, scrollToPinnedLot]);
  const selected = visible.find((lot) => lot.id === selectedId) ?? visible[0];
  const filtered = openOnly || publicOnly || paidOnly;
  /** 목록 구성이 바뀌면 핀으로 고른 주차장을 따라가던 스크롤과 펼친 상세를 푼다. */
  function collapse() {
    pendingPinId.current = null;
    setExpandedId(null);
  }
  function resetFilters() {
    setOpenOnly(false);
    setPublicOnly(false);
    setPaidOnly(false);
    collapse();
  }
  async function openMap(lot?: ParkingLot) {
    try {
      setActionError(null);
      const url = lot ? kakaoRouteUrl(lot) : kakaoParkingSearchUrl;
      await Linking.openURL(url);
    } catch {
      setActionError('지도 앱을 열지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  }
  async function share(lot: ParkingLot) {
    try {
      setActionError(null);
      await Share.share({ message: parkingLotShareMessage(lot) });
    } catch {
      setActionError('공유 창을 열지 못했어요. 다시 시도해 주세요.');
    }
  }

  function changeRadius(next: ParkingRadius) {
    if (next === radius) return;
    setRadius(next);
    setSelectedId(null);
    collapse();
  }

  // 기본 높이에서는 주차장 두 곳이 잘리지 않고 보이고, 더 있으면 목록을 내려서 본다.
  const showingLots = !missingLocation && !loading && !error && visible.length > 0;
  const listPeek = showingLots
    ? rowHeights[0] + (visible.length > 1 ? rowHeights[1] : 0)
    : noticeHeight + spacing.xl;

  return (
    <View style={styles.root}>
      <MapBottomSheet
        ref={sheet}
        accessibilityLabel="주변 주차장 패널 높이"
        collapsedHeight={SHEET_HEADER_HEIGHT}
        middleHeight={SHEET_HEADER_HEIGHT + listPeek}
        coverScreen
        onCollapse={() => list.current?.scrollTo({ y: 0, animated: false })}
        map={
          <CoordinateMap
            coordinate={missingLocation ? null : origin}
            zoom={radius === 500 ? 16 : 15}
            fit={showingLots ? visible.map((lot) => lot.coordinate) : undefined}
            recenterKey={recenterKey}
          >
            {(projector) =>
              !missingLocation && !loading && !error
                ? visible.map((lot) => {
                    const point = projector.toScreen(lot.coordinate);
                    return (
                      <LotPin
                        key={lot.id}
                        point={{ left: point.x, top: point.y }}
                        selected={lot.id === selected?.id}
                        caption={distanceText(lot)}
                        label={`${lot.name}, 직선 거리 ${distanceText(lot)}`}
                        onPress={() => {
                          pendingPinId.current = lot.id;
                          setSelectedId(lot.id);
                          setExpandedId(lot.id);
                          sheet.current?.reveal();
                          scrollToPinnedLot();
                        }}
                      />
                    );
                  })
                : null
            }
          </CoordinateMap>
        }
      >
        <View style={styles.sheetContent}>
          <View style={[styles.headerRow, safeHorizontalPadding]}>
            <RadiusSegment value={radius} onChange={changeRadius} />
            <ParkingLotSortDropdown
              value={sort}
              onChange={(next) => {
                if (next === sort) return;
                setSort(next);
                setSelectedId(null);
                collapse();
                list.current?.scrollTo({ y: 0, animated: false });
              }}
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.chips, safeHorizontalPadding]}
            style={styles.chipScroll}
          >
            <FilterChip
              label="운영 중"
              selected={openOnly}
              onPress={() => {
                setOpenOnly((value) => !value);
                collapse();
              }}
            />
            <FilterChip
              label="공영"
              selected={publicOnly}
              onPress={() => {
                setPublicOnly((value) => !value);
                collapse();
              }}
            />
            <FilterChip
              label="유료"
              selected={paidOnly}
              onPress={() => {
                setPaidOnly((value) => !value);
                collapse();
              }}
            />
          </ScrollView>

          <ScrollView
            ref={list}
            style={styles.list}
            contentContainerStyle={[styles.listContent, safeHorizontalPadding]}
            onContentSizeChange={scrollToPinnedLot}
            persistentScrollbar
            onScrollBeginDrag={() => {
              pendingPinId.current = null;
            }}
            onTouchStart={() => {
              pendingPinId.current = null;
            }}
          >
            {!showingLots ? (
              <View onLayout={(event) => setNoticeHeight(event.nativeEvent.layout.height)}>
                <ParkingLotsNotice
                  location={
                    missingLocation
                      ? {
                          loading: gps.loading,
                          error: gps.error,
                          onRetry: () => void gps.refresh(),
                        }
                      : null
                  }
                  loading={loading}
                  loadingHeight={LOT_ROW_HEIGHT * 2}
                  error={error}
                  radius={radius}
                  hasLots={lots.length > 0}
                  filtered={filtered}
                  openOnly={openOnly}
                  widerCount={widerCount}
                  onAgree={() => void requireAgreement('LOCATION_SERVICE')}
                  onReload={reload}
                  onResetFilters={resetFilters}
                  onWiden={() => changeRadius(1000)}
                  onOpenMap={() => void openMap()}
                />
              </View>
            ) : (
              <>
                {visible.map((lot, index) => (
                  <View
                    key={lot.id}
                    onLayout={(event) => {
                      const { y, height } = event.nativeEvent.layout;
                      lotOffsets.current.set(lot.id, y);
                      // 상세를 펼친 줄은 기본 높이 계산에서 뺀다.
                      if (index < 2 && expandedId !== lot.id) {
                        setRowHeights((previous) => {
                          if (Math.abs((previous[index] ?? 0) - height) < 0.5) return previous;
                          const next: [number, number] = [previous[0], previous[1]];
                          next[index] = height;
                          return next;
                        });
                      }
                      if (pendingPinId.current === lot.id) scrollToPinnedLot();
                    }}
                  >
                    <ParkingLotCard
                      lot={lot}
                      selected={lot.id === selected?.id}
                      last={index === visible.length - 1}
                      expanded={expandedId === lot.id}
                      onToggle={() => {
                        pendingPinId.current = null;
                        setSelectedId(lot.id);
                        setExpandedId((previous) => (previous === lot.id ? null : lot.id));
                      }}
                      onShare={() => void share(lot)}
                      onRoute={() => void openMap(lot)}
                    />
                  </View>
                ))}
              </>
            )}
          </ScrollView>
        </View>
      </MapBottomSheet>

      {actionError ? (
        <View
          style={[
            styles.actionError,
            { left: spacing.xl + insets.left, right: spacing.xl + insets.right },
          ]}
        >
          <AppText variant="caption" tone="danger">
            {actionError}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.mapBase },
  sheetContent: { flex: 1, gap: spacing.md },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: touchTarget,
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  chipScroll: { flexGrow: 0 },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.xl, alignItems: 'center' },
  list: { flex: 1 },
  listContent: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl },
  actionError: {
    position: 'absolute',
    top: '25%',
    left: spacing.xl,
    right: spacing.xl,
    padding: spacing.md,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
  },
});
