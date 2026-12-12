'use client';

import { useEffect, useState } from 'react';

export default function ThemeToggle() {
  const [theme, setTheme] = useState('system');

  useEffect(() => {
    const stored = localStorage.getItem('us-theme') || 'system';
    setTheme(stored);
  }, []);

  function apply(next) {
    setTheme(next);
    localStorage.setItem('us-theme', next);
    const dark = next === 'dark' || (next === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
  }

  function cycle() {
    const order = ['light', 'dark', 'system'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    apply(next);
  }

  const icon = theme === 'light' ? '☀' : theme === 'dark' ? '☾' : '◐';

  return (
    <button
      onClick={cycle}
      title={`Theme: ${theme} (tap to change)`}
      className="w-7 h-7 flex items-center justify-center rounded-full border border-line dark:border-line-dark text-ink dark:text-ink-dark text-sm flex-shrink-0"
    >
      {icon}
    </button>
  );
}
