import { describe, expect, it } from 'vitest';
import {
  calendarMonth,
  dayCounts,
  deltaLabel,
  deltaOf,
  monthKey,
  niceMax,
  periodBins,
  relativeDay,
  scoreOf,
  shortDate,
} from './activity';
import type { Preference } from './types';

const ruleAt = (iso: string) => ({ created_at: iso, updated_at: iso }) as Preference;

describe('activity', () => {
  const now = new Date(2026, 11, 29, 12, 0, 0);

  it('counts rules by month bins', () => {
    const items = [
      ruleAt(new Date(2026, 11, 5).toISOString()),
      ruleAt(new Date(2026, 11, 20).toISOString()),
      ruleAt(new Date(2026, 10, 2).toISOString()),
      ruleAt(new Date(2026, 0, 15).toISOString()),
    ];
    const bins = periodBins(items, 'months', now);
    expect(bins).toHaveLength(12);
    expect(bins.at(-1)?.count).toBe(2);
    expect(bins.at(-2)?.count).toBe(1);
    expect(bins[0]?.count).toBe(1);
    expect(bins[0]?.label).toBe('янв');
    expect(bins[0]?.key).toBe(monthKey(new Date(2026, 0, 1)));
  });

  it('adds one-letter month initials for the compact axis', () => {
    const months = periodBins([], 'months', now);
    expect(months.map((b) => b.label)).toEqual([
      'янв',
      'фев',
      'мар',
      'апр',
      'май',
      'июн',
      'июл',
      'авг',
      'сен',
      'окт',
      'ноя',
      'дек',
    ]);
    expect(months.map((b) => b.short)).toEqual([
      'Я',
      'Ф',
      'М',
      'А',
      'М',
      'И',
      'И',
      'А',
      'С',
      'О',
      'Н',
      'Д',
    ]);
    expect(periodBins([], 'weeks', now).every((b) => b.short === undefined)).toBe(true);
  });

  it('counts rules by week bins starting Monday', () => {
    const items = [
      ruleAt(new Date(2026, 11, 28, 9).toISOString()),
      ruleAt(new Date(2026, 11, 27, 23).toISOString()),
      ruleAt(new Date(2026, 11, 21, 10).toISOString()),
    ];
    const bins = periodBins(items, 'weeks', now);
    expect(bins.at(-1)?.count).toBe(1);
    expect(bins.at(-2)?.count).toBe(2);
    expect(bins.at(-1)?.key).toBe('2026-12-28');
  });

  it('formats deltas with percent and absolute fallback', () => {
    expect(deltaLabel(deltaOf(12, 10))).toBe('▲ +20%');
    expect(deltaLabel(deltaOf(5, 10))).toBe('▼ -50%');
    expect(deltaLabel(deltaOf(3, 0))).toBe('▲ +3');
    expect(deltaLabel(deltaOf(4, 4))).toBe('0');
  });

  it('computes nice max and y ticks', () => {
    expect(niceMax(0)).toBe(4);
    expect(niceMax(5)).toBe(8);
    expect(niceMax(9)).toBe(12);
  });

  it('computes like score', () => {
    expect(scoreOf(0, 0)).toBe(0);
    expect(scoreOf(3, 1)).toBe(75);
    expect(scoreOf(1, 2)).toBe(33);
  });

  it('groups activity by calendar day', () => {
    const map = dayCounts([
      ruleAt(new Date(2026, 11, 5, 9).toISOString()),
      ruleAt(new Date(2026, 11, 5, 18).toISOString()),
      ruleAt(new Date(2026, 11, 6, 9).toISOString()),
    ]);
    expect(map.get('2026-12-05')).toBe(2);
    expect(map.get('2026-12-06')).toBe(1);
  });

  it('builds a monday-first calendar month', () => {
    const dec = calendarMonth(2026, 11);
    expect(dec.days).toHaveLength(31);
    expect(dec.blanksBefore).toBe(1);
    expect(dec.blanksAfter).toBe(3);
    expect(dec.days[0]?.getDate()).toBe(1);
  });

  it('formats relative and short dates', () => {
    expect(relativeDay(new Date(2026, 11, 29, 8).toISOString(), now)).toBe('сегодня');
    expect(relativeDay(new Date(2026, 11, 28, 8).toISOString(), now)).toBe('вчера');
    expect(relativeDay(new Date(2026, 11, 24, 8).toISOString(), now)).toBe('5 дн. назад');
    expect(relativeDay(new Date(2026, 11, 1, 8).toISOString(), now)).toBe('4 нед. назад');
    expect(shortDate(new Date(2026, 7, 9).toISOString())).toBe('9 авг');
  });
});
