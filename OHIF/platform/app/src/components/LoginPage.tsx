import React, { useState } from 'react';
import { useViewerAuth } from '../context/AuthContext';

type Mode = 'login' | 'register';

export function LoginPage() {
  const { login, register } = useViewerAuth();

  const [mode,     setMode]     = useState<Mode>('login');
  const [username, setUsername] = useState('');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [error,    setError]    = useState('');
  const [busy,     setBusy]     = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(username, password);
      } else {
        await register(username, email, password);
      }
    } catch (err: unknown) {
      setError((err as Error).message ?? 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-background flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm">

        {/* Logo + title */}
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="bg-primary/10 flex h-14 w-14 items-center justify-center rounded-2xl">
            <svg
              width="32" height="32" viewBox="0 0 24 24"
              fill="none" stroke="currentColor" strokeWidth="1.5"
              strokeLinecap="round" strokeLinejoin="round"
              className="text-primary"
            >
              <path d="M9 2C7.5 2 6 3 5.5 4.5 5 6 5 7.5 5.5 9 4.5 9.5 4 10.5 4 11.5c0 2 1 3.5 1.5 5.5.5 2 .5 3.5 1.5 4.5.5.5 1 .5 1.5 0 .5-.5 1-2 1.5-3.5.5-1.5 1-2.5 2-2.5s1.5 1 2 2.5c.5 1.5 1 3 1.5 3.5.5.5 1 .5 1.5 0 1-1 1-2.5 1.5-4.5.5-2 1.5-3.5 1.5-5.5 0-1-.5-2-1.5-2.5.5-1.5.5-3 0-4.5C18 3 16.5 2 15 2c-1.5 0-2.5.5-3 .5S10.5 2 9 2z" />
            </svg>
          </div>
          <div className="text-center">
            <h1 className="text-foreground text-2xl font-bold tracking-tight">Dental Viewer</h1>
            <p className="text-muted-foreground mt-1 text-sm">Sign in to access the viewer</p>
          </div>
        </div>

        {/* Card */}
        <div className="bg-card border-border rounded-xl border p-6 shadow-lg">

          {/* Tab switcher */}
          <div className="border-border mb-5 flex rounded-lg border p-1 gap-1">
            {(['login', 'register'] as Mode[]).map(m => (
              <button
                key={m}
                type="button"
                onClick={() => { setMode(m); setError(''); }}
                className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-colors
                  ${mode === m
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'}`}
              >
                {m === 'login' ? 'Sign in' : 'Register'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">

            {/* Username */}
            <div className="flex flex-col gap-1.5">
              <label className="text-foreground text-xs font-semibold uppercase tracking-wide">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                required
                autoFocus
                autoComplete="username"
                className="bg-input border-border text-foreground placeholder:text-muted-foreground rounded-lg border px-3 py-2.5 text-sm outline-none transition-shadow focus:ring-2 focus:ring-primary/40"
                placeholder="dr.smith"
              />
            </div>

            {/* Email — register only */}
            {mode === 'register' && (
              <div className="flex flex-col gap-1.5">
                <label className="text-foreground text-xs font-semibold uppercase tracking-wide">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  className="bg-input border-border text-foreground placeholder:text-muted-foreground rounded-lg border px-3 py-2.5 text-sm outline-none transition-shadow focus:ring-2 focus:ring-primary/40"
                  placeholder="dr.smith@clinic.com"
                />
              </div>
            )}

            {/* Password */}
            <div className="flex flex-col gap-1.5">
              <label className="text-foreground text-xs font-semibold uppercase tracking-wide">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                minLength={8}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="bg-input border-border text-foreground placeholder:text-muted-foreground rounded-lg border px-3 py-2.5 text-sm outline-none transition-shadow focus:ring-2 focus:ring-primary/40"
                placeholder="••••••••"
              />
            </div>

            {/* Error */}
            {error && (
              <div className="bg-destructive/10 border-destructive/20 rounded-lg border px-3 py-2.5">
                <p className="text-destructive text-xs font-medium">{error}</p>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={busy}
              className="bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 mt-1 rounded-lg px-4 py-2.5 text-sm font-semibold shadow-sm transition-colors"
            >
              {busy
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Create account'}
            </button>
          </form>
        </div>

        <p className="text-muted-foreground mt-6 text-center text-xs">
          OHIF Dental Viewer · Secure access required
        </p>
      </div>
    </div>
  );
}

export default LoginPage;
