import React from 'react';
import { useTheme } from '@ohif/ui-next';
import { SunIcon, MoonIcon } from './DentalIcons';

/**
 * Drop-in toggle button for the dental mode.
 * Reads and writes theme state via OHIF's ThemeWrapper context.
 * Renders in the toolbar secondary section when the dental mode is active.
 */
export function DentalThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === 'dental-light';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isLight ? 'Switch to dark theme' : 'Switch to dental light theme'}
      title={isLight ? 'Switch to dark theme' : 'Switch to dental light theme'}
      className="text-primary hover:bg-muted flex items-center gap-1.5 rounded px-2 py-1 text-sm font-medium transition-colors"
    >
      {isLight ? <MoonIcon /> : <SunIcon />}
      <span>{isLight ? 'Dark' : 'Light'}</span>
    </button>
  );
}
