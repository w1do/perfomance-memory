import { useMemo, useState, type KeyboardEvent } from 'react';
import { useAsync } from '../../hooks/useAsync';
import { TIMELINE_LIMIT, useRuleTimeline } from '../../hooks/useRuleTimeline';
import { api } from '../../lib/api';
import { deltaLabel, deltaOf, niceMax, periodBins, yTicks, type BinMode } from '../../lib/activity';
import type { CSSProperties } from 'react';
import { Icon } from '../Icon';
import { HygieneModal } from '../hygiene/HygieneModal';
import { PlacementModal } from '../hygiene/PlacementModal';
import { Card } from '../ui/Card';
import { plural, RULES } from './plural';

const MODES: { id: BinMode; label: string }[] = [
  { id: 'weeks', label: 'Недели' },
  { id: 'months', label: 'Месяцы' },
];

export function StatsCard({ className = '', index = 0 }: { className?: string; index?: number }) {
  const { data: stats, loading: statsLoading, error: statsError } = useAsync(api.stats, []);
  const timeline = useRuleTimeline();
  const [mode, setMode] = useState<BinMode>('months');
  const [selected, setSelected] = useState(11);
  const [hygiene, setHygiene] = useState(false);
  const [placing, setPlacing] = useState(false);

  const items = timeline.items;
  const bins = useMemo(() => periodBins(items ?? [], mode), [items, mode]);
  const max = Math.max(0, ...bins.map((b) => b.count));
  const top = niceMax(max);
  const ticks = yTicks(top);
  const total = stats?.total ?? 0;
  const current = bins[selected]?.count ?? 0;
  const previous = bins[selected - 1]?.count ?? 0;
  const barDelta = deltaOf(current, previous);
  const periodDelta = deltaOf(bins[11]?.count ?? 0, bins[10]?.count ?? 0);
  const ready = stats !== null && timeline.items !== null;
  const failed = statsError ?? timeline.error;

  const pickMode = (next: BinMode) => {
    setMode(next);
    setSelected(11);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = bins.length - 1;
    const next =
      e.key === 'ArrowRight'
        ? Math.min(last, selected + 1)
        : e.key === 'ArrowLeft'
          ? Math.max(0, selected - 1)
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : -1;
    if (next < 0) return;
    e.preventDefault();
    setSelected(next);
    e.currentTarget
      .querySelector<HTMLButtonElement>(`[data-index="${next}"]`)
      ?.focus({ preventScroll: true });
  };

  return (
    <Card className={`stat-chart ${className}`} index={index} aria-labelledby="chart-title">
      <div className="stat-chart__head">
        <div>
          <h2 id="chart-title" className="stat-chart__title">
            Правила
          </h2>
          <div className="stat-chart__metric">
            <span className="stat-chart__total">{ready ? total : '—'}</span>
            {ready && total > 0 && (
              <span className="delta" data-dir={periodDelta.dir}>
                {deltaLabel(periodDelta)}
              </span>
            )}
            {ready && (
              <span className="stat-chart__vs">
                {bins[11]?.count ?? 0} за период · было {bins[10]?.count ?? 0}
              </span>
            )}
            {ready && timeline.truncated && (
              <span
                className="stat-chart__vs"
                title="График и календарь построены по последним загруженным правилам"
              >
                последние {TIMELINE_LIMIT} правил
              </span>
            )}
          </div>
        </div>
        <div className="stat-chart__controls">
          <div className="seg" role="group" aria-label="Масштаб графика">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className="seg__item"
                aria-pressed={mode === m.id}
                onClick={() => pickMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="round-btn"
            aria-label="Найти дубли"
            title="Найти дубли"
            disabled={ready && total < 2}
            onClick={() => setHygiene(true)}
          >
            <Icon name="copy" />
          </button>
          <button
            type="button"
            className="round-btn"
            aria-label="Распределить по папкам"
            title="Распределить по папкам"
            disabled={ready && total < 1}
            onClick={() => setPlacing(true)}
          >
            <Icon name="project" />
          </button>
        </div>
      </div>

      <div className="stat-chart__body">
        {!ready && failed ? (
          <p className="stat-chart__empty" role="status">
            {failed}
          </p>
        ) : !ready || statsLoading ? (
          <div className="chart-skeleton" aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => (
              <span
                key={i}
                className="skeleton"
                style={{ blockSize: `${[34, 58, 42, 74, 50, 88, 64, 46, 80, 56, 70, 38][i]}%` }}
              />
            ))}
          </div>
        ) : total === 0 ? (
          <p className="stat-chart__empty">
            Динамика появится после первого правила — скажите или напишите его ниже
          </p>
        ) : (
          <div className="chart">
            <div className="chart__y" aria-hidden="true">
              {ticks.map((t, i) => (
                <span key={i}>{t}</span>
              ))}
            </div>
            <div
              className="chart__bars"
              role="group"
              aria-label="Правила по периодам"
              onKeyDown={onKeyDown}
            >
              {bins.map((b, i) => {
                const active = i === selected;
                const height = b.count === 0 ? '6px' : `${Math.max(14, (b.count / top) * 100)}%`;
                return (
                  <div className="chart__col" key={b.key}>
                    <div className="chart__slot">
                      <button
                        type="button"
                        className="chart__bar"
                        data-index={i}
                        data-selected={active || undefined}
                        aria-pressed={active}
                        aria-label={`${b.label}: ${b.count} ${plural(b.count, RULES)}`}
                        style={{ blockSize: height } as CSSProperties}
                        onClick={() => setSelected(i)}
                      >
                        <span className="chart__tick" aria-hidden="true" />
                        {active && (
                          <span className="chart__pill" data-dir={barDelta.dir}>
                            {deltaLabel(barDelta)}
                          </span>
                        )}
                        {active && b.count > 0 && <span className="chart__value">{b.count}</span>}
                      </button>
                    </div>
                    <span className="chart__x" title={b.label}>
                      {b.short ? (
                        <>
                          <span className="chart__x-full">{b.label}</span>
                          <span className="chart__x-short" aria-hidden="true">
                            {b.short}
                          </span>
                        </>
                      ) : (
                        b.label
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {hygiene && <HygieneModal onClose={() => setHygiene(false)} />}
      {placing && <PlacementModal onClose={() => setPlacing(false)} />}
    </Card>
  );
}
