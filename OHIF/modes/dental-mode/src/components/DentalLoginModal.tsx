import React, { useState } from 'react';
import { useViewerAuth } from '@ohif/app';

type Mode = 'login' | 'register';

interface Props {
  onSuccess?: () => void;
}

export function DentalLoginModal({ onSuccess }: Props) {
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
      onSuccess?.();
    } catch (err: unknown) {
      setError((err as Error).message ?? 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex w-full flex-col gap-5 p-2">
      {/* Tab switcher */}
      <div className="border-border flex rounded-md border p-1 gap-1">
        {(['login', 'register'] as Mode[]).map(m => (
          <button
            key={m}
            type="button"
            onClick={() => { setMode(m); setError(''); }}
            className={`flex-1 rounded px-3 py-1.5 text-sm font-medium capitalize transition-colors
              ${mode === m
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'}`}
          >
            {m}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        {/* Username */}
        <div className="flex flex-col gap-1">
          <label className="text-foreground text-xs font-medium">Username</label>
          <input
            type="text"
            value={username}
            onChange={e => setUsername(e.target.value)}
            required
            autoFocus
            className="bg-input border-border text-foreground placeholder:text-muted-foreground rounded border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
            placeholder="dr.smith"
          />
        </div>

        {/* Email — register only */}
        {mode === 'register' && (
          <div className="flex flex-col gap-1">
            <label className="text-foreground text-xs font-medium">Email</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              className="bg-input border-border text-foreground placeholder:text-muted-foreground rounded border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
              placeholder="dr.smith@clinic.com"
            />
          </div>
        )}

        {/* Password */}
        <div className="flex flex-col gap-1">
          <label className="text-foreground text-xs font-medium">Password</label>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            minLength={8}
            className="bg-input border-border text-foreground placeholder:text-muted-foreground rounded border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
            placeholder="••••••••"
          />
        </div>

        {/* Error */}
        {error && (
          <p className="rounded bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={busy}
          className="bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 mt-1 rounded px-4 py-2 text-sm font-semibold transition-colors"
        >
          {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
        </button>
      </form>
    </div>
  );
}

export default DentalLoginModal;
