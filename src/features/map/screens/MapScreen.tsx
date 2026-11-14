import { useCallback, useMemo, useState } from 'react';
import { Keyboard, Linking, Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { mapService } from '@/services';
import { AppText } from '@/shared/components/AppText';
import { Icon } from '@/shared/components/Icon';
import { IconButton } from '@/shared/components/IconButton';
import { InfoRow } from '@/shared/components/InfoRow';
import { useDeviceLocation } from '@/shared/hooks/useDeviceLocation';
import { GeoMap, MAP_ATTRIBUTION } from '@/shared/map/GeoMap';
import { MAP_MAX_ZOOM as MAX_ZOOM, MAP_MIN_ZOOM as MIN_ZOOM } from '@/shared/map/constants';
import { CountBubble, LocationDot, PlacePin, RiskAreaShape } from '@/shared/map/MapMarkers';
import {
  colors,
  fonts,
  radii,
  shadows,
  spacing,
  textMetrics,
  touchTarget,
} from '@/shared/theme/tokens';
import type { Coordinate, SelectedPlace } from '@/shared/types/location';
import { createProjector, type MapView, type ViewSize } from '@/shared/utils/mercator';
import { MapLegend } from '../components/MapLegend';
import { PlaceSearchResults } from '../components/PlaceSearchResults';
import { usePlaceSearch } from '../hooks/usePlaceSearch';
import { useRiskZones } from '../hooks/useRiskZones';
import { toOverlays, type Overlays } from '../utils/riskOverlays';

/** 처음 보여줄 확대 단계(휴대폰 가로 약 750m). */
const DEFAULT_ZOOM = 16;
/** 이보다 축소하면 칸이 작아 신고 건수 말풍선을 숨긴다. */
const COUNT_MIN_ZOOM = 15.5;

const NO_OVERLAYS: Overlays = { areas: [], bubbles: [] };

const clampZoom = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

/**
 * 지도 탭. 끌어서 이동하고 확대·축소하며 화면 범위의 금지 구역과 신고 다발 칸
 * (GET /map/risk-zones)을 본다. 검색으로 고른 장소로 이동할 수 있고,
 * 검색과 선택만으로 주차 분석을 시작하지 않는다.
 */
export function MapScreen() {
  const gps = useDeviceLocation();
  const current: Coordinate = gps.coordinate ?? mapService.currentLocation();
  const { latitude, longitude } = current;
  const [selectedView, setView] = useState<MapView | null>(null);
  const view = useMemo(
    () => selectedView ?? { center: { latitude, longitude }, zoom: DEFAULT_ZOOM },
    [selectedView, latitude, longitude],
  );
  const [size, setSize] = useState<ViewSize>({ width: 0, height: 0 });
  const [showCounts, setShowCounts] = useState(true);
  const [focused, setFocused] = useState(false);
  const [selected, setSelected] = useState<SelectedPlace | null>(null);
  const { query, search, changeQuery, fillQuery, retry: retrySearch } = usePlaceSearch();

  const ready = size.width > 0 && size.height > 0;
  const projector = useMemo(() => createProjector(view, size), [view, size]);
  const zones = useRiskZones(projector.bounds, ready);
  const countsVisible = showCounts && view.zoom >= COUNT_MIN_ZOOM;
  // 검색어 입력처럼 지도와 무관한 변경에서는 표시 요소를 다시 계산하지 않는다.
  const overlays = useMemo(
    () => (zones.data ? toOverlays(zones.data, projector, countsVisible) : NO_OVERLAYS),
    [zones.data, projector, countsVisible],
  );

  // 신고 건수는 확대했을 때만 보이지만 따로 안내하지 않는다. 가장자리가 잘렸을 때만 알린다.
  const hint = zones.truncated ? '확대하면 가장자리 구역도 보여요' : null;

  const changeView = useCallback((next: MapView) => {
    setView({ center: next.center, zoom: clampZoom(next.zoom) });
  }, []);

  function zoomBy(step: number) {
    setView((previous) => ({
      center: previous?.center ?? current,
      zoom: clampZoom(Math.round(previous?.zoom ?? DEFAULT_ZOOM) + step),
    }));
  }

  function choose(place: SelectedPlace) {
    setSelected(place);
    fillQuery(place.name);
    setFocused(false);
    Keyboard.dismiss();
    // 고른 장소로 지도를 옮긴다(멀리 축소해 있었다면 기본 확대 단계로).
    setView((previous) => ({
      center: place.coordinate,
      zoom: Math.max(previous?.zoom ?? DEFAULT_ZOOM, DEFAULT_ZOOM),
    }));
  }

  function clear() {
    changeQuery('');
    setSelected(null);
  }

  function moveToCurrent() {
    clear();
    void gps.refresh().then((coordinate) => {
      if (coordinate) setView({ center: coordinate, zoom: DEFAULT_ZOOM });
    });
  }

  const showResults = focused && query.trim().length > 0 && !selected;
  const currentPoint = projector.toScreen(current);
  const selectedPoint = selected ? projector.toScreen(selected.coordinate) : null;

  return (
    <View style={styles.root}>
      <GeoMap
        view={view}
        size={size}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        onViewChange={changeView}
        onSizeChange={setSize}
        style={StyleSheet.absoluteFill}
      >
        {ready ? overlays.areas.map((area) => <RiskAreaShape key={area.id} area={area} />) : null}
        {ready
          ? overlays.bubbles.map((bubble) => (
              <CountBubble
                key={`c-${bubble.id}`}
                point={bubble.point}
                count={bubble.count}
                placement={bubble.placement}
              />
            ))
          : null}
        {ready && gps.coordinate ? (
          <LocationDot point={{ left: currentPoint.x, top: currentPoint.y }} />
        ) : null}
        {ready && selected && selectedPoint ? (
          <PlacePin point={{ left: selectedPoint.x, top: selectedPoint.y }} label={selected.name} />
        ) : null}
      </GeoMap>

      <SafeAreaView edges={['top', 'left', 'right']} style={styles.top} pointerEvents="box-none">
        <View style={styles.searchBar}>
          <Icon name="search" color={colors.ink} size="md" />
          <TextInput
            value={query}
            onChangeText={(text) => {
              setSelected(null);
              changeQuery(text);
            }}
            onFocus={() => setFocused(true)}
            placeholder="어디에 주차하시나요?"
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
            returnKeyType="search"
            onSubmitEditing={() => {
              // 키보드의 검색 키는 첫 결과로 이동한다.
              if (search.status === 'done' && search.results[0]) choose(search.results[0]);
            }}
            accessibilityLabel="장소 이름이나 주소 검색"
          />
          {query ? (
            <Pressable
              onPress={clear}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="검색어 지우기"
            >
              <Icon name="close" color={colors.textSecondary} size="md" />
            </Pressable>
          ) : null}
        </View>

        {showResults ? (
          <PlaceSearchResults search={search} onChoose={choose} onRetry={retrySearch} />
        ) : (
          <View style={styles.toggle}>
            <AppText variant="caption" weight="bold">
              신고 건수
            </AppText>
            <Switch
              value={showCounts}
              onValueChange={setShowCounts}
              trackColor={{ true: colors.primary, false: colors.line }}
              thumbColor={colors.surface}
              accessibilityLabel="신고 건수 표시"
            />
          </View>
        )}
      </SafeAreaView>

      <SafeAreaView edges={['left', 'right']} style={styles.bottom} pointerEvents="box-none">
        <View style={styles.zoomColumn} pointerEvents="box-none">
          <IconButton name="add" label="지도 확대" onPress={() => zoomBy(1)} floating />
          <IconButton name="remove" label="지도 축소" onPress={() => zoomBy(-1)} floating />
        </View>
        <View style={styles.bottomRow} pointerEvents="box-none">
          <MapLegend />
          <IconButton name="locate" label="현재 위치로 이동" onPress={moveToCurrent} floating />
        </View>
        {selected ? (
          <View style={styles.placeCard} accessibilityLiveRegion="polite">
            <AppText variant="subtitle" weight="bold">
              {selected.name}
            </AppText>
            <AppText variant="caption" tone="secondary">
              {selected.address}
            </AppText>
            <AppText variant="caption" tone="body">
              {selected.isSupportedRegion
                ? '주변 주정차 금지 구역과 신고 다발 구역을 지도에서 확인하세요. 검색만으로 주차 분석은 시작하지 않아요.'
                : '용인시 밖이에요. 이 지역은 위험 정보를 제공하지 않아요.'}
            </AppText>
          </View>
        ) : null}
        {zones.status === 'error' ? (
          <View style={styles.zoneError} accessibilityRole="alert">
            <AppText variant="caption" weight="bold" style={styles.flex}>
              일부 위험 구역을 불러오지 못했어요
            </AppText>
            <Pressable onPress={zones.retry} hitSlop={8} accessibilityRole="button">
              <AppText variant="caption" weight="bold" tone="primary">
                다시 시도
              </AppText>
            </Pressable>
          </View>
        ) : null}
        {zones.status === 'loading' || gps.error || hint ? (
          <View style={styles.noteBox}>
            <InfoRow
              variant="micro"
              items={
                zones.status === 'loading'
                  ? [{ icon: 'reload-outline', text: '위험 구역을 불러오고 있어요' }]
                  : [
                      ...(gps.error
                        ? [{ icon: 'location-outline' as const, text: gps.error }]
                        : []),
                      ...(hint
                        ? [
                            {
                              icon: 'information-circle-outline',
                              text: hint,
                            } as const,
                          ]
                        : []),
                    ]
              }
            />
          </View>
        ) : null}
        {MAP_ATTRIBUTION ? (
          <Pressable
            onPress={() => void Linking.openURL(MAP_ATTRIBUTION?.url ?? '')}
            accessibilityRole="link"
            accessibilityLabel={`지도 데이터 출처 ${MAP_ATTRIBUTION.label}`}
            hitSlop={6}
            style={styles.attributionLink}
          >
            <AppText variant="micro" tone="secondary" style={styles.attribution}>
              {MAP_ATTRIBUTION.label}
            </AppText>
          </Pressable>
        ) : null}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.mapLand },
  flex: { flex: 1 },
  top: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  searchBar: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    paddingLeft: spacing.lg,
    paddingRight: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    boxShadow: shadows.floating,
  },
  input: {
    flex: 1,
    fontFamily: fonts.regular,
    ...textMetrics(15),
    color: colors.ink,
    paddingVertical: 12,
  },
  toggle: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 40,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    boxShadow: shadows.floating,
  },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing.lg,
    gap: spacing.md,
  },
  zoomColumn: { alignSelf: 'flex-end', gap: spacing.sm },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  placeCard: {
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    boxShadow: shadows.floating,
  },
  noteBox: {
    gap: 2,
    minHeight: touchTarget / 3,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.xs,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  attributionLink: { alignSelf: 'flex-end' },
  attribution: { textDecorationLine: 'underline' },
  zoneError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    boxShadow: shadows.floating,
  },
});
