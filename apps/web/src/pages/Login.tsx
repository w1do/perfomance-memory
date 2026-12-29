import { useState } from 'react';
import { Icon } from '../components/Icon';
import { Card } from '../components/ui/Card';
import { Decor } from '../components/Decor';
import { api } from '../lib/api';
import { writeAccountEmail } from '../lib/prefs';

export function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <main className="login-screen">
      <Card
        as="form"
        className="login-card"
        reveal={false}
        lift={false}
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await api.login(email, password);
            writeAccountEmail(email);
            onDone();
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="login__brand">
          <Decor name="decor-1" className="login__mark" />
          <div>
            <div className="eyebrow">Вход</div>
            <h1 className="login__title">Память предпочтений</h1>
          </div>
        </div>
        <label className="flex flex-col gap-1">
          <span className="eyebrow">Email</span>
          <input
            className="input"
            type="email"
            name="email"
            autoComplete="username"
            autoFocus
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="eyebrow">Пароль</span>
          <input
            className="input"
            type="password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && <p className="m-0 text-[var(--red)]">{error}</p>}
        <button className="btn btn-primary" disabled={busy || !email || !password}>
          <Icon name="lock" /> {busy ? 'Вхожу…' : 'Войти'}
        </button>
      </Card>
    </main>
  );
}
