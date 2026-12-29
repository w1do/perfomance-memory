import { useState, type FormEvent } from 'react';
import { useStatus } from '../hooks/useStatus';
import { useHints } from '../hooks/useHints';
import { readAccountEmail, usePref } from '../lib/prefs';
import { Icon } from './Icon';

export function Header({
  title,
  onSearch,
  onOpenHelp,
  onLogout,
}: {
  title: string;
  onSearch: (query: string) => void;
  onOpenHelp: () => void;
  onLogout: (() => void) | null;
}) {
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const { data } = useStatus();
  const links = data?.links;
  const hints = useHints();
  const visited = usePref('pm.visited.folders') === '1';
  const copied = usePref('pm.mcp.copied') === '1';
  const notifDot = !hints.hidden && (!visited || !copied);
  const email = readAccountEmail();
  const name = email ? (email.split('@')[0] ?? email) : 'Личная память';
  const mail = email ?? 'профиль без входа';
  const initial = (name.trim().charAt(0) || 'П').toUpperCase();
  const hasMenu = Boolean(links?.studio || links?.telegram || links?.contact || onLogout);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (q) onSearch(q);
  };

  return (
    <header className="app-header">
      <h1 className="header__title">{title}</h1>
      <div className="header__right">
        <form className="search-pill" role="search" onSubmit={submit}>
          <Icon name="search" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск"
            aria-label="Поиск по правилам"
          />
        </form>

        <div
          className="user"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setMenuOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setMenuOpen(false);
          }}
        >
          <button
            type="button"
            className="user__chip"
            aria-haspopup={hasMenu ? 'menu' : undefined}
            aria-expanded={hasMenu ? menuOpen : undefined}
            onClick={() => hasMenu && setMenuOpen((v) => !v)}
          >
            <span className="user__avatar" aria-hidden="true">
              {initial}
            </span>
            <span className="user__text">
              <span className="user__name">{name}</span>
              <span className="user__mail">{mail}</span>
            </span>
            <span className="user__chevron" aria-hidden="true">
              <Icon name="chevron-down" className="icon--plain" />
            </span>
          </button>
          {menuOpen && hasMenu && (
            <div className="user__menu" role="menu">
              {links?.studio && (
                <a href={links.studio} target="_blank" rel="noopener noreferrer" role="menuitem">
                  Сайт студии
                </a>
              )}
              {links?.telegram && (
                <a href={links.telegram} target="_blank" rel="noopener noreferrer" role="menuitem">
                  Группа в Telegram
                </a>
              )}
              {links?.contact && (
                <a href={links.contact} target="_blank" rel="noopener noreferrer" role="menuitem">
                  Связаться со мной
                </a>
              )}
              {links?.contact && onLogout && <span className="user__menu-sep" aria-hidden="true" />}
              {onLogout && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onLogout();
                  }}
                >
                  Выйти
                </button>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          className="bell"
          aria-label="Подсказки и уведомления"
          title="Подсказки"
          onClick={onOpenHelp}
        >
          <Icon name="chat" />
          {notifDot && <span className="bell__dot" aria-hidden="true" />}
        </button>
      </div>
    </header>
  );
}
