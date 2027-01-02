// The built-in list of parts, stock tops and products, and how to find things in it by any name.

import raw from '../data/catalog.json';
import type { Bey, Kind, Part, Product, Style, Top } from './types';

export const PARTS = raw.parts as Part[];
export const TOPS = raw.tops as Top[];
export const PRODUCTS = raw.products as Product[];
export const UPDATED: string = raw.updated;

export const KINDS: { kind: Kind; one: string; many: string; short: string }[] = [
  { kind: 'blade', one: 'Blade', many: 'Blades', short: 'Blades' },
  { kind: 'ratchet', one: 'Ratchet', many: 'Ratchets', short: 'Ratchets' },
  { kind: 'bit', one: 'Bit', many: 'Bits', short: 'Bits' },
  { kind: 'chip', one: 'Lock Chip', many: 'Lock Chips', short: 'Chips' },
  { kind: 'main', one: 'Main Blade', many: 'Main Blades', short: 'Main' },
  { kind: 'assist', one: 'Assist Blade', many: 'Assist Blades', short: 'Assist' },
  { kind: 'metal', one: 'Metal Blade', many: 'Metal Blades', short: 'Metal' },
  { kind: 'over', one: 'Over Blade', many: 'Over Blades', short: 'Over' },
  { kind: 'iblade', one: 'Blade + Ratchet', many: 'Blades with a built-in ratchet', short: 'Blade + Ratchet' },
  { kind: 'rbit', one: 'Ratchet + Bit', many: 'One-piece ratchet + bits', short: 'Ratchet + Bit' },
];
export const kindOne = (k: Kind): string => KINDS.find((x) => x.kind === k)!.one;

export const STYLES: { style: Style; label: string; hint: string; top: Kind[] }[] = [
  { style: 'std', label: 'Basic / Unique', hint: 'Blade, ratchet, bit', top: ['blade'] },
  { style: 'cx', label: 'Custom Line', hint: 'Lock chip, main blade, assist blade', top: ['chip', 'main', 'assist'] },
  { style: 'cxi', label: 'Custom Infinity', hint: 'Lock chip, metal, over and assist blades', top: ['chip', 'metal', 'over', 'assist'] },
  { style: 'uxi', label: 'Unique Infinity', hint: 'Blade with the ratchet built in', top: ['iblade'] },
];

/** The slots a top has, in the order you'd assemble it. */
export function slotsOf(b: Bey): Kind[] {
  const top = STYLES.find((s) => s.style === b.style)!.top;
  if (b.style === 'uxi') return [...top, 'bit'];
  return b.solo ? [...top, 'rbit'] : [...top, 'ratchet', 'bit'];
}

export const newBey = (style: Style = 'std'): Bey => ({ style, solo: false, parts: {} });

/** Builds a top from loose part ids, working out which system it is. */
export function beyFrom(parts: Part[]): Bey {
  const has = (k: Kind) => parts.some((p) => p.kind === k);
  const style: Style = has('iblade') ? 'uxi' : has('metal') || has('over') ? 'cxi' : has('chip') || has('main') || has('assist') ? 'cx' : 'std';
  const b: Bey = { style, solo: has('rbit') && style !== 'uxi', parts: {} };
  const slots = slotsOf(b);
  for (const p of parts) if (slots.includes(p.kind)) b.parts[p.kind] = p.id;
  return b;
}

// ---------------------------------------------------------------------------------------------
// Names

export const norm = (s: string): string =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

const byId = new Map(PARTS.map((p) => [p.id, p]));
let custom: Part[] = [];
/** Hand-added parts join the catalog for every lookup. */
export function setCustom(list: Part[]): void {
  custom = list;
}
export const allParts = (): Part[] => (custom.length ? [...PARTS, ...custom] : PARTS);

/** Never fails: a part this version doesn't know (from a newer app) still shows up, named after its id. */
export function part(id: string): Part {
  const known = byId.get(id) ?? custom.find((p) => p.id === id);
  if (known) return known;
  const [kind, ...rest] = id.split('-');
  return { id, kind: (KINDS.some((k) => k.kind === kind) ? kind : 'blade') as Kind, name: rest.join(' ') || id };
}
export const knows = (id: string): boolean => byId.has(id) || custom.some((p) => p.id === id);

const topById = new Map(TOPS.map((t) => [t.id, t]));
export const top = (id: string): Top => topById.get(id)!;

/** "Courage Dran S 6-60V". Missing pieces are left out; nothing chosen gives ''. */
export function beyName(b: Bey): string {
  const at = (k: Kind) => (b.parts[k] ? part(b.parts[k]!) : undefined);
  const short = (p?: Part) => (p ? (p.code ?? p.name) : '');
  const front = b.style === 'std' ? at('blade')?.name : b.style === 'uxi' ? at('iblade')?.name : [at(b.style === 'cx' ? 'main' : 'metal')?.name, at('chip')?.name].filter(Boolean).join(' ');
  const mid = b.style === 'cx' || b.style === 'cxi' ? (b.style === 'cxi' ? short(at('over')) : '') + short(at('assist')) : '';
  const end = b.style === 'uxi' ? short(at('bit')) : b.solo ? short(at('rbit')) : (at('ratchet')?.name ?? '') + short(at('bit'));
  return [front, mid, end].filter(Boolean).join(' ');
}

export const isFull = (b: Bey): boolean => slotsOf(b).every((k) => b.parts[k]);
export const beyKey = (b: Bey): string => slotsOf(b).map((k) => b.parts[k] ?? '').join('+');
export const beyParts = (b: Bey): Part[] => slotsOf(b).flatMap((k) => (b.parts[k] ? [part(b.parts[k]!)] : []));

/** Weight and attack/defense/stamina added up, plus the bit's rush and burst. `partial` when a part's numbers aren't known. */
export function beySums(b: Bey): { wt: number; stats: number[]; rush?: number; burst?: number; partial: boolean } {
  const ps = beyParts(b);
  const tip = ps.find((p) => p.kind === 'bit' || p.kind === 'rbit');
  const stats = [0, 1, 2].map((i) => ps.reduce((n, p) => n + (p.stats?.[i] ?? 0), 0));
  return {
    wt: Math.round(ps.reduce((n, p) => n + (p.wt ?? 0), 0) * 10) / 10,
    stats,
    rush: tip?.rush,
    burst: tip?.burst,
    // Lock chips have no stats of their own.
    partial: ps.some((p) => p.wt === undefined || (!p.stats && p.kind !== 'chip')) || (!!tip && (tip.rush === undefined || tip.burst === undefined)),
  };
}

/** The top's type: its bit and blade often differ, so go by the blade, like the packaging does. */
export const beyType = (b: Bey): Part['type'] => {
  const p = b.parts.blade ?? b.parts.iblade ?? b.parts.main ?? b.parts.metal ?? b.parts.bit ?? b.parts.rbit;
  return p ? part(p).type : undefined;
};

// ---------------------------------------------------------------------------------------------
// Search

/** 0: no match. Higher is better: exact, then starts with, then contains. */
function score(q: string, names: string[]): number {
  let best = 0;
  for (const n of names) {
    const k = norm(n);
    if (k === q) return 3;
    if (k.startsWith(q)) best = Math.max(best, 2);
    else if (k.includes(q)) best = Math.max(best, 1);
  }
  return best;
}

/** The best other name to show: spelled with spaces, and not just the same name run together. */
export const otherName = (name: string, aka: string[] = []): string | undefined => {
  const real = aka.filter((a) => norm(a) !== norm(name));
  return real.find((a) => !/[a-z][A-Z]/.test(a)) ?? real[0];
};

export const partNames = (p: Part): string[] => [p.name, ...(p.aka ?? [])];

export function partMatches(p: Part, query: string): number {
  const q = norm(query);
  if (!q) return 1;
  return Math.max(score(q, partNames(p)), p.code && norm(p.code) === q ? 3 : 0);
}

export interface Hit {
  score: number;
  part?: Part;
  top?: Top;
  product?: Product;
}

/** Everything a search could mean: stock tops, multi-packs, and single parts. */
export function search(query: string, limit = 40): Hit[] {
  const q = norm(query);
  if (!q) return [];
  const hits: Hit[] = [];
  for (const t of TOPS) {
    const s = Math.max(score(q, [t.name, ...t.aka]), t.codes.some((c) => norm(c) === q) ? 3 : 0);
    if (s) hits.push({ score: s + 0.2, top: t });
  }
  for (const p of PRODUCTS) {
    if (p.tops.length < 2) continue;
    const s = Math.max(score(q, [p.name]), norm(p.code) === q ? 3 : 0);
    if (s) hits.push({ score: s + 0.1, product: p });
  }
  for (const p of allParts()) {
    const s = partMatches(p, query);
    if (s) hits.push({ score: s, part: p });
  }
  // A US top before a Japan-only one when they match equally well.
  const us = (h: Hit) => (h.part?.us || h.product?.us || h.top?.codes.some((c) => /^[FG]/.test(c)) ? 0.05 : 0);
  return hits.sort((a, b) => b.score + us(b) - a.score - us(a)).slice(0, limit);
}

export const productsWith = (partId: string): Product[] => PRODUCTS.filter((p) => p.tops.some((t) => top(t).parts.includes(partId)));
export const topsWith = (partId: string): Top[] => TOPS.filter((t) => t.parts.includes(partId));
/** Every part in the box, one entry per physical piece. */
export const productParts = (p: Product): string[] => p.tops.flatMap((t) => top(t).parts);
