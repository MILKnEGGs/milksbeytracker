// Quick add: turns one dictated or typed run of words into parts. "two sword drain 360 flat and a wizard rod
// 960 ball" → 2 × Sword Dran 3-60F, Wand Wizard 9-60B. Phones mishear these names and leave out commas, so
// this looks for the best-fitting set of parts across the whole text instead of splitting it up first.

import { allParts, beyFrom, beyName, isFull, kindOne, norm, part, partNames, PARTS, PRODUCTS, productParts } from './catalog';
import type { Kind, Part } from './types';

export interface Heard {
  /** The words this came from. */
  text: string;
  n: number;
  label: string;
  parts: string[];
  /** The words weren't an exact match, so it's worth a look. */
  guess?: boolean;
  /** Set when there's nothing to add. */
  problem?: string;
}

// ---------------------------------------------------------------------------------------------
// Words

interface Tok {
  raw: string;
  w: string;
  /** What separates this from the word before: nothing, a comma, or a full stop, new line or "and". */
  gap: 0 | 1 | 2;
}

const BREAKS = new Set(['and', 'plus', 'then', 'also']);
const FILLER = new Set(
  'a an the of with on my our i ive im we weve you have has had got get getting is it its there theres some um uh er like maybe might just another in to too for add want hey so extra more new now today yesterday bought found them those these that this okay ok yeah yes own'.split(' '),
);
const NUMBERS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, couple: 2, pair: 2,
};
const TENS: Record<string, number> = { fifty: 50, sixty: 60, seventy: 70, eighty: 80, fifteen: 50, sixteen: 60, seventeen: 70, eighteen: 80 };
/** How the number in front of a ratchet's height can come out: "two sixty" as "to 60". */
const FIRST: Record<string, string> = { zero: '0', oh: '0', o: '0', won: '1', to: '2', too: '2', for: '4', ate: '8', em: 'm', m: 'm' };
/** Letters written out as words. */
const LETTERS: Record<string, string> = {
  ay: 'a', be: 'b', bee: 'b', see: 'c', sea: 'c', dee: 'd', eff: 'f', gee: 'g', aitch: 'h', eye: 'i', jay: 'j', kay: 'k', el: 'l', ell: 'l', em: 'm', en: 'n',
  oh: 'o', pea: 'p', pee: 'p', cue: 'q', queue: 'q', are: 'r', ess: 's', tea: 't', tee: 't', you: 'u', vee: 'v', why: 'y', zee: 'z',
};
const KIND_WORDS: [string, Kind[]][] = [
  ['lockchip', ['chip']], ['chip', ['chip']], ['mainblade', ['main']], ['metalblade', ['metal']], ['overblade', ['over']],
  ['assistblade', ['assist']], ['assist', ['assist']], ['ratchet', ['ratchet']], ['bit', ['bit', 'rbit']], ['blade', ['blade', 'iblade']],
];
const KIND_TOKENS = new Set(['lock', 'chip', 'chips', 'main', 'metal', 'over', 'assist', 'ratchet', 'ratchets', 'bit', 'bits', 'blade', 'blades']);
/** Mishearings too far off for the general matching. */
const MISHEARD: Record<string, string> = { onewizard: 'Wand Wizard', wonwizard: 'Wand Wizard', juandwizard: 'Wand Wizard' };

function tokens(text: string): Tok[] {
  const out: Tok[] = [];
  let gap: Tok['gap'] = 0;
  const clean = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '');
  for (const [raw] of clean.matchAll(/[A-Za-z]+|\d+|\n|[,;.!?&]/g)) {
    const w = raw.toLowerCase();
    if (/[a-z0-9]/.test(w) && !BREAKS.has(w)) {
      out.push({ raw, w, gap });
      gap = 0;
    } else if (raw === '.' && (out.at(-1)?.w.length ?? 0) <= 2) continue; // "T. Rex", "3.60", "3-60 F."
    else gap = Math.max(gap, raw === ',' ? 1 : 2) as Tok['gap'];
  }
  return out;
}

const count = (w: string): number | undefined => NUMBERS[w] ?? (/^[1-9]\d?$/.test(w) ? Number(w) : undefined);

// ---------------------------------------------------------------------------------------------
// How alike two names sound

/** Roughly the consonants you hear: "knight" and "night" match, and so do "Dran" and "drain". */
export function sound(s: string): string {
  const t = s
    .replace(/ght/g, 't').replace(/ph/g, 'f').replace(/^kn/, 'n').replace(/([a-z])kn/g, '$1n').replace(/^pt/, 't').replace(/([a-z])pt/g, '$1t')
    .replace(/wr/g, 'r').replace(/ch/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/[cq]/g, 'k').replace(/x/g, 'ks').replace(/z/g, 's');
  return (/^[aeiou]/.test(t) ? 'a' : '') + t.replace(/[aeiouhwy]/g, '').replace(/(.)\1+/g, '$1');
}

function apart(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const alike = (a: string, b: string): number => 1 - apart(a, b) / Math.max(a.length, b.length, 1);

interface Name {
  p: Part;
  k: string;
  s: string;
}
const namesOf = (p: Part): Name[] => [...new Set(partNames(p).map(norm))].filter(Boolean).map((k) => ({ p, k, s: sound(k) }));
const BUILT_IN = PARTS.filter((p) => p.kind !== 'ratchet').flatMap(namesOf);
const RATCHETS = new Map(PARTS.filter((p) => p.kind === 'ratchet').map((p) => [norm(p.name), p]));

// ---------------------------------------------------------------------------------------------
// Finding the best set of parts

/** What came just before: a ratchet wants a bit next, a lock chip and main blade want an assist blade. */
type Want = '' | 'bit' | 'rbit' | 'chip' | 'main' | 'metal' | 'over' | 'assist';

interface Match {
  at: number;
  len: number;
  parts: Part[];
  score: number;
  guess?: boolean;
  /** A multi-pack. */
  pack?: string;
  problem?: string;
}

function wants(m: Match, before: Want): Want {
  if (m.pack || m.problem) return '';
  switch (m.parts.at(-1)!.kind) {
    case 'ratchet':
    case 'iblade':
      return 'bit';
    case 'chip':
      return before === 'main' ? 'assist' : before === 'metal' ? 'over' : 'chip';
    case 'main':
      return before === 'chip' ? 'assist' : 'main';
    case 'metal':
      return before === 'chip' ? 'over' : 'metal';
    case 'over':
      return 'assist';
    case 'blade':
    case 'assist':
      return 'rbit';
    default:
      return '';
  }
}

const seen = new Map<string, { n: Name; sim: number }[]>();
let seenFor = '';
const PRODUCT_CODES = new Map([...PRODUCTS].reverse().filter((p) => /\d/.test(p.code)).map((p) => [norm(p.code), p]));
const PACKS = new Map(PRODUCTS.filter((p) => p.tops.length > 1).map((p) => [norm(p.name), p]));

function finder(toks: Tok[]) {
  const custom = allParts().filter((p) => p.custom);
  const names = custom.length ? [...BUILT_IN, ...custom.filter((p) => p.kind !== 'ratchet').flatMap(namesOf)] : BUILT_IN;
  const ratchets = new Map([...RATCHETS, ...custom.filter((p) => p.kind === 'ratchet').map((p): [string, Part] => [norm(p.name), p])]);
  const coded = allParts().filter((p) => p.code);
  const byCode = (c: string, kind: Kind) => coded.find((p) => p.kind === kind && p.code!.toLowerCase() === c);
  // Remembered between calls, so each new word dictated only costs that word.
  const ids = custom.map((p) => p.id + partNames(p)).join();
  if (ids !== seenFor || seen.size > 20000) {
    seen.clear();
    seenFor = ids;
  }

  /** Names like these words, best first. */
  function similar(q: string): { n: Name; sim: number }[] {
    let r = seen.get(q);
    if (r) return r;
    const qs = sound(q);
    // "sword drans", "flats"
    const one = q.length > 3 && q.endsWith('s') ? q.slice(0, -1) : q;
    r = [];
    for (const n of names) {
      if (n.k === q || n.k === one || norm(MISHEARD[q] ?? '') === n.k) {
        r.push({ n, sim: MISHEARD[q] ? 0.95 : 1 });
        continue;
      }
      if (Math.abs(n.k.length - q.length) > Math.max(1, n.k.length * 0.35)) continue;
      const raw = Math.max(alike(q, n.k), alike(one, n.k));
      if (raw < 0.45) continue;
      r.push({ n, sim: Math.min(0.97, Math.max(raw, 0.4 * raw + 0.6 * alike(qs, n.s))) });
    }
    r.sort((a, b) => b.sim - a.sim);
    seen.set(q, r);
    return r;
  }

  /** "3-60", "360", "3:60", "three sixty", "M85". */
  function ratchet(i: number): Match | undefined {
    const at = (j: number) => (j === i || (j < toks.length && !toks[j].gap) ? toks[j]?.w : undefined);
    const make = (key: string, len: number, guess: boolean): Match | undefined => {
      const p = ratchets.get(key);
      if (!p) return;
      // "three 4-60s", but "Horn Rhino 3-80s" is the Spike bit.
      if (at(i + len) === 's' && toks[i + len].raw === 's' && (i === 0 || toks[i].gap || count(toks[i - 1].w))) len++;
      return { at: i, len, parts: [p], score: 6, guess };
    };
    const w = at(i)!;
    if (/^\d{3}$/.test(w)) return make(w, 1, false);
    const first = /^\d$/.test(w) ? w : (FIRST[w] ?? (NUMBERS[w] < 10 && w.length > 2 ? String(NUMBERS[w]) : undefined));
    if (first === undefined) return;
    let j = i + 1;
    if (['dash', 'hyphen', 'minus'].includes(at(j) ?? '')) j++;
    const t = at(j) ?? '';
    if (/^\d\d$/.test(t)) {
      // Sixty and sixteen sound the same.
      return make(first + t, j + 1 - i, false) ?? (/^1[5-8]$/.test(t) ? make(first + t[1] + '0', j + 1 - i, true) : undefined);
    }
    const ten = TENS[t.replace(/ys$|ies$/, 'y')];
    if (!ten) return;
    const five = ['five', '5'].includes(at(j + 1) ?? '') && make(first + (ten + 5), j + 2 - i, false);
    return five || make(first + ten, j + 1 - i, t.endsWith('teen'));
  }

  /** One or two letters, spelled any way a phone might: "LF", "L F", "el eff". */
  function letters(i: number, len: number): { code: string; sure: boolean } | undefined {
    let code = '';
    let sure = true;
    for (let j = i; j < i + len; j++) {
      const { raw, w } = toks[j];
      if (w.length === 1 ? w !== 'a' || raw === 'A' || j + 1 === toks.length || toks[j + 1].gap : w.length === 2 && (raw === raw.toUpperCase() || !(FILLER.has(w) || LETTERS[w]))) code += w;
      else if (LETTERS[w]) {
        code += LETTERS[w];
        sure = false;
      } else return;
    }
    return code.length <= 2 ? { code, sure } : undefined;
  }

  function matches(i: number, want: Want): Match[] {
    const out: Match[] = [];
    let most = 1;
    while (most < 6 && i + most < toks.length && !toks[i + most].gap) most++;
    const joined = (len: number) => toks.slice(i, i + len).map((t) => t.w).join('');

    const r = ratchet(i);
    if (r) out.push(r);

    // Codes on the box, and multi-packs by name.
    for (let len = 1; len <= most; len++) {
      const k = joined(len);
      if (k.length < 4) continue;
      const p = PRODUCT_CODES.get(k) ?? (k.length > 7 ? PACKS.get(k) : undefined);
      if (!p) continue;
      if (p.random && p.tops.length > 1) out.push({ at: i, len, parts: [], score: k.length + 2, pack: p.name, problem: 'Blind box: say the top you got instead' });
      else out.push({ at: i, len, parts: productParts(p).map(part), score: k.length + 2, pack: p.name });
    }

    // Letters only mean something right after a part that takes them, or beside "bit".
    const says = (j: number, word: string) => toks[j]?.w === word || toks[j]?.w === word + 's';
    for (let len = 1; len <= Math.min(2, most); len++) {
      const l = letters(i, len);
      if (!l) continue;
      const add = (parts: (Part | undefined)[], extra = 0) => {
        if (parts.every(Boolean)) out.push({ at: i, len: len + extra, parts: parts as Part[], score: (l.sure ? 3 : 2) + l.code.length / 2, guess: !l.sure });
      };
      const alone = !!toks[i].gap || i === 0 ? i + len >= toks.length || !!toks[i + len].gap : false;
      const bitWord = says(i + len, 'bit') ? 1 : 0;
      if (want === 'bit' || bitWord || says(i - 1, 'bit') || (alone && l.sure && l.code.length === 2 && toks[i].raw === toks[i].raw.toUpperCase()))
        add([byCode(l.code, 'bit') ?? byCode(l.code, 'rbit')], bitWord);
      if (want === 'rbit') add([byCode(l.code, 'rbit')]);
      for (const kind of ['over', 'assist'] as const)
        if (says(i + len, kind) && toks[i + len + 1]?.w === 'blade') add([byCode(l.code, kind)], 2);
      if (want === 'assist') add([byCode(l.code, 'assist')]);
      if (want === 'over') {
        add([byCode(l.code, 'over')]);
        if (l.code.length === 2) add([byCode(l.code[0], 'over'), byCode(l.code[1], 'assist')]);
      }
    }

    for (let len = 1; len <= Math.min(5, most); len++) {
      const words = toks.slice(i, i + len);
      const k = joined(len);
      if (k.length < 3) continue;
      const plain = (t: Tok) => !FILLER.has(t.w) && !/\d/.test(t.w) && !(t.w in NUMBERS) && !KIND_TOKENS.has(t.w);
      // A word like "main" or "two" at either end belongs to something else unless the name is spot on.
      const tidy = plain(words[0]) && plain(words[len - 1]);
      // "flame main blade", "dran chip"
      let kinds: Kind[] | undefined;
      let extra = 0;
      for (const n of [2, 1]) {
        if (kinds || len + n > most) continue;
        const said = toks.slice(i + len, i + len + n).map((t) => t.w).join('').replace(/s$/, '');
        const hit = KIND_WORDS.find(([w]) => w === said);
        if (hit) [kinds, extra] = [hit[1], n];
      }
      const fits = new Set<Kind>();
      for (const { n, sim } of similar(k)) {
        const kind = n.p.kind;
        if (fits.has(kind) || (kinds && !kinds.includes(kind))) continue;
        // Expected here, so a rougher match will do.
        const due =
          !!kinds || (want === 'bit' && (kind === 'bit' || kind === 'rbit')) || (want === 'rbit' && kind === 'rbit') || (want === 'assist' && kind === 'assist') || (want === 'over' && kind === 'over') ||
          ((want === 'main' || want === 'metal') && kind === 'chip') || (want === 'chip' && (kind === 'main' || kind === 'metal'));
        const small = n.k.length <= 5;
        if (sim < 1 && !MISHEARD[k]) {
          if (!tidy) continue;
          if (due ? sim < (small ? 0.75 : 0.68) : small || kind === 'assist' || kind === 'over' || sim < (n.k.length < 8 ? 0.8 : 0.72)) continue;
        }
        fits.add(kind);
        // An everyday word that is also a part needs a reason to be one.
        if (sim === 1 && !due && len === 1 && FILLER.has(k) && !toks[i + 1]) continue;
        out.push({ at: i, len, parts: [n.p], score: k.length * sim * sim + (due ? 1 : 0) - 0.5, guess: sim < 1 });
        if (kinds) out.push({ at: i, len: len + extra, parts: [n.p], score: k.length * sim * sim + extra * 2, guess: sim < 1 });
      }
    }
    return out;
  }

  const memo = new Map<string, { score: number; list: Match[] }>();
  function best(i: number, want: Want): { score: number; list: Match[] } {
    if (i >= toks.length) return { score: 0, list: [] };
    const key = i + want;
    const had = memo.get(key);
    if (had) return had;
    const t = toks[i];
    const w: Want = t.gap === 2 ? '' : want;
    // Passing over a word costs a little unless it's a word that never matters.
    const idle = FILLER.has(t.w) || KIND_TOKENS.has(t.w) || count(t.w) !== undefined;
    const skip = best(i + 1, idle ? w : '');
    let top = { score: skip.score - (idle ? 0 : 1), list: skip.list };
    for (const m of matches(i, w)) {
      const rest = best(i + m.len, wants(m, w));
      const score = m.score + rest.score;
      if (score > top.score) top = { score, list: [m, ...rest.list] };
    }
    memo.set(key, top);
    return top;
  }
  return best(0, '').list;
}

// ---------------------------------------------------------------------------------------------
// Putting it together

/** Where each kind sits in a top. Parts said in this order belong together. */
const ORDER: Record<Kind, number> = { blade: 1, iblade: 1, chip: 1, main: 1, metal: 1, over: 2, assist: 3, ratchet: 4, bit: 5, rbit: 5 };
const CUSTOM: Kind[] = ['chip', 'main', 'metal'];

export function hear(text: string): Heard[] {
  const toks = tokens(text.slice(0, 4000));
  const found = finder(toks);
  const used = new Set<number>();
  const starts = new Set(found.map((m) => m.at));
  for (const m of found) for (let j = m.at; j < m.at + m.len; j++) used.add(j);

  interface Group {
    from: number;
    to: number;
    n: number;
    said: boolean;
    parts: Part[];
    guess: boolean;
    pack?: string;
    problem?: string;
  }
  const groups: Group[] = [];
  for (const m of found) {
    let from = m.at;
    let to = m.at + m.len;
    let n: number | undefined;
    // "two of the 4-60s"
    let j = m.at;
    while (j > 0 && !toks[j].gap && !used.has(j - 1) && (FILLER.has(toks[j - 1].w) || KIND_TOKENS.has(toks[j - 1].w))) j--;
    if (j > 0 && !toks[j].gap && !used.has(j - 1) && count(toks[j - 1].w)) {
      n = count(toks[j - 1].w);
      from = j - 1;
      used.add(from);
    }
    // "x2", "times two"
    let after: number | undefined;
    if (toks[to] && !toks[to].gap && ['x', 'times'].includes(toks[to].w) && toks[to + 1] && !starts.has(to + 1) && count(toks[to + 1].w)) {
      after = count(toks[to + 1].w);
      used.add(to).add(to + 1);
      to += 2;
    }

    const g = groups.at(-1);
    const gap = Math.max(0, ...toks.slice(g?.to ?? 0, from + 1).map((t) => t.gap));
    const between = g ? toks.slice(g.to, from).every((t) => FILLER.has(t.w) || KIND_TOKENS.has(t.w)) : false;
    const kind = m.parts[0]?.kind;
    const last = g?.parts.at(-1)?.kind;
    const follows =
      !!g && !!kind && !!last && !g.pack && !m.pack && n === undefined && between && gap < (g.said ? 1 : 2) &&
      (ORDER[kind] > ORDER[last]
        ? // A one-piece blade has no ratchet, and only a custom top takes the extra blades.
          !(g.parts[0].kind === 'iblade' && kind !== 'bit') && !((kind === 'over' || kind === 'assist') && !CUSTOM.includes(g.parts[0].kind)) && ORDER[g.parts[0].kind] === 1
        : g.parts.length === 1 && CUSTOM.includes(kind) && CUSTOM.includes(last) && (kind === 'chip') !== (last === 'chip'));
    if (follows) {
      g.parts.push(...m.parts);
      g.to = to;
      g.guess ||= !!m.guess;
      if (after) [g.n, g.said] = [after, true];
    } else groups.push({ from, to, n: after ?? n ?? 1, said: !!(after ?? n), parts: [...m.parts], guess: !!m.guess, pack: m.pack, problem: m.problem });
  }

  const words = (a: number, b: number) => toks.slice(a, b).map((t, i) => (i && /^\d+$/.test(t.w) && /^[\dm]$/.test(toks[a + i - 1].w) ? '-' : i ? ' ' : '') + t.raw).join('');
  const out: { at: number; h: Heard }[] = groups.map((g) => {
    const bey = beyFrom(g.parts);
    const label = g.pack ?? (g.parts.length === 1 ? `${g.parts[0].name} ${kindOne(g.parts[0].kind)}` : isFull(bey) ? beyName(bey) : g.parts.map((p) => p.name).join(' + '));
    return { at: g.from, h: { text: words(g.from, g.to), n: g.n, label, parts: g.parts.map((p) => p.id), ...(g.guess ? { guess: true } : {}), ...(g.problem ? { problem: g.problem } : {}) } };
  });
  // Anything not understood is shown too, so nothing goes missing quietly.
  for (let i = 0; i < toks.length; i++) {
    const lost = (j: number) => j < toks.length && !used.has(j) && !FILLER.has(toks[j].w) && !KIND_TOKENS.has(toks[j].w) && count(toks[j].w) === undefined;
    if (!lost(i)) continue;
    let j = i + 1;
    while (lost(j) && !toks[j].gap) j++;
    out.push({ at: i, h: { text: words(i, j), n: 1, label: words(i, j), parts: [], problem: 'Not sure what this is' } });
    i = j - 1;
  }
  return out.sort((a, b) => a.at - b.at).map((x) => x.h);
}
