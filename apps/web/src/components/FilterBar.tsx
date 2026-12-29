import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { clearFacetFilters, facetChips, type FacetKey } from '../lib/folders';
import type { Facets, Filters, Polarity } from '../lib/types';
import { plural, RULES } from './home/plural';
import { Icon } from './Icon';

export type PolarityFilter = 'all' | Polarity;

const GROUPS: { key: FacetKey; facet: string; label: string }[] = [
  { key: 'domain', facet: 'domain', label: 'Домен' },
  { key: 'applies_to', facet: 'applies_to', label: 'Кому' },
  { key: 'metric', facet: 'constraint_metrics', label: 'Ограничения' },
  { key: 'tags', facet: 'tags', label: 'Теги' },
];

const groupLabel = (key: FacetKey) => GROUPS.find((group) => group.key === key)?.label ?? '';

const displayValue = (key: FacetKey, value: string) => (key === 'tags' ? `#${value}` : value);

export function RulesSearch({
  query,
  onQuery,
  className = '',
}: {
  query: string;
  onQuery: (q: string) => void;
  className?: string;
}) {
  return (
    <div className={`filterbar__search ${className}`.trim()}>
      <Icon name="search" className="filterbar__search-icon" />
      <input
        className="input filterbar__input"
        type="search"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        placeholder="Поиск по правилам…"
        aria-label="Поиск по правилам"
      />
      {query !== '' && (
        <button
          type="button"
          className="btn-icon filterbar__clear"
          aria-label="Очистить поиск"
          onClick={() => onQuery('')}
        >
          <Icon name="close" />
        </button>
      )}
    </div>
  );
}

export function FilterBar({
  facets,
  filters,
  onChange,
  polarity,
  onPolarity,
  counts,
  query,
  onQuery,
  count,
  total,
  showSearch = true,
  onReset,
}: {
  facets: Facets | null;
  filters: Filters;
  onChange: (f: Filters) => void;
  polarity: PolarityFilter;
  onPolarity: (p: PolarityFilter) => void;
  counts: { like: number; dislike: number };
  query: string;
  onQuery: (q: string) => void;
  count: number;
  total: number;
  showSearch?: boolean;
  onReset: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{
    left: number;
    top: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const active = facetChips(filters);
  const hard = filters.level === 'hard';
  const all = counts.like + counts.dislike;

  useEffect(() => {
    if (!open) return;
    panel.current?.focus({ preventScroll: true });
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    const place = () => {
      const button = toggle.current;
      const el = panel.current;
      if (!button || !el) return;
      const rect = button.getBoundingClientRect();
      const hostEl = el.closest('.app-window');
      const host = hostEl
        ? hostEl.getBoundingClientRect()
        : {
            left: 0,
            top: 0,
            right: window.innerWidth,
            bottom: window.innerHeight,
            width: window.innerWidth,
          };
      const margin = 12;
      const width = Math.min(420, host.width - margin * 2);
      el.style.width = `${width}px`;
      el.style.maxBlockSize = '';
      const natural = el.scrollHeight;
      const spaceBelow = host.bottom - margin - (rect.bottom + 8);
      const spaceAbove = rect.top - 8 - (host.top + margin);
      const placeBelow = spaceBelow >= Math.min(natural, 520) || spaceBelow >= spaceAbove;
      const maxHeight = Math.min(520, Math.max(160, placeBelow ? spaceBelow : spaceAbove));
      el.style.maxBlockSize = `${maxHeight}px`;
      const height = el.offsetHeight;
      const left = Math.min(
        Math.max(host.left + margin, rect.right - width),
        host.right - margin - width,
      );
      const top = placeBelow
        ? Math.min(rect.bottom + 8, host.bottom - margin - height)
        : Math.max(host.top + margin, rect.top - 8 - height);
      setPos({ left, top, width, maxHeight });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, facets]);

  const pick = (key: FacetKey, value: string) =>
    onChange({ ...filters, [key]: filters[key] === value ? undefined : value });

  return (
    <section className="filterbar" aria-label="Фильтры правил">
      {showSearch && <RulesSearch query={query} onQuery={onQuery} />}

      <div className="filterbar__row">
        <div className="seg" role="group" aria-label="Полярность">
          <button
            type="button"
            className="seg__item"
            aria-pressed={polarity === 'all'}
            onClick={() => onPolarity('all')}
          >
            Все
            <span className="seg__count">{all}</span>
          </button>
          <button
            type="button"
            className="seg__item"
            aria-pressed={polarity === 'like'}
            onClick={() => onPolarity('like')}
          >
            Люблю
            <span className="seg__count">{counts.like}</span>
          </button>
          <button
            type="button"
            className="seg__item"
            aria-pressed={polarity === 'dislike'}
            onClick={() => onPolarity('dislike')}
          >
            Не люблю
            <span className="seg__count">{counts.dislike}</span>
          </button>
        </div>

        <button
          type="button"
          className="chip filterbar__hard"
          aria-pressed={hard}
          title="Правила уровня «жёстко»: нарушение — дефект"
          onClick={() => onChange({ ...filters, level: hard ? undefined : 'hard' })}
        >
          Только жёсткие
        </button>

        <div className="filters" ref={box}>
          <button
            ref={toggle}
            type="button"
            className="btn btn-ghost filters__toggle"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={open ? panelId : undefined}
            onClick={() => setOpen((value) => !value)}
          >
            <Icon name="filter" />
            Фильтры
            {active.length > 0 && <span className="filters__badge">{active.length}</span>}
          </button>
          {open && (
            <div
              ref={panel}
              id={panelId}
              className="filters__panel"
              role="dialog"
              aria-label="Фильтры по фасетам"
              tabIndex={-1}
              style={{
                left: pos?.left ?? 0,
                top: pos?.top ?? 0,
                width: pos?.width,
                maxHeight: pos?.maxHeight,
                visibility: pos ? 'visible' : 'hidden',
              }}
            >
              <div className="filters__head">
                <span className="filters__title">Фильтры</span>
                <button
                  type="button"
                  className="btn-icon"
                  aria-label="Закрыть фильтры"
                  onClick={() => setOpen(false)}
                >
                  <Icon name="close" />
                </button>
              </div>
              {GROUPS.map((group) => {
                const options = facets?.[group.facet] ?? [];
                const limit = group.key === 'tags' ? 12 : 10;
                return (
                  <section className="filters__group" key={group.key} aria-label={group.label}>
                    <span className="filters__label">{group.label}</span>
                    <div className="filters__options">
                      {options.length === 0 ? (
                        <span className="filters__empty">
                          {facets === null ? 'Загружаю…' : 'Пока нет значений'}
                        </span>
                      ) : (
                        options.slice(0, limit).map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            className="chip"
                            aria-pressed={filters[group.key] === option.value}
                            onClick={() => pick(group.key, option.value)}
                          >
                            <span
                              className={
                                group.key === 'metric' || group.key === 'applies_to' ? 'mono' : ''
                              }
                            >
                              {displayValue(group.key, option.value)}
                            </span>
                            <span className="chip__count">{option.count}</span>
                          </button>
                        ))
                      )}
                    </div>
                  </section>
                );
              })}
              <div className="filters__foot">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={active.length === 0}
                  onClick={() => onChange(clearFacetFilters(filters))}
                >
                  Сбросить
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setOpen(false)}
                >
                  Готово
                </button>
              </div>
            </div>
          )}
        </div>

        <span className="filterbar__count" role="status">
          {count} {plural(count, RULES)}
          {count !== total ? ` из ${total}` : ''}
        </span>
      </div>

      {active.length > 0 && (
        <div className="filterbar__active" aria-label="Активные фильтры">
          {active.map(({ key, value }) => (
            <button
              key={`${key}:${value}`}
              type="button"
              className="chip chip--active"
              aria-label={`Снять фильтр ${groupLabel(key)}: ${displayValue(key, value)}`}
              onClick={() => onChange({ ...filters, [key]: undefined })}
            >
              <span className="chip__label">{groupLabel(key)}</span>
              <span>{displayValue(key, value)}</span>
              <Icon name="close" />
            </button>
          ))}
          <button type="button" className="filterbar__reset" onClick={onReset}>
            Сбросить всё
          </button>
        </div>
      )}
    </section>
  );
}
