import { useCallback, useEffect, useState } from 'react';

import { placeService } from '@/services';
import type { SelectedPlace } from '@/shared/types/location';

export type PlaceSearchState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; results: SelectedPlace[] }
  | { status: 'error' };

/** 입력을 멈춘 뒤 검색을 시작하기까지 기다리는 시간. */
const SEARCH_DELAY_MS = 250;

/** 검색어 입력에 맞춰 장소를 찾는다. 입력이 바뀌면 이전 요청은 취소한다. */
export function usePlaceSearch() {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState<PlaceSearchState>({ status: 'idle' });
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const keyword = query.trim();
    if (!keyword) return;
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      placeService
        .search(keyword, controller.signal)
        .then((results) => {
          if (active) setSearch({ status: 'done', results });
        })
        .catch(() => {
          if (active) setSearch({ status: 'error' });
        });
    }, SEARCH_DELAY_MS);
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query, retryKey]);

  const changeQuery = useCallback((text: string) => {
    setQuery(text);
    setSearch(text.trim() ? { status: 'loading' } : { status: 'idle' });
  }, []);

  const retry = useCallback(() => {
    setSearch({ status: 'loading' });
    setRetryKey((key) => key + 1);
  }, []);

  /** 고른 장소 이름을 검색창에 채운다. 결과 목록 상태는 그대로 둔다. */
  const fillQuery = setQuery;

  return { query, search, changeQuery, fillQuery, retry };
}
