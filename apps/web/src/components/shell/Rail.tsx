import { Decor } from '../Decor';
import { Icon } from '../Icon';

export function Rail({
  page,
  onHome,
  onFolders,
  onMcp,
  onMainFile,
  onLogout,
}: {
  page: 'home' | 'folders';
  onHome: () => void;
  onFolders: () => void;
  onMcp: () => void;
  onMainFile: () => void;
  onLogout: (() => void) | null;
}) {
  return (
    <nav className="app-rail" aria-label="Разделы приложения">
      <button type="button" className="rail__logo" aria-label="На главную" onClick={onHome}>
        <Decor name="decor-1" className="rail__logo-mark" />
      </button>
      <div className="rail__nav">
        <button
          type="button"
          className="rail__btn"
          aria-label="Обзор"
          title="Обзор"
          aria-current={page === 'home' ? 'page' : undefined}
          onClick={onHome}
        >
          <Icon name="project" />
        </button>
        <button
          type="button"
          className="rail__btn"
          aria-label="Папки"
          title="Папки"
          aria-current={page === 'folders' ? 'page' : undefined}
          onClick={onFolders}
        >
          <Icon name="folder" />
        </button>
      </div>
      <span className="rail__spacer" aria-hidden="true" />
      <div className="rail__actions">
        <button
          type="button"
          className="rail__btn"
          aria-label="Подключение MCP"
          title="Подключение MCP"
          onClick={onMcp}
        >
          <Icon name="plug" />
        </button>
        <button
          type="button"
          className="rail__btn"
          aria-label="Главный файл PREFERENCES.md"
          title="PREFERENCES.md"
          onClick={onMainFile}
        >
          <Icon name="file" />
        </button>
        {onLogout && (
          <button
            type="button"
            className="rail__btn"
            data-danger
            aria-label="Выйти"
            title="Выйти"
            onClick={onLogout}
          >
            <Icon name="logout" />
          </button>
        )}
      </div>
    </nav>
  );
}
