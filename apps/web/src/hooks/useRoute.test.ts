import { describe, expect, it } from 'vitest';
import { parseRoute, routeUrl, type Route } from './useRoute';

describe('route', () => {
  it('parses home and empty folders routes', () => {
    expect(parseRoute('http://localhost/')).toEqual({ page: 'home' });
    expect(parseRoute('http://localhost/folders')).toEqual({ page: 'folders', path: null });
    expect(parseRoute('http://localhost/folders?path=')).toEqual({ page: 'folders', path: null });
  });

  it('parses path, query and rules view', () => {
    const href =
      'http://localhost/folders?path=' +
      encodeURIComponent('Проекты/Дача') +
      '&q=' +
      encodeURIComponent('код') +
      '&view=rules';
    expect(parseRoute(href)).toEqual({
      page: 'folders',
      path: 'Проекты/Дача',
      q: 'код',
      view: 'rules',
    });
  });

  it('ignores unknown view values and keeps query without view', () => {
    expect(parseRoute('http://localhost/folders?view=unknown')).toEqual({
      page: 'folders',
      path: null,
    });
    expect(parseRoute('http://localhost/folders?q=кофе')).toEqual({
      page: 'folders',
      path: null,
      q: 'кофе',
    });
  });

  it('builds folder urls', () => {
    expect(routeUrl({ page: 'home' })).toBe('/');
    expect(routeUrl({ page: 'folders', path: null })).toBe('/folders');
    const url = new URL(
      routeUrl({
        page: 'folders',
        path: 'Проекты/Дача',
        q: 'код',
        view: 'rules',
      }),
      'http://localhost',
    );
    expect(url.pathname).toBe('/folders');
    expect(url.searchParams.get('path')).toBe('Проекты/Дача');
    expect(url.searchParams.get('q')).toBe('код');
    expect(url.searchParams.get('view')).toBe('rules');
  });

  it('round-trips folders routes', () => {
    const routes: Route[] = [
      { page: 'folders', path: null },
      { page: 'folders', path: 'Проекты/Дача' },
      { page: 'folders', path: 'Проекты/Дача', q: 'код', view: 'rules' },
      { page: 'folders', path: null, view: 'rules' },
    ];
    for (const route of routes) {
      expect(parseRoute('http://localhost' + routeUrl(route))).toEqual(route);
    }
  });
});
