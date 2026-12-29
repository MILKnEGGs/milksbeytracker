// Getting things in and out: MBT: share codes, readable text, pasted lists and CSV.

import { allParts, beyFrom, beyName, beyParts, kindOne, knows, norm, otherName, part, partNames, PRODUCTS, TOPS, top } from './catalog';
import { addCopies, cleanBey, cleanDeck, cleanPart, owned, uid } from './data';
import type { Bey, Combo, Copy, Data, Deck, Kind, Maker, Part } from './types';

// ---------------------------------------------------------------------------------------------
// Codes: "MBT:" + base64url of deflated JSON, so a whole collection still fits in a text message.

/** Part id, how many, maker, note. */
type Row = [string, number, string, string];
export type Shared =
  | { t: 'deck'; deck: Deck; c: Part[] }
  | { t: 'parts'; rows: Row[]; c: Part[] }
  | { t: 'wish'; parts: string[]; c: Part[] }
  | { t: 'combos'; combos: Combo[]; c: Part[] };

async function pipe(bytes: Uint8Array, by: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(by as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function encode(s: Shared): Promise<string> {
  const bytes = await pipe(new TextEncoder().encode(JSON.stringify(s)), new CompressionStream('deflate-raw'));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return 'MBT:' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export const hasCode = (text: string): boolean => /MBT:\s*[\w-]{8,}/.test(text);

/** Reads the last code in a pasted message, since a deck's own description comes before its code. Throws a readable error when it's damaged. */
export async function decode(text: string): Promise<Shared> {
  const m = [...text.matchAll(/MBT:\s*([\w-]{8,})/g)].at(-1);
  if (!m) throw new Error("There's no Bey Tracker code in that text.");
  let x: any;
  try {
    const bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
    x = JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(bin, (c) => c.charCodeAt(0)), new DecompressionStream('deflate-raw'))));
  } catch {
    throw new Error("That code is cut off or damaged. Copy the whole message and try again.");
  }
  const c = (Array.isArray(x?.c) ? x.c : []).flatMap((p: unknown) => cleanPart(p) ?? []);
  if (x?.t === 'deck' && x.deck) return { t: 'deck', deck: { ...cleanDeck(x.deck), id: uid() }, c };
  if (x?.t === 'parts' && Array.isArray(x.rows))
    return {
      t: 'parts',
      c,
      rows: x.rows
        .filter((r: any) => Array.isArray(r) && typeof r[0] === 'string' && r[1] > 0)
        .map((r: any): Row => [r[0], Math.min(999, Math.floor(r[1])), String(r[2] ?? ''), String(r[3] ?? '')]),
    };
  if (x?.t === 'wish' && Array.isArray(x.parts)) return { t: 'wish', c, parts: x.parts.filter((p: unknown) => typeof p === 'string') };
  if (x?.t === 'combos' && Array.isArray(x.combos))
    return { t: 'combos', c, combos: x.combos.map((k: any) => ({ id: uid(), name: String(k?.name ?? ''), note: String(k?.note ?? ''), bey: cleanBey(k?.bey), at: Date.now() })) };
  throw new Error('That code came from a newer version of the app. Update this one and try again.');
}

const customIn = (ids: string[]): Part[] => [...new Set(ids)].map(part).filter((p) => p.custom);
const beyIds = (b: Bey): string[] => beyParts(b).map((p) => p.id);

export const shareDeck = (deck: Deck): Shared => ({ t: 'deck', deck, c: customIn(deck.beys.flatMap(beyIds)) });
export const shareWish = (d: Data): Shared => ({ t: 'wish', parts: d.wish.map((w) => w.part), c: customIn(d.wish.map((w) => w.part)) });
export const shareCombos = (combos: Combo[]): Shared => ({ t: 'combos', combos, c: customIn(combos.flatMap((k) => beyIds(k.bey))) });

export function shareParts(copies: Copy[]): Shared {
  const rows = new Map<string, Row>();
  for (const c of copies) {
    const k = [c.part, c.maker, c.note].join('\n');
    const r = rows.get(k);
    if (r) r[1]++;
    else rows.set(k, [c.part, 1, c.maker, c.note]);
  }
  return { t: 'parts', rows: [...rows.values()], c: customIn(copies.map((c) => c.part)) };
}

/** Adds the sender's hand-made parts, reusing mine when kind and name match. Returns how their ids map to mine. */
export function adoptCustom(d: Data, theirs: Part[]): (id: string) => string {
  const map = new Map<string, string>();
  for (const p of theirs) {
    if (d.custom.some((m) => m.id === p.id)) continue;
    const same = allParts().find((m) => m.kind === p.kind && partNames(m).some((n) => norm(n) === norm(p.name)));
    if (same) map.set(p.id, same.id);
    else d.custom.push(p);
  }
  return (id) => map.get(id) ?? id;
}

export const mapBey = (b: Bey, to: (id: string) => string): Bey => ({
  ...b,
  parts: Object.fromEntries(Object.entries(b.parts).map(([k, id]) => [k, to(id)])),
});

/**
 * "same": both phones track the same pile, so keep the higher count of each part.
 * "add": it's someone else's pile, so everything is added on top.
 */
export function mergeParts(d: Data, rows: Row[], how: 'same' | 'add'): number {
  const have = owned(d);
  const mine = new Map<string, number>();
  for (const c of d.copies) {
    const k = [c.part, c.maker, c.note].join('\n');
    mine.set(k, (mine.get(k) ?? 0) + 1);
  }
  const room = new Map<string, number>();
  for (const [id, n] of rows) room.set(id, (room.get(id) ?? 0) + n);
  let added = 0;
  if (how === 'same') for (const [id, n] of room) room.set(id, Math.max(0, n - (have.get(id) ?? 0)));
  // Copies I don't have in that maker and color first, so the right ones are carried over.
  const extra = rows.map((r) => ({ r, fresh: Math.max(0, r[1] - (mine.get([r[0], r[2], r[3]].join('\n')) ?? 0)) })).sort((a, b) => b.fresh - a.fresh);
  for (const { r } of extra) {
    const n = Math.min(r[1], room.get(r[0]) ?? 0);
    room.set(r[0], (room.get(r[0]) ?? 0) - n);
    const maker = (r[2] === 'Hasbro' || r[2] === 'Takara Tomy' ? r[2] : '') as Maker;
    addCopies(d, Array(n).fill(r[0]), { maker, note: r[3] });
    added += n;
  }
  return added;
}

export const unknown = (ids: string[], c: Part[]): number => new Set(ids.filter((id) => !knows(id) && !c.some((p) => p.id === id))).size;

// ---------------------------------------------------------------------------------------------
// Text people can read

export const deckText = (deck: Deck): string => [deck.name, ...deck.beys.map((b, i) => `${i + 1}. ${beyName(b) || '(empty)'}`), ...(deck.note.trim() ? ['', deck.note.trim()] : [])].join('\n');

const csvCell = (s: string | number): string => (/[",\n]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : String(s));

export function csv(d: Data): string {
  const rows = (shareParts(d.copies) as Extract<Shared, { t: 'parts' }>).rows
    .map(([id, n, m, note]) => ({ p: part(id), n, m, note }))
    .sort((a, b) => a.p.kind.localeCompare(b.p.kind) || a.p.name.localeCompare(b.p.name, 'en', { numeric: true }));
  const out: (string | number)[][] = [['Part type', 'Name', 'Japanese name', 'Code', 'Quantity', 'Maker', 'Color / note', 'Type', 'Weight (g)']];
  for (const { p, n, m, note } of rows)
    // Spreadsheets turn 3-60 into a date and run cells that start with = + - @.
    out.push([kindOne(p.kind), p.kind === 'ratchet' ? `Ratchet ${p.name}` : p.name, otherName(p.name, p.aka) ?? '', p.code ?? '', n, m, /^[=+\-@]/.test(note) ? "'" + note : note, p.type ?? '', p.wt ?? '']);
  return '\ufeff' + out.map((r) => r.map(csvCell).join(',')).join('\r\n');
}

// ---------------------------------------------------------------------------------------------
// Pasted lists: one thing per line, in US or Japanese names, stock tops or loose parts

export interface Line {
  text: string;
  n: number;
  /** What it turned out to be. */
  label: string;
  parts: string[];
  /** Set when nothing matched, or a blind box needs a specific top. */
  problem?: string;
}

const KIND_WORDS: [RegExp, Kind[]][] = [
  [/\b(lock ?)?chips?\b/i, ['chip']],
  [/\bmain blades?\b/i, ['main']],
  [/\bmetal blades?\b/i, ['metal']],
  [/\bover blades?\b/i, ['over']],
  [/\bassist( blades?)?\b/i, ['assist']],
  [/\bratchets?\b/i, ['ratchet']],
  [/\bbits?\b/i, ['bit', 'rbit']],
  [/\bblades?\b/i, ['blade', 'iblade']],
];

const byName = (q: string, kinds?: Kind[]): Part | undefined => {
  const k = norm(q);
  if (!k) return;
  return allParts().find((p) => (!kinds || kinds.includes(p.kind)) && partNames(p).some((n) => norm(n) === k));
};
const byCode = (q: string, kind: Kind): Part | undefined => allParts().find((p) => p.kind === kind && p.code?.toLowerCase() === q.toLowerCase());
const either = (q: string, kind: Kind) => byCode(q.trim(), kind) ?? byName(q, [kind]);

/** "Courage Dran S", "DranBraveS": main (or metal) blade and lock chip in either order, then the letters. */
function customTop(head: string): Part[] | undefined {
  const h = norm(head);
  const all = allParts();
  const chips = all.filter((p) => p.kind === 'chip');
  for (const m of all.filter((p) => p.kind === 'main' || p.kind === 'metal'))
    for (const mn of partNames(m).map(norm)) {
      if (!h.includes(mn)) continue;
      for (const c of chips)
        for (const cn of partNames(c).map(norm)) {
          const start = [mn + cn, cn + mn].find((s) => h.startsWith(s));
          if (!start) continue;
          const rest = h.slice(start.length);
          if (m.kind === 'main') {
            const a = either(rest, 'assist');
            if (a) return [c, m, a];
          } else
            for (let i = 1; i < rest.length; i++) {
              const o = either(rest.slice(0, i), 'over');
              const a = either(rest.slice(i), 'assist');
              if (o && a) return [c, m, o, a];
            }
        }
    }
}

/** Any top, stock or not: "Sword Dran 4-60LF", "WizardRod 9-60 Ball", "Rocket Griffon H". */
export function readBey(text: string): Bey | undefined {
  const m = text.match(/^(.*?)\s*([0-9M]-\d{2})\s*(.+)$/i);
  if (m) {
    const ratchet = byName(m[2], ['ratchet']);
    const bit = either(m[3], 'bit');
    // "S6-60V": the assist letter can sit right against the ratchet.
    const head = byName(m[1], ['blade']);
    const front = head ? [head] : customTop(m[1]);
    if (ratchet && bit && front) return beyFrom([...front, ratchet, bit]);
    return;
  }
  const s = text.match(/^(.*\S)\s*(Op|Tr|Operate|Turbo)$/i);
  if (s) {
    const rbit = either(s[2], 'rbit')!;
    const head = byName(s[1], ['blade']);
    const front = head ? [head] : customTop(s[1]);
    if (front) return beyFrom([...front, rbit]);
  }
  // A blade with a built-in ratchet: everything after its name is the bit.
  for (const p of allParts()) {
    if (p.kind !== 'iblade') continue;
    for (const n of partNames(p)) {
      if (!text.toLowerCase().startsWith(n.toLowerCase() + ' ')) continue;
      const bit = either(text.slice(n.length), 'bit');
      if (bit) return beyFrom([p, bit]);
    }
  }
}

export function readLine(text: string): Line | undefined {
  let s = text.replace(/^[\s*•\-–—]+(?!\d)/, '').replace(/^\d+[.)]\s+/, '').trim();
  if (!s) return;
  let n = 1;
  const lead = s.match(/^(\d{1,3})\s*[x×]\s*(?=\D)/i) ?? s.match(/^(\d{1,3})\s+(?=[A-Za-z])/);
  const trail = s.match(/\s*(?:[x×]\s*(\d{1,3})|\((\d{1,3})\)|:\s*(\d{1,3})|,\s*(\d{1,3}))$/i);
  if (lead) {
    n = Number(lead[1]);
    s = s.slice(lead[0].length);
  } else if (trail && trail.index! > 0) {
    n = Number(trail[1] ?? trail[2] ?? trail[3] ?? trail[4]);
    s = s.slice(0, trail.index);
  }
  n = Math.max(1, n);
  s = s.trim();
  const line = (label: string, parts: string[]): Line => ({ text, n, label, parts });
  const k = norm(s);
  if (!k) return;

  const t = TOPS.find((x) => [x.name, ...x.aka].some((a) => norm(a) === k));
  if (t) return line(t.name, t.parts);

  const p = PRODUCTS.find((x) => norm(x.code) === k) ?? PRODUCTS.find((x) => norm(x.name) === k);
  if (p?.random && p.tops.length > 1) return { ...line(p.name, []), problem: 'Blind box: type the top you got instead' };
  if (p) return line(p.name, p.tops.flatMap((id) => top(id).parts));

  for (const [word, kinds] of KIND_WORDS) {
    if (!word.test(s)) continue;
    const bare = s.replace(word, '').trim();
    const hit = byName(bare, kinds) ?? kinds.map((x) => byCode(bare, x)).find(Boolean);
    if (hit) return line(`${hit.name} ${kindOne(hit.kind)}`, [hit.id]);
  }
  const single = byName(s);
  if (single) return line(`${single.name} ${kindOne(single.kind)}`, [single.id]);

  const b = readBey(s);
  if (b) return line(beyName(b), beyIds(b));

  const bit = /^[A-Za-z]{1,2}$/.test(s) && (byCode(s, 'bit') ?? byCode(s, 'rbit'));
  if (bit) return line(`${bit.name} ${kindOne(bit.kind)}`, [bit.id]);
  return { ...line(s, []), problem: 'Not found. Check the spelling, or add it by hand' };
}

export const readList = (text: string): Line[] => text.split(/\r?\n/).flatMap((l) => readLine(l) ?? []);
