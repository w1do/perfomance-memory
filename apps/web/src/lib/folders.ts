import type { Filters, FolderNode, Polarity, Preference } from './types';

const PROJECTS_ROOT = 'Проекты';

const normName = (value: string) =>
  value.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');

export type FacetKey = 'domain' | 'applies_to' | 'tags' | 'metric';

const FACET_KEYS: FacetKey[] = ['domain', 'applies_to', 'tags', 'metric'];

export const FOLDER_FORMS = ['папка', 'папки', 'папок'] as const;
export const PROJECT_FORMS = ['проект', 'проекта', 'проектов'] as const;

export function folderKey(node: FolderNode): string {
  return node.path.join('/');
}

export function isProjectsRoot(node: FolderNode): boolean {
  return node.depth === 1 && normName(node.name) === normName(PROJECTS_ROOT);
}

export function isProjectFolder(node: FolderNode): boolean {
  if (isProjectsRoot(node)) return false;
  const root = node.path[0];
  return (
    node.domain === 'project' || (root !== undefined && normName(root) === normName(PROJECTS_ROOT))
  );
}

export function projectBadge(node: FolderNode): string | null {
  if (isProjectsRoot(node)) return 'Проекты';
  if (isProjectFolder(node)) return 'Проект';
  if (node.children.some(isProjectFolder)) return 'Проекты';
  return null;
}

export function sortFolders(nodes: FolderNode[]): FolderNode[] {
  return [...nodes].sort((a, b) => {
    const aEmpty = a.total_count === 0 ? 1 : 0;
    const bEmpty = b.total_count === 0 ? 1 : 0;
    if (aEmpty !== bEmpty) return aEmpty - bEmpty;
    if (b.total_count !== a.total_count) return b.total_count - a.total_count;
    return a.name.localeCompare(b.name, 'ru');
  });
}

export function folderTotals(tree: FolderNode[]): {
  folders: number;
  rules: number;
  projects: number;
} {
  let folders = 0;
  let rules = 0;
  let projects = 0;
  const visit = (nodes: FolderNode[], root: boolean, insideProjects: boolean) => {
    for (const node of nodes) {
      folders += 1;
      if (insideProjects) projects += 1;
      if (root) rules += node.total_count;
      visit(node.children, false, isProjectsRoot(node));
    }
  };
  visit(tree, true, false);
  return { folders, rules, projects };
}

export function findFolder(tree: FolderNode[], path: string | null): FolderNode | null {
  if (!path) return null;
  const parts = path.split('/').filter(Boolean);
  let nodes = tree;
  let found: FolderNode | null = null;
  for (const part of parts) {
    found = nodes.find((node) => node.name === part) ?? null;
    if (!found) return null;
    nodes = found.children;
  }
  return found;
}

export function findFolderById(tree: FolderNode[], id: string): FolderNode | null {
  for (const node of tree) {
    if (node.id === id) return node;
    const nested = findFolderById(node.children, id);
    if (nested) return nested;
  }
  return null;
}

export function canMoveFolder(source: FolderNode, target: FolderNode): boolean {
  if (source.id === target.id) return false;
  if (target.path.length < source.path.length) return true;
  return !source.path.every((segment, index) => target.path[index] === segment);
}

export function pathCrumbs(path: string): { label: string; path: string }[] {
  const parts = path.split('/').filter(Boolean);
  return parts.map((label, index) => ({ label, path: parts.slice(0, index + 1).join('/') }));
}

export function applyPolarity(items: Preference[], polarity: Polarity | 'all'): Preference[] {
  return polarity === 'all' ? items : items.filter((item) => item.polarity === polarity);
}

export function facetChips(filters: Filters): { key: FacetKey; value: string }[] {
  const chips: { key: FacetKey; value: string }[] = [];
  for (const key of FACET_KEYS) {
    const value = filters[key];
    if (value) chips.push({ key, value });
  }
  return chips;
}

export function hasActiveFilters(filters: Filters): boolean {
  return filters.level !== undefined || facetChips(filters).length > 0;
}

export function clearFacetFilters(filters: Filters): Filters {
  return {
    ...filters,
    domain: undefined,
    applies_to: undefined,
    tags: undefined,
    metric: undefined,
  };
}
