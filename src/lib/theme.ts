// Fonts (bundled for offline use) and light/dark mode.

import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/barlow-condensed/latin-600-italic.css';
import '@fontsource/barlow-condensed/latin-700-italic.css';

import type { ThemeMode } from './types';

const media = matchMedia('(prefers-color-scheme: dark)');
let mode: ThemeMode = 'auto';

function apply(): void {
  const dark = mode === 'dark' || (mode === 'auto' && media.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#17132b');
}

media.addEventListener('change', apply);

export function setThemeMode(m: ThemeMode): void {
  mode = m;
  apply();
}
