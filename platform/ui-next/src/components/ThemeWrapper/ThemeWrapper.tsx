import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import '../../tailwind.css';
import '../../assets/styles.css';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type OHIFTheme = 'default' | 'dental-light';

interface ThemeContextValue {
  theme: OHIFTheme;
  toggleTheme: () => void;
  setTheme: (theme: OHIFTheme) => void;
}

// ---------------------------------------------------------------------------
// Context (exported so consumers can import { useTheme } from '@ohif/ui-next')
// ---------------------------------------------------------------------------

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'default',
  toggleTheme: () => {},
  setTheme: () => {},
});

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

// ---------------------------------------------------------------------------
// DOM helper — keeps the <html> data-theme attribute in sync
// ---------------------------------------------------------------------------

function applyTheme(theme: OHIFTheme): void {
  if (theme === 'dental-light') {
    document.documentElement.setAttribute('data-theme', 'dental-light');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
}

const STORAGE_KEY = 'ohif-theme';

function readStoredTheme(): OHIFTheme {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === 'dental-light' ? 'dental-light' : 'default';
  } catch {
    return 'default';
  }
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export const ThemeWrapper = ({ children }: { children: React.ReactNode }) => {
  const [theme, setThemeState] = useState<OHIFTheme>(readStoredTheme);

  // Apply on first render and whenever theme changes
  useEffect(() => {
    applyTheme(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // storage unavailable
    }
  }, [theme]);

  // Sync when the dental mode command mutates localStorage from outside React
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        const next = e.newValue === 'dental-light' ? 'dental-light' : 'default';
        setThemeState(next);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setTheme = useCallback((next: OHIFTheme) => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState(prev => (prev === 'dental-light' ? 'default' : 'dental-light'));
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};
