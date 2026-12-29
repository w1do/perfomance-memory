import { useEffect, useState } from 'react';
import { CHANGE_EVENT, api } from '../lib/api';
import type { Preference } from '../lib/types';

const PAGE = 500;
const MAX_PAGES = 10;
export const TIMELINE_LIMIT = PAGE * MAX_PAGES;

type Snapshot = { items: Preference[]; truncated: boolean };

let cache: Snapshot | null = null;
let pending: Promise<Snapshot> | null = null;

async function loadAll(): Promise<Snapshot> {
  const items: Preference[] = [];
  let cursor: string | undefined;
  let truncated = false;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const res = await api.list({ limit: PAGE, cursor });
    items.push(...res.items.map((item) => item.preference));
    if (!res.next) break;
    cursor = res.next;
    if (page === MAX_PAGES - 1) truncated = true;
  }
  return { items, truncated };
}

export function useRuleTimeline(): {
  items: Preference[] | null;
  loading: boolean;
  error: string | null;
  truncated: boolean;
} {
  const [state, setState] = useState<{
    items: Preference[] | null;
    loading: boolean;
    error: string | null;
    truncated: boolean;
  }>({
    items: cache?.items ?? null,
    loading: cache === null,
    error: null,
    truncated: cache?.truncated ?? false,
  });

  useEffect(() => {
    let alive = true;
    const load = () => {
      if (!pending) {
        cache = null;
        pending = loadAll().finally(() => {
          pending = null;
        });
      }
      setState((prev) => ({ ...prev, loading: true, error: null }));
      pending
        .then((snapshot) => {
          cache = snapshot;
          if (alive)
            setState({
              items: snapshot.items,
              loading: false,
              error: null,
              truncated: snapshot.truncated,
            });
        })
        .catch((err: Error) => {
          if (alive)
            setState({
              items: cache?.items ?? null,
              loading: false,
              error: err.message,
              truncated: cache?.truncated ?? false,
            });
        });
    };
    if (cache)
      setState({
        items: cache.items,
        loading: false,
        error: null,
        truncated: cache.truncated,
      });
    else load();
    window.addEventListener(CHANGE_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(CHANGE_EVENT, load);
    };
  }, []);

  return state;
}
