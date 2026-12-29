import { describe, expect, it } from 'vitest';
import {
  applyPolarity,
  canMoveFolder,
  clearFacetFilters,
  facetChips,
  findFolder,
  findFolderById,
  folderKey,
  folderTotals,
  hasActiveFilters,
  isProjectFolder,
  isProjectsRoot,
  pathCrumbs,
  projectBadge,
  sortFolders,
} from './folders';
import type { Filters, FolderNode, Preference } from './types';

const folder = (name: string, extra: Partial<FolderNode> = {}): FolderNode => ({
  id: `id-${name}`,
  name,
  parent_id: null,
  path: [name],
  depth: 1,
  domain: null,
  description: null,
  preference_count: 0,
  total_count: 0,
  children: [],
  ...extra,
});

const withPath = (name: string, path: string[], extra: Partial<FolderNode> = {}) =>
  folder(name, { id: `id-${path.join('-')}`, path, depth: path.length, ...extra });

describe('folders', () => {
  it('builds keys and breadcrumbs', () => {
    expect(folderKey(withPath('Дача', ['Проекты', 'Дача']))).toBe('Проекты/Дача');
    expect(pathCrumbs('Проекты/Дача/Люблю')).toEqual([
      { label: 'Проекты', path: 'Проекты' },
      { label: 'Дача', path: 'Проекты/Дача' },
      { label: 'Люблю', path: 'Проекты/Дача/Люблю' },
    ]);
    expect(pathCrumbs('')).toEqual([]);
  });

  it('sorts folders with rules first, then by count and name', () => {
    const nodes = [
      folder('Дом', { total_count: 0 }),
      folder('Рыбалка', { total_count: 3 }),
      folder('Кухня', { total_count: 6 }),
      folder('Здоровье', { total_count: 6 }),
      folder('Пусто', { total_count: 0 }),
    ];
    const sorted = sortFolders(nodes);
    expect(sorted.map((node) => node.name)).toEqual([
      'Здоровье',
      'Кухня',
      'Рыбалка',
      'Дом',
      'Пусто',
    ]);
    expect(nodes.map((node) => node.name)).toEqual([
      'Дом',
      'Рыбалка',
      'Кухня',
      'Здоровье',
      'Пусто',
    ]);
  });

  it('counts folders, rules and projects', () => {
    const projectChild = withPath('Дача', ['Проекты', 'Дача'], {
      domain: 'project',
      total_count: 2,
    });
    const projects = folder('Проекты', {
      domain: null,
      total_count: 2,
      children: [projectChild],
    });
    const kitchen = folder('Кухня', { total_count: 3 });
    expect(folderTotals([kitchen, projects])).toEqual({ folders: 3, rules: 5, projects: 1 });
    expect(folderTotals([])).toEqual({ folders: 0, rules: 0, projects: 0 });
  });

  it('recognises project folders and badges', () => {
    const projects = folder('Проекты');
    const dacha = withPath('Дача', ['Проекты', 'Дача'], { domain: 'project' });
    const other = folder('Кухня');
    const container = folder('Работа', { children: [dacha] });
    expect(isProjectsRoot(projects)).toBe(true);
    expect(isProjectsRoot(withPath('Проекты', ['Работа', 'Проекты']))).toBe(false);
    expect(isProjectFolder(dacha)).toBe(true);
    expect(isProjectFolder(projects)).toBe(false);
    expect(isProjectFolder(other)).toBe(false);
    expect(projectBadge(projects)).toBe('Проекты');
    expect(projectBadge(dacha)).toBe('Проект');
    expect(projectBadge(container)).toBe('Проекты');
    expect(projectBadge(other)).toBeNull();
  });

  it('finds folders by path and id', () => {
    const dacha = withPath('Дача', ['Проекты', 'Дача'], {
      id: 'id-dacha',
      children: [withPath('Люблю', ['Проекты', 'Дача', 'Люблю'], { id: 'id-love' })],
    });
    const projects = folder('Проекты', { id: 'id-projects', children: [dacha] });
    const kitchen = folder('Кухня', { id: 'id-kitchen' });
    const tree = [projects, kitchen];
    expect(findFolder(tree, 'Проекты/Дача')?.id).toBe('id-dacha');
    expect(findFolder(tree, 'Проекты/Дача/Люблю')?.id).toBe('id-love');
    expect(findFolder(tree, null)).toBeNull();
    expect(findFolder(tree, 'Нет/Такой')).toBeNull();
    expect(findFolderById(tree, 'id-love')?.name).toBe('Люблю');
    expect(findFolderById(tree, 'missing')).toBeNull();
  });

  it('forbids moving a folder into itself or a descendant', () => {
    const projects = withPath('Проекты', ['Проекты']);
    const dacha = withPath('Дача', ['Проекты', 'Дача']);
    const kitchen = folder('Кухня');
    expect(canMoveFolder(projects, projects)).toBe(false);
    expect(canMoveFolder(projects, dacha)).toBe(false);
    expect(canMoveFolder(dacha, projects)).toBe(true);
    expect(canMoveFolder(dacha, kitchen)).toBe(true);
  });

  it('filters rules by polarity', () => {
    const items = [
      { polarity: 'like' },
      { polarity: 'dislike' },
      { polarity: 'like' },
    ] as Preference[];
    expect(applyPolarity(items, 'all')).toHaveLength(3);
    expect(applyPolarity(items, 'like')).toHaveLength(2);
    expect(applyPolarity(items, 'dislike')).toHaveLength(1);
  });

  it('collects facet chips and active filters', () => {
    const filters: Filters = { domain: 'programming', tags: 'стиль', level: 'hard' };
    expect(facetChips(filters)).toEqual([
      { key: 'domain', value: 'programming' },
      { key: 'tags', value: 'стиль' },
    ]);
    expect(hasActiveFilters(filters)).toBe(true);
    expect(hasActiveFilters({})).toBe(false);
    expect(hasActiveFilters({ level: 'hard' })).toBe(true);
    expect(clearFacetFilters(filters)).toEqual({ level: 'hard' });
  });
});
