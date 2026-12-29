// The rules of the collection: counting copies, who's using what, battle records, completion and what to buy.

import { allParts, beyFrom, beyKey, beyName, beyParts, isFull, KINDS, newBey, part, PRODUCTS, productParts, slotsOf, STYLES } from './catalog';
import type { Battle, Bey, Copy, Data, Deck, Finish, Kind, Maker, Part, Product, Style } from './types';

export const uid = (): string => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);

export const newData = (): Data => ({
  v: 1,
  copies: [],
  custom: [],
  decks: [],
  combos: [],
  battles: [],
  wish: [],
  match: { id: uid(), a: { who: '' }, b: { who: '' } },
  settings: { theme: 'auto', usOnly: true, target: 4 },
});

export const newDeck = (name: string): Deck => ({ id: uid(), name, note: '', beys: [newBey(), newBey(), newBey()], at: Date.now() });

// ---------------------------------------------------------------------------------------------
// Loading: fill in anything missing or broken so an old or hand-edited backup still opens.

const str = (x: unknown): string => (typeof x === 'string' ? x : '');
const list = (x: unknown): any[] => (Array.isArray(x) ? x.filter((y) => y && typeof y === 'object') : []);
const time = (x: unknown): number => (typeof x === 'number' && isFinite(x) ? x : Date.now());
const isKind = (k: unknown): k is Kind => KINDS.some((x) => x.kind === k);
const maker = (m: unknown): Maker => (m === 'Hasbro' || m === 'Takara Tomy' ? m : '');

export function cleanBey(x: any): Bey {
  const style: Style = STYLES.some((s) => s.style === x?.style) ? x.style : 'std';
  const b: Bey = { style, solo: !!x?.solo && style !== 'uxi', parts: {} };
  for (const k of slotsOf(b)) if (typeof x?.parts?.[k] === 'string' && x.parts[k]) b.parts[k] = x.parts[k];
  return b;
}

export function cleanDeck(x: any): Deck {
  const beys = list(x.beys).slice(0, 3).map(cleanBey);
  while (beys.length < 3) beys.push(newBey());
  return { id: str(x.id) || uid(), name: str(x.name) || 'Deck', note: str(x.note), beys, at: time(x.at) };
}

export function cleanPart(x: any): Part | undefined {
  if (!isKind(x?.kind) || !str(x.name).trim()) return;
  const types = ['Attack', 'Defense', 'Stamina', 'Balance'];
  const p: Part = { id: str(x.id) || `${x.kind}-x${uid()}`, kind: x.kind, name: str(x.name).trim(), custom: true };
  if (str(x.code)) p.code = str(x.code);
  if (types.includes(x.type)) p.type = x.type;
  if (Array.isArray(x.aka)) p.aka = x.aka.filter((a: unknown) => typeof a === 'string' && a);
  return p;
}

const side = (x: any) => ({ who: str(x?.who), ...(x?.bey ? { bey: cleanBey(x.bey) } : {}) });

export function normalize(x: any): Data {
  const d = newData();
  if (!x || typeof x !== 'object') return d;
  d.copies = list(x.copies).filter((c) => str(c.part)).map((c) => ({ id: str(c.id) || uid(), part: c.part, maker: maker(c.maker), note: str(c.note) }));
  d.custom = list(x.custom).flatMap((p) => cleanPart(p) ?? []);
  d.decks = list(x.decks).map(cleanDeck);
  d.combos = list(x.combos).map((c) => ({ id: str(c.id) || uid(), name: str(c.name), note: str(c.note), bey: cleanBey(c.bey), at: time(c.at) }));
  d.battles = list(x.battles)
    .filter((b) => ['a', 'b', 'draw'].includes(b.win))
    .map((b) => ({ id: str(b.id) || uid(), at: time(b.at), match: str(b.match), a: side(b.a), b: side(b.b), win: b.win, ...(b.how in POINTS ? { how: b.how } : {}) }));
  d.wish = list(x.wish).filter((w) => str(w.part)).map((w) => ({ part: w.part, note: str(w.note), at: time(w.at) }));
  if (x.match) d.match = { id: str(x.match.id) || uid(), a: side(x.match.a), b: side(x.match.b) };
  const s = x.settings ?? {};
  if (['auto', 'light', 'dark'].includes(s.theme)) d.settings.theme = s.theme;
  if (typeof s.usOnly === 'boolean') d.settings.usOnly = s.usOnly;
  if (Number.isInteger(s.target) && s.target > 0) d.settings.target = s.target;
  return d;
}

export const backupJson = (d: Data): string => JSON.stringify({ app: 'milksbeytracker', ...d }, null, 1);

export function parseBackup(text: string): Data {
  let x: any;
  try {
    x = JSON.parse(text);
  } catch {
    throw new Error("That file isn't a Bey Tracker backup.");
  }
  if (x?.app !== 'milksbeytracker') throw new Error("That file isn't a Bey Tracker backup.");
  return normalize(x);
}

// ---------------------------------------------------------------------------------------------
// Owning parts

export type Counts = Map<string, number>;

export function owned(d: Data): Counts {
  const n: Counts = new Map();
  for (const c of d.copies) n.set(c.part, (n.get(c.part) ?? 0) + 1);
  return n;
}

export function addCopies(d: Data, ids: string[], extra: Partial<Pick<Copy, 'maker' | 'note'>> = {}): Copy[] {
  const added = ids.map((p) => ({ id: uid(), part: p, maker: extra.maker ?? '', note: extra.note ?? '' }));
  d.copies.push(...added);
  // Getting a part takes it off the wishlist.
  d.wish = d.wish.filter((w) => !ids.includes(w.part));
  return added;
}

/** Removes one copy, giving up a plain one before one with a maker or color written down. */
export function removeOne(d: Data, partId: string): Copy | undefined {
  const mine = d.copies.filter((c) => c.part === partId);
  const c = mine.findLast((x) => !x.maker && !x.note) ?? mine.at(-1);
  if (c) d.copies.splice(d.copies.indexOf(c), 1);
  return c;
}

export interface Use {
  deck: Deck;
  /** 0–2 */
  bey: number;
  kind: Kind;
  /** False when every copy was already taken by an earlier deck, or none are owned. */
  ok: boolean;
}

/**
 * Each copy can only be in one place. Decks claim copies in list order, so removing a part or pasting in a
 * deck shows up as a shortage in the later deck.
 */
export function uses(d: Data): Map<string, Use[]> {
  const left = owned(d);
  const out = new Map<string, Use[]>();
  for (const deck of d.decks)
    deck.beys.forEach((b, bey) => {
      for (const kind of slotsOf(b)) {
        const id = b.parts[kind];
        if (!id) continue;
        const n = left.get(id) ?? 0;
        left.set(id, n - 1);
        out.set(id, [...(out.get(id) ?? []), { deck, bey, kind, ok: n > 0 }]);
      }
    });
  return out;
}

/** Copies not claimed by any deck. */
export function free(d: Data): Counts {
  const n = owned(d);
  for (const [id, u] of uses(d)) n.set(id, Math.max(0, (n.get(id) ?? 0) - u.length));
  return n;
}

/** Parts in more than one of the deck's tops, which official events don't allow. */
export function repeats(deck: Deck): Part[] {
  const seen = new Map<string, number>();
  for (const b of deck.beys) for (const p of beyParts(b)) seen.set(p.id, (seen.get(p.id) ?? 0) + 1);
  return [...seen].filter(([, n]) => n > 1).map(([id]) => part(id));
}

// ---------------------------------------------------------------------------------------------
// Completion and buying

export function completion(d: Data, kind: Kind, usOnly: boolean): { have: number; of: number } {
  const own = owned(d);
  const all = allParts().filter((p) => p.kind === kind && !p.custom && (!usOnly || p.us || own.get(p.id)));
  return { have: all.filter((p) => own.get(p.id)).length, of: all.length };
}

export interface Buy {
  product: Product;
  /** Wishlist parts in the box. */
  wanted: Part[];
  /** Other parts in the box I don't have yet. */
  fresh: Part[];
  /** Parts in the box I already own. */
  have: Part[];
}

/** Products containing wishlist parts, most wanted parts first, then cheapest, then most new parts. */
export function whatToBuy(d: Data, us = true): Buy[] {
  const want = new Set(d.wish.map((w) => w.part));
  const own = owned(d);
  return PRODUCTS.filter((p) => !!p.us === us)
    .map((product) => {
      const ps = [...new Set(productParts(product))].map(part);
      return {
        product,
        wanted: ps.filter((p) => want.has(p.id)),
        fresh: ps.filter((p) => !want.has(p.id) && !own.get(p.id)),
        have: ps.filter((p) => !want.has(p.id) && own.get(p.id)),
      };
    })
    .filter((b) => b.wanted.length)
    .sort((a, b) => b.wanted.length - a.wanted.length || (a.product.price ?? 999) - (b.product.price ?? 999) || b.fresh.length - a.fresh.length);
}

// ---------------------------------------------------------------------------------------------
// Random combos

/** A random complete top from the given parts, using them up. Undefined when no system has enough parts. */
export function randomBey(pool: Counts, style?: Style, rnd: () => number = Math.random): Bey | undefined {
  const of = (k: Kind) => [...pool].filter(([id, n]) => n > 0 && part(id).kind === k).map(([id]) => id);
  const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  const options: Bey[] = [];
  for (const s of STYLES) {
    if (style && s.style !== style) continue;
    for (const solo of s.style === 'uxi' ? [false] : [false, true]) {
      const b: Bey = { style: s.style, solo, parts: {} };
      if (slotsOf(b).every((k) => of(k).length)) options.push(b);
    }
  }
  if (!options.length) return;
  // Weigh each system by how many top halves it has, so one Custom Line set doesn't turn up half the time.
  const lead: Record<Style, Kind> = { std: 'blade', uxi: 'iblade', cx: 'main', cxi: 'metal' };
  const base = (b: Bey) => (b.solo ? of('rbit').length : b.style === 'uxi' ? 1 : of('ratchet').length);
  const half = (b: Bey) => of(lead[b.style]).length * (base(b) / (b.style === 'uxi' ? 1 : of('ratchet').length + of('rbit').length));
  let r = rnd() * options.reduce((n, b) => n + half(b), 0);
  const b = options.find((o) => (r -= half(o)) < 0) ?? options[options.length - 1];
  for (const k of slotsOf(b)) {
    const id = pick(of(k));
    b.parts[k] = id;
    pool.set(id, pool.get(id)! - 1);
  }
  return b;
}

// ---------------------------------------------------------------------------------------------
// Battles

export const POINTS: Record<Finish, number> = { spin: 1, over: 2, burst: 2, xtreme: 3 };
export const FINISHES: { how: Finish; label: string }[] = [
  { how: 'spin', label: 'Spin' },
  { how: 'over', label: 'Over' },
  { how: 'burst', label: 'Burst' },
  { how: 'xtreme', label: 'Xtreme' },
];

export const points = (b: Battle): number => (b.win === 'draw' ? 0 : b.how ? POINTS[b.how] : 1);

export function matchScore(d: Data, id: string): { a: number; b: number; n: number } {
  const s = { a: 0, b: 0, n: 0 };
  for (const b of d.battles) {
    if (b.match !== id) continue;
    s.n++;
    if (b.win !== 'draw') s[b.win] += points(b);
  }
  return s;
}

export interface Rec {
  key: string;
  label: string;
  bey?: Bey;
  part?: Part;
  w: number;
  l: number;
  d: number;
  /** Wins by finish. */
  how: Partial<Record<Finish, number>>;
}

export const rate = (r: Rec): number => (r.w + r.l ? r.w / (r.w + r.l) : 0);

/** Win records grouped by combo, single part or player, best win rate first (ties: more battles first). */
export function records(battles: Battle[], by: 'combo' | 'part' | 'player'): Rec[] {
  const out = new Map<string, Rec>();
  for (const b of battles)
    for (const s of ['a', 'b'] as const) {
      const { who, bey } = b[s];
      const rows: Omit<Rec, 'w' | 'l' | 'd' | 'how'>[] =
        by === 'player'
          ? who.trim() ? [{ key: who.trim().toLowerCase(), label: who.trim() }] : []
          : !bey ? []
          : by === 'combo'
            ? isFull(bey) ? [{ key: beyKey(bey), label: beyName(bey), bey }] : []
            : beyParts(bey).map((p) => ({ key: p.id, label: p.name, part: p }));
      for (const row of rows) {
        const r = out.get(row.key) ?? { ...row, w: 0, l: 0, d: 0, how: {} };
        if (b.win === 'draw') r.d++;
        else if (b.win === s) {
          r.w++;
          if (b.how) r.how[b.how] = (r.how[b.how] ?? 0) + 1;
        } else r.l++;
        out.set(row.key, r);
      }
    }
  return [...out.values()].sort((x, y) => rate(y) - rate(x) || y.w + y.l - (x.w + x.l) || x.label.localeCompare(y.label));
}

export { beyFrom };
