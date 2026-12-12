'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabaseClient';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      setError('Email or password not recognized.');
      return;
    }
    router.push('/');
    router.refresh();
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-paper dark:bg-paper-dark px-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-white dark:bg-card-dark border border-line dark:border-line-dark rounded-xl2 p-6"
      >
        <h1 className="font-display font-bold text-xl mb-1 text-ink dark:text-ink-dark">deash's cal!</h1>
        <p className="text-sm text-subtle dark:text-subtle-dark mb-6">Sign in to see your calendar.</p>

        <label className="block text-xs font-medium text-subtle dark:text-subtle-dark mb-1">Email</label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full border border-line dark:border-line-dark bg-white dark:bg-transparent text-ink dark:text-ink-dark rounded-xl2 px-3 py-2 mb-4 text-sm outline-none focus:border-ink dark:focus:border-ink-dark"
          autoComplete="email"
        />

        <label className="block text-xs font-medium text-subtle dark:text-subtle-dark mb-1">Password</label>
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full border border-line dark:border-line-dark bg-white dark:bg-transparent text-ink dark:text-ink-dark rounded-xl2 px-3 py-2 mb-4 text-sm outline-none focus:border-ink dark:focus:border-ink-dark"
          autoComplete="current-password"
        />

        {error && <p className="text-danger text-xs mb-4">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-ink dark:bg-ink-dark text-paper dark:text-paper-dark rounded-xl2 py-2.5 text-sm font-medium disabled:opacity-50"
        >
          {loading ? 'Signing in…' : 'Sign in'}
        </button>

        <p className="text-xs text-subtle dark:text-subtle-dark mt-4">
          if you're not deon nor ash, kindly gtfo!
        </p>
      </form>
    </div>
  );
}
