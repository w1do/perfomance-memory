import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FilterBar, RulesSearch, type PolarityFilter } from '../components/FilterBar';
import { FolderTree } from '../components/FolderTree';
import { Modal } from '../components/Modal';
import { PreferenceCard } from '../components/PreferenceCard';
import { EmptyState } from '../components/folders/EmptyState';
import { FolderCard } from '../components/folders/FolderCard';
import { FolderDrawer } from '../components/folders/FolderDrawer';
import { FolderHeaderCard } from '../components/folders/FolderHeaderCard';
import { plural, RULES } from '../components/home/plural';
import { Icon } from '../components/Icon';
import { SchemaActions } from '../components/schema/SchemaActions';
import { useToast } from '../components/Toasts';
import { useAsync } from '../hooks/useAsync';
import { useDebounced } from '../hooks/useDebounced';
import { useFolderActions } from '../hooks/useFolderActions';
import { useFolderPreviews } from '../hooks/useFolderPreviews';
import { api } from '../lib/api';
import {
  FOLDER_FORMS,
  PROJECT_FORMS,
  applyPolarity,
  canMoveFolder,
  findFolder,
  findFolderById,
  folderKey,
  folderTotals,
  hasActiveFilters,
  sortFolders,
} from '../lib/folders';
import type { Filters, FolderNode } from '../lib/types';
import '../styles/folders.css';

function FolderSkeletons() {
  return (
    <div className="folder-grid" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <div className="folder-card folder-card--skeleton" key={index}>
          <span className="skeleton folder-card__skeleton-tile" />
          <span className="skeleton folder-card__skeleton-line" />
          <span className="skeleton folder-card__skeleton-line folder-card__skeleton-line--short" />
          <span className="skeleton folder-card__skeleton-line" />
        </div>
      ))}
    </div>
  );
}

function RuleSkeletons() {
  return (
    <div className="rules-grid" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <div className="rule-skeleton" key={index}>
          <span className="skeleton rule-skeleton__badge" />
          <span className="skeleton rule-skeleton__line" />
          <span className="skeleton rule-skeleton__line rule-skeleton__line--short" />
          <span className="skeleton rule-skeleton__line" />
        </div>
      ))}
    </div>
  );
}

function syncViewParam(view: 'folders' | 'rules') {
  if (!window.location.pathname.startsWith('/folders')) return;
  const url = new URL(window.location.href);
  if (view === 'rules') url.searchParams.set('view', 'rules');
  else {
    url.searchParams.delete('view');
    url.searchParams.delete('q');
  }
  const next = `${url.pathname}${url.search}`;
  if (next !== `${window.location.pathname}${window.location.search}`) {
    window.history.replaceState(null, '', next);
  }
}

export function FoldersPage({
  path,
  query: initialQuery,
  view,
  onSelect,
}: {
  path: string | null;
  query?: string;
  view?: 'rules';
  onSelect: (path: string | null) => void;
}) {
  const [filters, setFilters] = useState<Filters>({});
  const [polarity, setPolarity] = useState<PolarityFilter>('all');
  const [query, setQuery] = useState(initialQuery ?? '');
  const [tab, setTab] = useState<'folders' | 'rules'>(
    view === 'rules' || initialQuery ? 'rules' : 'folders',
  );
  const [drawer, setDrawer] = useState(false);
  const [mainFile, setMainFile] = useState<string | null>(null);
  const previousPath = useRef<string | null>(path);
  const previousView = useRef(view);
  const toast = useToast();

  useEffect(() => {
    setQuery(initialQuery ?? '');
  }, [initialQuery]);

  useEffect(() => {
    if (path === null && previousPath.current !== null) setTab('folders');
    previousPath.current = path;
  }, [path]);

  useEffect(() => {
    if (path === null) {
      if (view === 'rules') setTab('rules');
      else if (previousView.current === 'rules' && view === undefined) setTab('folders');
    }
    previousView.current = view;
  }, [path, view]);

  const q = useDebounced(query.trim(), 300);
  const searching = query.trim() !== '';
  const filtersActive = hasActiveFilters(filters);

  useEffect(() => {
    if (path === null && (searching || filtersActive)) setTab('rules');
  }, [path, searching, filtersActive]);

  const tree = useAsync(api.folders, []);
  const treeNodes = tree.data?.tree ?? [];
  const scope: Filters = { ...filters, folder: path ?? undefined };
  const rulesActive = path !== null || tab === 'rules' || searching || filtersActive;
  const facets = useAsync(
    () => (rulesActive ? api.facets(scope) : Promise.resolve(null)),
    [rulesActive, JSON.stringify(scope)],
  );
  const prefs = useAsync(
    () =>
      rulesActive ? api.list({ ...scope, q: q || undefined, limit: 200 }) : Promise.resolve(null),
    [rulesActive, JSON.stringify(scope), q],
  );

  const items = prefs.data?.items.map((item) => item.preference) ?? [];
  const likeCount = items.filter((item) => item.polarity === 'like').length;
  const dislikeCount = items.length - likeCount;
  const visible = applyPolarity(items, polarity);
  const filtered = searching || filtersActive || polarity !== 'all';

  const rootNodes = useMemo(() => sortFolders(tree.data?.tree ?? []), [tree.data]);
  const totals = useMemo(() => folderTotals(tree.data?.tree ?? []), [tree.data]);
  const previewNodes = path === null && tab === 'folders' ? rootNodes : [];
  const previews = useFolderPreviews(previewNodes);
  const node = findFolder(treeNodes, path);
  const { act, create, rename, remove } = useFolderActions();

  const reset = () => {
    setFilters({});
    setQuery('');
    setPolarity('all');
  };

  const closeDrawer = useCallback(() => setDrawer(false), []);

  const selectFromTree = (next: string | null) => {
    onSelect(next);
    setDrawer(false);
  };

  const openMainFile = async () => {
    try {
      setMainFile(await api.exportMd(path ?? undefined));
      setDrawer(false);
    } catch (error) {
      toast((error as Error).message, 'error');
    }
  };

  const dropFolder = (folderId: string, target: FolderNode) => {
    const source = findFolderById(treeNodes, folderId);
    if (source && !canMoveFolder(source, target)) return;
    void act(
      () => api.updateFolder(folderId, { parent_id: target.id }),
      `Папка перенесена в «${target.name}»`,
    );
  };

  const dropPreference = (preferenceId: string, target: FolderNode) => {
    void act(
      () => api.update(preferenceId, { folder_path: target.path }),
      `Правило перенесено в «${target.path.join(' › ')}»`,
    );
  };

  const showFoldersTab = () => {
    setTab('folders');
    setFilters({});
    setQuery('');
    setPolarity('all');
    syncViewParam('folders');
  };

  const showRulesTab = () => {
    setTab('rules');
    syncViewParam('rules');
  };

  const summary = tree.data
    ? [
        `${totals.folders} ${plural(totals.folders, FOLDER_FORMS)}`,
        `${totals.rules} ${plural(totals.rules, RULES)}`,
        ...(totals.projects > 0
          ? [`${totals.projects} ${plural(totals.projects, PROJECT_FORMS)}`]
          : []),
      ].join(' · ')
    : tree.error
      ? 'Не удалось загрузить папки'
      : 'Считаю папки и правила…';

  const rulesContent = (kind: 'root' | 'folder', showSearch: boolean) => (
    <>
      <FilterBar
        facets={facets.data}
        filters={filters}
        onChange={setFilters}
        polarity={polarity}
        onPolarity={setPolarity}
        counts={{ like: likeCount, dislike: dislikeCount }}
        query={query}
        onQuery={setQuery}
        count={visible.length}
        total={items.length}
        showSearch={showSearch}
        onReset={reset}
      />
      {prefs.error && (
        <p className="folders-error" role="status">
          {prefs.error}
        </p>
      )}
      {prefs.data === null ? (
        prefs.error ? null : (
          <RuleSkeletons />
        )
      ) : visible.length === 0 ? (
        <EmptyState
          kind={filtered ? 'filtered' : kind === 'root' ? 'nothing' : 'folder'}
          onReset={reset}
        />
      ) : (
        <div className="rules-grid" key={`${polarity}|${JSON.stringify(filters)}`}>
          {visible.map((preference, index) => (
            <PreferenceCard key={preference.id} p={preference} index={index} />
          ))}
        </div>
      )}
    </>
  );

  const foldersContent =
    tree.data === null ? (
      tree.error ? (
        <p className="folders-error" role="status">
          {tree.error}
        </p>
      ) : (
        <FolderSkeletons />
      )
    ) : rootNodes.length === 0 ? (
      <EmptyState kind="root" onReset={reset} />
    ) : (
      <div className="folder-grid">
        {rootNodes.map((folder, index) => {
          const preview = previews.data?.[folderKey(folder)];
          return (
            <FolderCard
              key={folder.id}
              node={folder}
              index={index}
              preview={preview?.items ?? []}
              previewLoading={previews.loading && preview === undefined}
              previewError={preview?.error ?? previews.error !== null}
              onOpen={onSelect}
              onCreate={create}
              onRename={rename}
              onRemove={remove}
              onDropFolder={dropFolder}
              onDropPreference={dropPreference}
            />
          );
        })}
      </div>
    );

  return (
    <div className="folders-page">
      {path === null ? (
        <>
          <header className="folders-hero">
            <div className="folders-hero__intro">
              <p className="folders-hero__sub">{summary}</p>
            </div>
            <div className="seg folders-tabs" role="group" aria-label="Вид">
              <button
                type="button"
                className="seg__item"
                aria-pressed={tab === 'folders'}
                onClick={showFoldersTab}
              >
                Папки
                <span className="seg__count">{totals.folders}</span>
              </button>
              <button
                type="button"
                className="seg__item"
                aria-pressed={tab === 'rules'}
                onClick={showRulesTab}
              >
                Все правила
                <span className="seg__count">{totals.rules}</span>
              </button>
            </div>
          </header>

          <div className="folders-controls">
            <RulesSearch query={query} onQuery={setQuery} className="folders-search" />
            <div className="folders-controls__actions">
              <button type="button" className="btn btn-ghost" onClick={() => setDrawer(true)}>
                <Icon name="folder-open" />
                Дерево папок
              </button>
              <SchemaActions tree={treeNodes} />
              <button type="button" className="btn btn-primary" onClick={() => create(null)}>
                <Icon name="plus" />
                Новая папка
              </button>
            </div>
          </div>

          <div className="folders-panel" key={tab}>
            {tab === 'folders' ? foldersContent : rulesContent('root', false)}
          </div>
        </>
      ) : (
        <>
          <FolderHeaderCard
            path={path}
            node={node}
            tree={treeNodes}
            counts={{ like: likeCount, dislike: dislikeCount }}
            onSelect={onSelect}
            onOpenTree={() => setDrawer(true)}
            onCreate={() => node && create(node)}
            onRename={() => node && rename(node)}
            onRemove={() => node && remove(node)}
          />
          <div className="folders-panel">{rulesContent('folder', true)}</div>
        </>
      )}

      <FolderDrawer open={drawer} onClose={closeDrawer}>
        <FolderTree
          tree={treeNodes}
          selected={path}
          onSelect={selectFromTree}
          onOpenMainFile={() => void openMainFile()}
        />
      </FolderDrawer>

      {mainFile !== null && (
        <Modal
          size="lg"
          tone="accent"
          title="PREFERENCES.md"
          eyebrow={path ? `Ветка ${path}` : 'Главный файл'}
          onClose={() => setMainFile(null)}
        >
          <pre className="mono m-0 text-[13px] whitespace-pre-wrap text-text-2">{mainFile}</pre>
        </Modal>
      )}
    </div>
  );
}
