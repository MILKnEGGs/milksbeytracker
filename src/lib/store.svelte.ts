// App state: the saved data, what is owned and in use, the hash route, saving, undo and toasts.

import { setCustom } from './catalog';
import { free, newData, normalize, owned, uses } from './data';
import { loadData, saveData } from './db';
import type { Data, Deck } from './types';

export const app = $state<{ d: Data; loaded: boolean }>({ d: newData(), loaded: false });

export async function load(): Promise<void> {
  const stored = await loadData();
  if (stored) app.d = normalize(stored);
  setCustom(app.d.custom);
  app.loaded = true;
}

let timer: ReturnType<typeof setTimeout> | undefined;

/** Saves soon; debounced so typing in a field doesn't write on every keystroke. */
export function save(): void {
  // An Undo offered before this change would take this change back too.
  dropUndo();
  clearTimeout(timer);
  timer = setTimeout(() => saveData(app.d).catch((err) => alert('Could not save: ' + err)), 150);
}

/** Replaces everything (backup import, erase). */
export async function replaceData(d: Data): Promise<void> {
  clearTimeout(timer);
  app.d = d;
  setCustom(app.d.custom);
  await saveData(d);
}

// Write any pending change before the app is closed or sent to the background.
addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && timer) {
    clearTimeout(timer);
    timer = undefined;
    saveData(app.d).catch(() => {});
  }
});

export const deckById = (id: string | undefined): Deck | undefined => app.d.decks.find((x) => x.id === id);

/** Counts everything on screen needs, worked out once per change. */
class Book {
  own = $derived(owned(app.d));
  used = $derived(uses(app.d));
  free = $derived(free(app.d));
}
export const book = new Book();

/** Makes a change that can be taken back from the toast. */
export function undoable(text: string, change: () => void): void {
  const before = $state.snapshot(app.d) as Data;
  change();
  save();
  toast(text, { label: 'Undo', run: () => void replaceData(before) });
  undoToast = toastId;
}

// ---------------------------------------------------------------------------------------------
// Routing

export interface Route {
  page: 'parts' | 'decks' | 'deck' | 'combos' | 'battles' | 'wishlist' | 'settings' | 'install';
  /** Deck id. */
  arg?: string;
}

const PAGES: Record<string, Route['page']> = { decks: 'decks', d: 'deck', combos: 'combos', battles: 'battles', wishlist: 'wishlist', settings: 'settings', install: 'install' };

function parse(hash: string): Route {
  const [page, arg] = hash.replace(/^#\/?/, '').split('/');
  return { page: PAGES[page] ?? 'parts', arg };
}

export const router = $state({ route: parse(location.hash) });

addEventListener('hashchange', () => {
  router.route = parse(location.hash);
  scrollTo(0, 0);
});

export function go(path: string, replace = false): void {
  if (replace) {
    history.replaceState(null, '', '#/' + path);
    router.route = parse(location.hash);
    scrollTo(0, 0);
  } else location.hash = '#/' + path;
}

export function back(fallback = ''): void {
  if (history.length > 1) history.back();
  else go(fallback);
}

// ---------------------------------------------------------------------------------------------
// Toasts

export interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

export const toasts = $state<Toast[]>([]);
let toastId = 0;

export function toast(text: string, action?: Toast['action'], ms = 5000): void {
  const t = { id: ++toastId, text, action };
  toasts.push(t);
  setTimeout(() => dismissToast(t.id), ms);
}

let undoToast = 0;
/** Only the latest change can be undone. */
function dropUndo(): void {
  if (undoToast) dismissToast(undoToast);
  undoToast = 0;
}

export function dismissToast(id: number): void {
  const i = toasts.findIndex((t) => t.id === id);
  if (i >= 0) toasts.splice(i, 1);
}

export const isStandalone =
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
