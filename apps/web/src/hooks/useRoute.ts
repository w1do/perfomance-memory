import { useCallback, useEffect, useState } from 'react';

export type FolderView = 'rules';

export type Route =
  { page: 'home' } | { page: 'folders'; path: string | null; q?: string; view?: FolderView };

export function parseRoute(href: string): Route {
  const url = new URL(href, 'http://localhost');
  if (!url.pathname.startsWith('/folders')) return { page: 'home' };
  const path = url.searchParams.get('path') || null;
  const q = url.searchParams.get('q') || undefined;
  const view = url.searchParams.get('view') === 'rules' ? 'rules' : undefined;
  return {
    page: 'folders',
    path,
    ...(q ? { q } : {}),
    ...(view ? { view } : {}),
  };
}

export function routeUrl(route: Route): string {
  if (route.page === 'home') return '/';
  const params = new URLSearchParams();
  if (route.path) params.set('path', route.path);
  if (route.q) params.set('q', route.q);
  if (route.view) params.set('view', route.view);
  const search = params.toString();
  return search ? `/folders?${search}` : '/folders';
}

export function useRoute() {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.href));
  useEffect(() => {
    const onPop = () => setRoute(parseRoute(window.location.href));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const navigate = useCallback((next: Route) => {
    window.history.pushState(null, '', routeUrl(next));
    setRoute(next);
    window.scrollTo({ top: 0 });
  }, []);
  return { route, navigate };
}
