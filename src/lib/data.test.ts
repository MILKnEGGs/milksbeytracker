import { describe, expect, it } from 'vitest';
import { beyKey, beyName, beySums, isFull, newBey, PARTS, part, PRODUCTS, search, slotsOf, TOPS, top, beyFrom } from './catalog';
import { addCopies, backupJson, completion, free, matchScore, newData, newDeck, normalize, owned, parseBackup, randomBey, records, removeOne, repeats, uses, whatToBuy } from './data';
import { safeName } from './files';
import { adoptCustom, deckText, csv, decode, encode, mergeParts, readBey, readLine, readList, shareDeck, shareParts, unknown, type Shared } from './share';
import type { Battle, Bey, Finish } from './types';

const names = (ids: string[]) => ids.map((i) => part(i).name);
const bey = (s: string): Bey => readBey(s)!;

describe('catalog', () => {
  it('has unique ids and no dangling references', () => {
    expect(new Set(PARTS.map((p) => p.id)).size).toBe(PARTS.length);
    expect(new Set(TOPS.map((t) => t.id)).size).toBe(TOPS.length);
    const ids = new Set(PARTS.map((p) => p.id));
    for (const t of TOPS) for (const p of t.parts) expect(ids.has(p), p).toBe(true);
    for (const p of PRODUCTS) for (const t of p.tops) expect(top(t), p.code).toBeTruthy();
  });
  it('builds a complete top of the right system from every stock top', () => {
    for (const t of TOPS) {
      const b = beyFrom(t.parts.map(part));
      expect(isFull(b), t.name).toBe(true);
      expect(slotsOf(b).length, t.name).toBe(t.parts.length);
      expect(beyName(b)).toBe(t.name);
    }
  });
  it('finds tops by US name, Japanese name and either product code', () => {
    for (const q of ['Sword Dran 3-60F', 'DranSword 3-60F', 'dran sword 3-60f', 'BX-01', 'F9580']) expect(search(q)[0].top?.name, q).toBe('Sword Dran 3-60F');
    expect(search('wizard rod').some((h) => h.part?.name === 'Wand Wizard')).toBe(true);
    expect(search('LF')[0].part?.name).toBe('Low Flat');
  });
  it('adds up weight and says when a number is missing', () => {
    expect(beySums(bey('Sword Dran 3-60F'))).toEqual({ wt: 43.7, stats: [110, 49, 36], rush: 35, burst: 80, partial: false });
    // Rush and burst come from the bit alone, so a top without one has neither.
    expect(beySums({ ...newBey(), parts: { blade: 'blade-sword-dran' } }).rush).toBeUndefined();
    for (const p of PARTS) if (p.kind === 'bit' || p.kind === 'rbit') expect([p.rush, p.burst], p.name).toEqual([expect.any(Number), expect.any(Number)]);
    expect(beySums(bey('Sword Dran 3-60N')).partial).toBe(true);
  });
});

describe('copies and decks', () => {
  it('lets a deck use as many copies as I own and no more', () => {
    const d = newData();
    addCopies(d, ['ratchet-4-60', 'ratchet-4-60']);
    const deck = newDeck('A');
    deck.beys.forEach((b) => (b.parts.ratchet = 'ratchet-4-60'));
    d.decks.push(deck);
    expect(uses(d).get('ratchet-4-60')!.map((u) => u.ok)).toEqual([true, true, false]);
    expect(free(d).get('ratchet-4-60')).toBe(0);
    expect(repeats(deck).map((p) => p.name)).toEqual(['4-60']);
  });
  it('reserves parts across decks, earlier decks first', () => {
    const d = newData();
    addCopies(d, ['bit-ball']);
    for (const n of ['A', 'B']) {
      const k = newDeck(n);
      k.beys[0].parts.bit = 'bit-ball';
      d.decks.push(k);
    }
    expect(uses(d).get('bit-ball')!.map((u) => [u.deck.name, u.ok])).toEqual([['A', true], ['B', false]]);
  });
  it('gives up a plain copy before one with details, and clears wishes when a part arrives', () => {
    const d = newData();
    d.wish = [{ part: 'bit-ball', note: '', at: 1 }];
    addCopies(d, ['bit-ball'], { maker: 'Hasbro', note: 'red' });
    addCopies(d, ['bit-ball']);
    expect(d.wish).toEqual([]);
    expect(removeOne(d, 'bit-ball')!.note).toBe('');
    expect(removeOne(d, 'bit-ball')!.note).toBe('red');
    expect(removeOne(d, 'bit-ball')).toBeUndefined();
  });
  it('counts Japan-only parts I own toward US completion', () => {
    const d = newData();
    const before = completion(d, 'blade', true);
    addCopies(d, ['blade-luster-dragoon']);
    expect(completion(d, 'blade', true)).toEqual({ have: 1, of: before.of + 1 });
  });
});

describe('random', () => {
  it('only uses parts that are there, and uses them up', () => {
    const d = newData();
    for (const t of TOPS.slice(0, 60)) addCopies(d, t.parts);
    const pool = owned(d);
    const total = [...pool.values()].reduce((a, b) => a + b, 0);
    for (let i = 0; i < 40; i++) {
      const b = randomBey(pool)!;
      expect(isFull(b)).toBe(true);
    }
    expect([...pool.values()].every((n) => n >= 0)).toBe(true);
    expect([...pool.values()].reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(total - 80);
    expect(randomBey(new Map([['blade-sword-dran', 1]]))).toBeUndefined();
  });
});

describe('buying', () => {
  it('ranks US products by how many wanted parts they have', () => {
    const d = newData();
    addCopies(d, ['bit-point']);
    d.wish = ['blade-yell-kong', 'bit-gear-ball'].map((p) => ({ part: p, note: '', at: 1 }));
    const [best] = whatToBuy(d);
    expect(best.wanted.length).toBe(2);
    expect(best.product.us).toBe(true);
    expect(whatToBuy(d).every((b) => b.wanted.length > 0 && b.product.us)).toBe(true);
  });
});

describe('battles', () => {
  const fight = (a: string, b: string, win: Battle['win'], how?: Finish): Battle => ({ id: a + b + win + how, at: 1, match: 'm', a: { who: 'Sam', bey: bey(a) }, b: { who: 'Alex', bey: bey(b) }, win, how });
  it('scores finishes and keeps records', () => {
    const d = newData();
    d.battles = [fight('Sword Dran 3-60F', 'Wand Wizard 5-70DB', 'b', 'spin'), fight('Sword Dran 3-60F', 'Wand Wizard 5-70DB', 'a', 'xtreme'), fight('Sword Dran 3-60F', 'Wand Wizard 5-70DB', 'b', 'burst'), fight('Sword Dran 3-60F', 'Wand Wizard 5-70DB', 'draw')];
    expect(matchScore(d, 'm')).toEqual({ a: 3, b: 3, n: 4 });
    const [first] = records(d.battles, 'combo');
    expect([first.label, first.w, first.l, first.d]).toEqual(['Wand Wizard 5-70DB', 2, 1, 1]);
    expect(records(d.battles, 'player').map((r) => r.label)).toEqual(['Alex', 'Sam']);
    expect(records(d.battles, 'part').find((r) => r.key === 'bit-flat')!.how).toEqual({ xtreme: 1 });
  });
});

describe('sharing', () => {
  it('round-trips a deck, and survives being buried in a message', async () => {
    const deck = newDeck('Tournament é 🌀');
    deck.beys = [bey('Courage Dran S 6-60V'), bey('Armor Knight GV 8-70UN'), bey('Rocket Griffon H')];
    const back = (await decode(`look!\n${await encode(shareDeck(deck))}\nsent from my phone`)) as Extract<Shared, { t: 'deck' }>;
    expect(back.deck.name).toBe(deck.name);
    expect(back.deck.beys.map(beyKey)).toEqual(deck.beys.map(beyKey));
    expect(back.deck.id).not.toBe(deck.id);
  });
  it('explains a damaged code', async () => {
    const code = await encode(shareDeck(newDeck('x')));
    // A long description survives the trip, even one that has another code in it.
    const long = { ...newDeck('Club: night/1'), note: `Lead with top 1.\n\nThen “top 2” 🌀\n${code}` };
    const got = (await decode(`${deckText(long)}\n\npaste this:\n${await encode(shareDeck(long))}`)) as Extract<Shared, { t: 'deck' }>;
    expect([got.deck.name, got.deck.note]).toEqual([long.name, long.note]);
    expect(got.deck.id).not.toBe(long.id);
    expect([safeName(long.name), safeName('..'), safeName('???')]).toEqual(['Club night 1', 'deck', 'deck']);
    await expect(decode(code.slice(0, 30))).rejects.toThrow(/cut off/);
    await expect(decode('hello')).rejects.toThrow(/no Bey Tracker code/);
  });
  it('merges the same pile without doubling it, or adds a second pile on top', async () => {
    const a = newData();
    const b = newData();
    addCopies(a, ['bit-ball', 'bit-ball', 'bit-flat']);
    addCopies(b, ['bit-ball', 'bit-rush']);
    addCopies(b, ['bit-ball', 'bit-ball'], { maker: 'Takara Tomy', note: 'blue' });
    const s = (await decode(await encode(shareParts(b.copies)))) as Extract<Shared, { t: 'parts' }>;
    expect(mergeParts(a, s.rows, 'same')).toBe(2);
    expect(owned(a).get('bit-ball')).toBe(3);
    expect(a.copies.filter((c) => c.note === 'blue').length).toBe(1);
    expect(mergeParts(a, s.rows, 'same')).toBe(0);
    expect(mergeParts(a, s.rows, 'add')).toBe(4);
    expect(owned(a).get('bit-ball')).toBe(6);
  });
  it('carries hand-added parts, matching ones I already have by name', () => {
    const d = newData();
    const to = adoptCustom(d, [
      { id: 'blade-x1', kind: 'blade', name: 'Dran Sword', custom: true },
      { id: 'blade-x2', kind: 'blade', name: 'Brand New', custom: true },
    ]);
    expect(to('blade-x1')).toBe('blade-sword-dran');
    expect(to('blade-x2')).toBe('blade-x2');
    expect(d.custom.length).toBe(1);
    expect(unknown(['blade-nope', 'bit-ball'], [])).toBe(1);
  });
  it('backs up everything and refuses other files', () => {
    const d = newData();
    addCopies(d, ['bit-ball'], { maker: 'Hasbro' });
    d.decks.push(newDeck('A'));
    expect(parseBackup(backupJson(d))).toEqual(d);
    expect(() => parseBackup('{"a":1}')).toThrow();
    expect(() => parseBackup('nope')).toThrow();
    expect(normalize({ copies: [null, { part: 3 }], decks: [{}], battles: [{ win: 'x' }] }).decks[0].beys.length).toBe(3);
  });
  it('writes a CSV a spreadsheet will not mangle', () => {
    const d = newData();
    addCopies(d, ['ratchet-3-60'], { note: '=1+1, "red"' });
    expect(csv(d)).toContain(`Ratchet 3-60,,,1,,"'=1+1, ""red""",`);
  });
});

describe('pasted lists', () => {
  it('reads tops, codes, parts and quantities in either naming', () => {
    const read = (s: string) => {
      const l = readLine(s)!;
      return [l.n, ...names(l.parts)];
    };
    expect(read('Sword Dran 3-60F x2')).toEqual([2, 'Sword Dran', '3-60', 'Flat']);
    expect(read('2x DranSword 3-60F')).toEqual([2, 'Sword Dran', '3-60', 'Flat']);
    expect(read('- G0198')).toEqual([1, 'Yell Kong', '3-60', 'Gear Ball', 'Helm Knight', '5-80', 'Taper']);
    expect(read('3-60 ratchet x3')).toEqual([3, '3-60']);
    expect(read('3-60')).toEqual([1, '3-60']);
    expect(read('Low Flat (2)')).toEqual([2, 'Low Flat']);
    expect(read('GF bit')).toEqual([1, 'Gear Flat']);
    expect(read('Hells lock chip')).toEqual([1, 'Incendio']);
    expect(read('1. Crimson Garuda')).toEqual([1, 'Scarlet Garuda']);
  });
  it('reads mixed tops of every system', () => {
    expect(names(readLine('Wizard Rod 9-60 Ball')!.parts)).toEqual(['Wand Wizard', '9-60', 'Ball']);
    expect(beyName(bey('DranBraveS6-60V'))).toBe('Courage Dran S 6-60V');
    expect(beyName(bey('Dran Brave Wheel 9-60GF'))).toBe('Courage Dran W 9-60GF');
    expect(beyName(bey('BahamutBlitz BK1-50I'))).toBe('Blitz Bahamut BK 1-50I');
    expect(beyName(bey('Bullet Griffon LF'))).toBe('Rocket Griffon LF');
    expect(beyName(bey('Soar Phoenix Tr'))).toBe('Soar Phoenix Tr');
    expect(beyName(bey('Golem Rock M-85HN'))).toBe('Rock Golem M-85HN');
  });
  it('flags blind boxes and typos, and skips blank lines', () => {
    const out = readList('BX-14\n\nSwrd Drn\n   ');
    expect(out.length).toBe(2);
    expect(out[0].problem).toMatch(/Blind box/);
    expect(out[1].problem).toMatch(/Not found/);
  });
  it('reads back every stock name it writes', () => {
    for (const t of TOPS) for (const n of [t.name, ...t.aka]) expect(readLine(n)?.parts, n).toEqual(t.parts);
  });
});

it('starts empty tops empty', () => {
  expect(beyName(newBey())).toBe('');
});
