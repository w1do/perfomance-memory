import { useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HelpModal } from './components/onboarding/HowToCard';
import { McpModal } from './components/mcp/McpModal';
import { MainFileModal } from './components/home/MainFileCard';
import { Rail } from './components/shell/Rail';
import { ToastProvider } from './components/Toasts';
import { PageBackdrop } from './components/fx/PageBackdrop';
import { useRoute } from './hooks/useRoute';
import { AUTH_EVENT, api } from './lib/api';
import { HELP_OPEN_EVENT, MCP_OPEN_EVENT } from './lib/events';
import { writePref } from './lib/prefs';
import { FoldersPage } from './pages/FoldersPage';
import { HomePage } from './pages/HomePage';
import { Login } from './pages/Login';

type Auth = { required: boolean; ok: boolean } | null;

export function App() {
  const { route, navigate } = useRoute();
  const [auth, setAuth] = useState<Auth>(null);
  const [mcpOpen, setMcpOpen] = useState(false);
  const [mainOpen, setMainOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const check = useCallback(() => {
    api
      .me()
      .then((m) => setAuth({ required: m.auth_required, ok: m.authenticated }))
      .catch(() => setAuth({ required: false, ok: true }));
  }, []);

  useEffect(() => {
    check();
    const onUnauthorized = () =>
      setAuth((a) => ({ required: true, ok: false, ...(a ? { required: a.required } : {}) }));
    window.addEventListener(AUTH_EVENT, onUnauthorized);
    return () => window.removeEventListener(AUTH_EVENT, onUnauthorized);
  }, [check]);

  useEffect(() => {
    if (auth?.ok && route.page === 'folders') writePref('pm.visited.folders', '1');
  }, [auth?.ok, route.page]);

  useEffect(() => {
    const openMcp = () => {
      setHelpOpen(false);
      setMcpOpen(true);
    };
    const openHelp = () => setHelpOpen(true);
    window.addEventListener(MCP_OPEN_EVENT, openMcp);
    window.addEventListener(HELP_OPEN_EVENT, openHelp);
    return () => {
      window.removeEventListener(MCP_OPEN_EVENT, openMcp);
      window.removeEventListener(HELP_OPEN_EVENT, openHelp);
    };
  }, []);

  const openFolder = (path: string | null) => navigate({ page: 'folders', path });
  const openAllRules = () => navigate({ page: 'folders', path: null, view: 'rules' });
  const home = route.page === 'home';
  const out = auth?.required ? () => void api.logout().then(check) : null;

  return (
    <div className="app-shell">
      <PageBackdrop />
      {auth === null ? null : !auth.ok ? (
        <Login onDone={check} />
      ) : (
        <ToastProvider>
          <div className="app-window">
            <Rail
              page={home ? 'home' : 'folders'}
              onHome={() => navigate({ page: 'home' })}
              onFolders={() => navigate({ page: 'folders', path: null })}
              onMcp={() => setMcpOpen(true)}
              onMainFile={() => setMainOpen(true)}
              onLogout={out}
            />
            <div className="app-pane">
              <Header
                title={home ? 'Обзор' : 'Папки'}
                onSearch={(q) => navigate({ page: 'folders', path: null, q })}
                onOpenHelp={() => setHelpOpen(true)}
                onLogout={out}
              />
              <main className="app-main">
                {home ? (
                  <HomePage openFolder={openFolder} openAllRules={openAllRules} />
                ) : (
                  <FoldersPage
                    path={route.page === 'folders' ? route.path : null}
                    query={route.page === 'folders' ? route.q : undefined}
                    view={route.page === 'folders' ? route.view : undefined}
                    onSelect={openFolder}
                  />
                )}
                <Footer />
              </main>
            </div>
          </div>
          {mcpOpen && <McpModal onClose={() => setMcpOpen(false)} />}
          {mainOpen && <MainFileModal onClose={() => setMainOpen(false)} />}
          {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}
        </ToastProvider>
      )}
    </div>
  );
}
