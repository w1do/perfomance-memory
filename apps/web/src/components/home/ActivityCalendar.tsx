import { useMemo, useState } from 'react';
import { TIMELINE_LIMIT, useRuleTimeline } from '../../hooks/useRuleTimeline';
import {
  WEEKDAYS,
  calendarMonth,
  dayCounts,
  dayKey,
  deltaLabel,
  deltaOf,
  monthName,
} from '../../lib/activity';
import { Icon } from '../Icon';
import { Card } from '../ui/Card';
import { plural, RULES } from './plural';

export function ActivityCalendar({
  className = '',
  index = 1,
}: {
  className?: string;
  index?: number;
}) {
  const { items, loading, error, truncated } = useRuleTimeline();
  const today = new Date();
  const [view, setView] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selected, setSelected] = useState(() => dayKey(today));

  const counts = useMemo(() => dayCounts(items ?? []), [items]);
  const month = calendarMonth(view.year, view.month);
  const selectedDate = useMemo(() => {
    const parts = selected.split('-').map(Number);
    return new Date(parts[0] ?? new Date().getFullYear(), (parts[1] ?? 1) - 1, parts[2] ?? 1);
  }, [selected]);
  const selectedCount = counts.get(selected) ?? 0;
  const previousKey = dayKey(
    new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate() - 1),
  );
  const delta = deltaOf(selectedCount, counts.get(previousKey) ?? 0);
  const currentIndex = today.getFullYear() * 12 + today.getMonth();
  const viewIndex = view.year * 12 + view.month;

  const goMonth = (step: number) => {
    const next = new Date(view.year, view.month + step, 1);
    setView({ year: next.getFullYear(), month: next.getMonth() });
    const sameMonth =
      next.getFullYear() === today.getFullYear() && next.getMonth() === today.getMonth();
    setSelected(dayKey(sameMonth ? today : next));
  };

  const selectedTitle = `${selectedDate.getDate()} ${monthName(selectedDate.getMonth(), true).toLowerCase()} ${selectedDate.getFullYear()}`;

  return (
    <Card className={`activity-cal ${className}`} index={index} aria-labelledby="activity-title">
      <div className="cal__head">
        <button
          type="button"
          className="cal__nav"
          aria-label="Предыдущий месяц"
          onClick={() => goMonth(-1)}
        >
          <Icon name="chevron-right" className="icon--plain icon--flip" />
        </button>
        <h2 id="activity-title" className="cal__title">
          {monthName(view.month, true)} {view.year}
        </h2>
        <button
          type="button"
          className="cal__nav"
          aria-label="Следующий месяц"
          disabled={viewIndex >= currentIndex}
          onClick={() => goMonth(1)}
        >
          <Icon name="chevron-right" className="icon--plain" />
        </button>
      </div>

      <div className="cal__body">
        <div className="cal__weekdays" aria-hidden="true">
          {WEEKDAYS.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>

        {loading ? (
          <div className="cal__skeleton" aria-hidden="true">
            {Array.from({ length: 35 }, (_, i) => (
              <span key={i} className="skeleton" />
            ))}
          </div>
        ) : error ? (
          <p className="cal__error" role="status">
            {error}
          </p>
        ) : (
          <div className="cal__grid" role="group" aria-label="Активность по дням">
            {Array.from({ length: month.blanksBefore }, (_, i) => (
              <span key={`b${i}`} className="cal__cell cal__cell--empty" aria-hidden="true" />
            ))}
            {month.days.map((d) => {
              const key = dayKey(d);
              const count = counts.get(key) ?? 0;
              const isSelected = key === selected;
              return (
                <button
                  key={key}
                  type="button"
                  className="cal__cell"
                  data-active={count > 0 || undefined}
                  data-selected={isSelected || undefined}
                  aria-pressed={isSelected}
                  aria-label={`${d.getDate()} ${monthName(view.month, true).toLowerCase()}: ${count} ${plural(count, RULES)}`}
                  onClick={() => setSelected(key)}
                >
                  {d.getDate()}
                </button>
              );
            })}
            {Array.from({ length: month.blanksAfter }, (_, i) => (
              <span key={`a${i}`} className="cal__cell cal__cell--empty" aria-hidden="true" />
            ))}
          </div>
        )}
      </div>

      <div
        className="cal__summary"
        title={
          error
            ? undefined
            : `${selectedTitle}${truncated ? ` · последние ${TIMELINE_LIMIT} правил` : ''}`
        }
      >
        <span className="cal__summary-icon" aria-hidden="true">
          <Icon name="clock" />
        </span>
        <span className="cal__summary-main">
          {selectedCount} {plural(selectedCount, RULES)}
        </span>
        <span className="delta" data-dir={delta.dir}>
          {deltaLabel(delta)}
        </span>
      </div>
    </Card>
  );
}
