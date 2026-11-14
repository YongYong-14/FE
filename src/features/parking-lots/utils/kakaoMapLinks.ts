import type { ParkingLot } from '@/shared/types/map';

const place = (lot: ParkingLot) =>
  `${encodeURIComponent(lot.name)},${lot.coordinate.latitude},${lot.coordinate.longitude}`;

/** 카카오 지도에서 이 주차장까지 길안내를 연다. */
export const kakaoRouteUrl = (lot: ParkingLot) => `https://map.kakao.com/link/to/${place(lot)}`;

/** 카카오 지도에서 주변 주차장을 직접 찾는다. */
export const kakaoParkingSearchUrl = `https://map.kakao.com/link/search/${encodeURIComponent('주차장')}`;

/** OS 공유 창에 넘길 이름·주소·지도 링크. */
export const parkingLotShareMessage = (lot: ParkingLot) =>
  `${lot.name}\n${lot.address}\nhttps://map.kakao.com/link/map/${place(lot)}`;
