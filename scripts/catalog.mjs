// Builds src/data/catalog.json: every Beyblade X part, stock top and product, with US names first and
// Japanese names as aliases. Facts come from the Beyblade Wiki (beyblade.fandom.com, CC BY-SA).
//
//   npm.cmd run catalog
//
// Run it when new tops come out, look over the summary it prints, then commit the new catalog.json.
// Part ids never change once published (saved collections point at them): a part keeps its old id
// whenever any of its names match a part already in catalog.json.

import fs from 'node:fs';

const OUT = new URL('../src/data/catalog.json', import.meta.url);
const API = 'https://beyblade.fandom.com/api.php?format=json&action=query&';

// ---------------------------------------------------------------- hand-kept corrections

/** US names the wiki doesn't mark as such. Key: kind + ':' + any name of the part. */
const US_NAMES = {
  'blade:StormPegasis': 'Storm Pegasus',
};
/** Other spellings people use, for search and pasted lists. */
const EXTRA_NAMES = {
  'chip:Valkyrie': 'Valkerion',
  'bit:Disk Ball': 'Disc Ball',
  'bit:Disk Spike': 'Disc Spike',
};
/** Same mold as another blade under a different name and sticker. Kept as its own blade. */
const RESKINS = ['Quetzalcoatlus', 'Mosasaurus', 'T. Rex', 'Spinosaurus', 'Snowtrooper'];
const RESKIN_OF = { MaguroEdge: 'SharkEdge', StrikeHawk: 'WizardArrow', 'StoneMont Blanc': 'KnightShield', 'Very BerryBomb': 'WyvernGale' };

// ---------------------------------------------------------------- wiki helpers

const get = async (q) => {
  const r = await fetch(API + q);
  if (!r.ok) throw new Error(`Wiki answered ${r.status} for ${q.slice(0, 120)}`);
  return r.json();
};

async function listAll(query, key) {
  const out = [];
  let more = '';
  do {
    const j = await get(query + more);
    out.push(...j.query[key].map((x) => x.title));
    more = j.continue ? '&' + new URLSearchParams(j.continue) : '';
  } while (more);
  return out;
}
const category = (c) => listAll(`list=categorymembers&cmlimit=500&cmnamespace=0&cmtitle=${encodeURIComponent('Category:' + c)}`, 'categorymembers');
const prefixed = (p) => listAll(`list=allpages&aplimit=500&apprefix=${encodeURIComponent(p)}`, 'allpages');

/** Page texts by title, plus a map of redirects (from → to). */
async function pages(titles) {
  const text = {};
  const redirect = {};
  for (let i = 0; i < titles.length; i += 50) {
    const j = await get('redirects=1&prop=revisions&rvprop=content&titles=' + encodeURIComponent(titles.slice(i, i + 50).join('|')));
    for (const r of [...(j.query.normalized ?? []), ...(j.query.redirects ?? [])]) redirect[r.from] = r.to;
    for (const p of Object.values(j.query.pages)) if (p.revisions) text[p.title] = p.revisions[0]['*'].replace(/<!--[\s\S]*?-->/g, '');
  }
  return { text, redirect };
}

const plain = (s) => s.replace(/<ref[\s\S]*?(<\/ref>|\/>)/g, '').replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1').replace(/'''?/g, '').trim();
const field = (w, k) => plain(w.match(new RegExp(`^[ \\t]*\\|[ \\t]*${k}[ \\t]*=[ \\t]*(.*)$`, 'm'))?.[1] ?? '');
const lines = (s) => s.split(/<br\s*\/?>/).map((x) => x.trim()).filter(Boolean);
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
/** DranSword → Dran Sword. Leaves "L-Drago" and "XCalibur"-style capitals alone. */
const spaced = (s) => s.replace(/([a-z])([A-Z])/g, '$1 $2');
const slug = (s) => spaced(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const uniq = (a) => [...new Set(a.filter(Boolean))];
const num = (s) => { const m = s.match(/^\d+(\.\d+)?/); return m ? Number(m[0]) : undefined; };
const codesOf = (s) => uniq([...s.matchAll(/\b([FG]\d{4}|[BUC]X-\d{2})\b/g)].map((m) => m[1])).filter((c) => !c.endsWith('-00'));
const isUS = (c) => /^[FG]/.test(c);

// ---------------------------------------------------------------- parts

const KINDS = [
  ['blade', 'Blade - '],
  ['iblade', 'Ratchet-Integrated Blade - '],
  ['chip', 'Lock Chip - '],
  ['main', 'Main Blade - '],
  ['metal', 'Metal Blade - '],
  ['over', 'Over Blade - '],
  ['assist', 'Assist Blade - '],
  ['ratchet', 'Ratchet - '],
  ['rbit', 'Ratchet-Integrated Bit - '],
  ['bit', 'Bit - '],
];

const parts = [];
const find = (kind, name) => parts.find((p) => p.kind === kind && p.keys.has(norm(name)));
function name(p, ...names) {
  for (const n of names) if (n) { p.names.push(n); p.keys.add(norm(n)); }
}

/** The mold on sale now: the last weight listed that isn't a special "Version 2.0" one. */
function weight(w) {
  const all = lines(field(w, 'Weight')).filter((x) => /^\d/.test(x) && !/V2|2\.0/.test(x));
  const combined = all.find((x) => /combined/.test(x));
  return num(combined ?? all.at(-1) ?? '');
}

for (const [kind, prefix] of KINDS) {
  const { text, redirect } = await pages(await prefixed(prefix));
  for (const [title, w] of Object.entries(text)) {
    if (!title.startsWith(prefix) || !/Part Infobox/.test(w) || !/Beyblade X/.test(field(w, 'Series'))) continue;
    const own = title.slice(prefix.length);
    const p = { kind, names: [], keys: new Set(), us: '', w };
    name(p, own);
    for (const a of lines(field(w, 'AKA'))) {
      const m = a.match(/^(.+?) \((Hasbro|Takara Tomy)\)$/);
      if (m) name(p, m[1]);
      if (m?.[2] === 'Hasbro') p.us = m[1];
      else if (m) p.us ||= own; // The page is filed under the US name.
    }
    for (const [from, to] of Object.entries(redirect)) {
      const n = from.slice(prefix.length);
      if (to === title && from.startsWith(prefix) && !RESKINS.includes(n)) name(p, n);
    }
    p.type = field(w, 'Type').match(/^(Attack|Defense|Stamina|Balance)/)?.[1];
    p.left = /Left/.test(field(w, 'SpinDirection'));
    p.wt = weight(w);
    p.stats = ['Attack', 'Defense', 'Stamina'].map((s) => num(field(w, s + 'Stat')));
    p.rush = num(field(w, 'DashStat'));
    p.burst = num(field(w, 'BurstResistanceStat'));
    p.codes = codesOf(field(w, 'ProductCode'));
    p.jp = field(w, 'JPName');
    parts.push(p);
  }
}

// ---------------------------------------------------------------- stock tops

const topPages = (await pages(uniq((await Promise.all(['Basic Line', 'Unique Line', 'Custom Line', 'Beyblade X'].map(category))).flat()))).text;
const FIELDS = { BladeX: 'blade', Blade: 'blade', RatchetBlade: 'iblade', LockChip: 'chip', MainBlade: 'main', MetalBlade: 'metal', OverBlade: 'over', AssistBlade: 'assist', Ratchet: 'ratchet', RatchetBit: 'rbit', Bit: 'bit' };

const tops = [];
for (const [title, w] of Object.entries(topPages)) {
  if (!/\{\{Beyblade Infobox/i.test(w) || !/Beyblade X/.test(field(w, 'Series'))) continue;
  const t = { title, w, parts: [], codes: codesOf(field(w, 'ProductCode')), hasbro: [] };
  for (const a of lines(field(w, 'AKA'))) if (/\(Hasbro/.test(a)) t.hasbro.push(a.replace(/\s*\(Hasbro.*$/, ''));
  for (const [f, kind] of Object.entries(FIELDS)) {
    const v = field(w, f);
    if (!v) continue;
    let p = find(kind, v);
    if (!p) {
      p = { kind, names: [], keys: new Set(), us: '', w: '', type: undefined, left: /Left/.test(field(w, 'SpinDirection')), stats: [], codes: [], jp: '' };
      name(p, v);
      const like = RESKIN_OF[v] && find('blade', RESKIN_OF[v]);
      if (like) p.like = like;
      parts.push(p);
    }
    t.parts.push(p);
  }
  if (t.parts.length > 1) tops.push(t);
}

// Reskins share the weight and stats of the blade whose mold they use.
{
  const { redirect } = await pages(RESKINS.map((n) => 'Blade - ' + n));
  for (const n of RESKINS) {
    const p = find('blade', n);
    if (p) p.like = find('blade', (redirect['Blade - ' + n] ?? '').replace('Blade - ', ''));
  }
  for (const p of parts) if (p.like) Object.assign(p, { type: p.type ?? p.like.type, wt: p.wt ?? p.like.wt, stats: p.like.stats });
}

// Short codes ("LF", "S") come from the end of stock names: 3-60LF is Low Flat, "S6-60V" is Slash + Vortex.
for (const t of tops) {
  const by = Object.fromEntries(t.parts.map((p) => [p.kind, p]));
  const last = t.title.replace(/ \(.*\)$/, '').split(' ').at(-1);
  if (by.ratchet && by.bit) {
    const r = by.ratchet.names[0];
    const i = last.lastIndexOf(r);
    if (i >= 0) {
      by.bit.code ??= last.slice(i + r.length) || undefined;
      const head = last.slice(0, i) || (by.assist ? t.title.split(' ').at(-2) : '');
      if (by.assist && /^[A-Z]{1,2}$/.test(head)) {
        by.assist.code ??= head.at(-1);
        if (by.over && head.length === 2) by.over.code ??= head[0];
      }
    }
  } else if (by.iblade && by.bit) by.bit.code ??= last;
  else if (by.rbit) {
    by.rbit.code ??= last.slice(-2);
    if (last.length === 3) by.assist.code ??= last[0];
  }
  // Hasbro's name for the whole top gives the US name of its blade when the part page doesn't.
  const b = by.blade ?? by.iblade;
  if (b && !b.us) for (const h of t.hasbro) {
    const n = h.replace(/\s+\S*$/, '');
    if (n && !/\d/.test(n)) { b.us ||= n; name(b, n); }
  }
  // "Courage Dran S 6-60V": main (or metal) blade, then lock chip.
  const m = by.main ?? by.metal;
  if (m && by.chip) for (const h of t.hasbro) {
    const [a, c] = h.split(' ');
    if (!m.us && a && !m.keys.has(norm(a)) && !by.chip.keys.has(norm(a))) { m.us = a; name(m, a); }
    if (!by.chip.us && c && !m.keys.has(norm(c)) && c.length > 2) { by.chip.us = c; name(by.chip, c); }
  }
}
for (const [k, us] of Object.entries(US_NAMES)) {
  const [kind, n] = k.split(':');
  const p = find(kind, n);
  if (!p) throw new Error('US_NAMES names an unknown part: ' + k);
  p.us = us;
  name(p, us);
}

for (const [k, extra] of Object.entries(EXTRA_NAMES)) name(find(...k.split(':')), extra);

// ---------------------------------------------------------------- products

const clean = (s) => plain(s).replace(/\s+/g, ' ').trim();
const lists = await pages(['List of Beyblade X products (Hasbro)', 'List of Beyblade X products (Takara Tomy)']);
const topByName = new Map();
for (const t of tops) for (const n of [t.title, ...t.hasbro]) topByName.set(norm(n), t);

const rows = [];
for (const [title, w] of Object.entries(lists.text)) {
  const us = /Hasbro/.test(title);
  let group = '';
  for (const line of w.split(/\n\|-/)) {
    const head = line.match(/!\s*colspan="4"\s*\|\s*(.+)/);
    if (head) { group = clean(head[1]); continue; }
    const cells = line.split(/\n[|!]/).map((c) => c.trim());
    const code = cells.find((c) => /^(?:[FG]\d{4}|[BUC]X-\d{2})$/.test(c));
    if (!code || code.endsWith('-00')) continue;
    const cell = cells[cells.indexOf(code) + 1] ?? '';
    rows.push({ code, us, group, name: clean(cell), link: cell.match(/\[\[([^\]|#]+)/)?.[1] });
  }
}
const setPages = await pages(uniq(rows.map((r) => r.link)));
const target = (t) => setPages.redirect[t] ?? t;

const products = [];
for (const r of rows) {
  if (!r.link) continue;
  const w = setPages.text[target(r.link)] ?? '';
  let has = topByName.get(norm(r.link)) ?? topByName.get(norm(target(r.link)));
  has = has ? [has] : [];
  if (!has.length) {
    const body = w.match(/==\s*(?:Contents|Assortment)\s*==([\s\S]*?)(?=\n==[^=]|$)/)?.[1] ?? '';
    // Only bullet lines: galleries repeat the same links.
    for (const l of body.split('\n').filter((x) => /^\s*[*#|]/.test(x)))
      for (const m of l.matchAll(/\[\[([^\]|#]+)/g)) {
        const t = topByName.get(norm(m[1])) ?? topByName.get(norm(target(m[1])));
        if (t && !has.includes(t)) has.push(t);
      }
  }
  // The lists repeat a product for each recolor.
  if (!has.length || products.some((p) => p.code === r.code && p.name === r.name)) continue;
  const price = field(w, 'Price').match(/USD\$(\d+(?:\.\d\d)?)/)?.[1];
  products.push({ ...r, has, price: r.us && price ? Number(price) : undefined, random: /^Random Booster/.test(r.name) });
}
for (const p of products) for (const t of p.has) if (!t.codes.includes(p.code)) t.codes.push(p.code);

// ---------------------------------------------------------------- write

const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { parts: [], tops: [] };
const taken = new Set(old.parts.map((p) => p.id));
const usPart = (p) => p.codes.some(isUS) || tops.some((t) => t.parts.includes(p) && t.codes.some(isUS));

for (const p of parts) {
  p.name = p.us || (p.names.length ? spaced(p.names[0]) : '');
  const was = old.parts.find((o) => o.kind === p.kind && [o.name, ...(o.aka ?? [])].some((n) => p.keys.has(norm(n))));
  p.id = was?.id;
  if (!p.id) {
    p.id = `${p.kind}-${slug(p.name)}`;
    if (taken.has(p.id)) throw new Error('Two parts want the id ' + p.id);
    taken.add(p.id);
  }
}
const order = KINDS.map((k) => k[0]);
parts.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.name.localeCompare(b.name, 'en', { numeric: true }));

const seen = new Set();
const outTops = tops.map((t) => {
  const g = Object.fromEntries(t.parts.map((p) => [p.kind, p]));
  const front = g.chip ? `${(g.main ?? g.metal)?.name} ${g.chip.name}` : (g.blade ?? g.iblade)?.name;
  const mid = (g.over?.code ?? '') + (g.assist?.code ?? '');
  const tail = (g.ratchet?.name ?? '') + (g.bit?.code ?? g.rbit?.code ?? '');
  const full = [front, mid, tail].filter(Boolean).join(' ');
  let id = 'top-' + slug(full);
  const key = t.parts.map((p) => p.id).sort().join('+');
  if (seen.has(key)) return null; // The same top under its US and Japanese pages.
  seen.add(key);
  t.id = id;
  t.key = key;
  return { id, name: full, aka: uniq([t.title, spaced(t.title), ...t.hasbro]).filter((n) => n !== full), parts: t.parts.map((p) => p.id), codes: t.codes, type: field(t.w, 'Type') || undefined };
}).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
const idOf = (t) => t.id ?? tops.find((o) => o.id && o.parts.length === t.parts.length && o.parts.every((p) => t.parts.includes(p))).id;

const outParts = parts.map((p) => ({
  id: p.id,
  kind: p.kind,
  name: p.name,
  aka: uniq(p.names.flatMap((n) => [n, spaced(n)])).filter((n) => n !== p.name),
  code: p.code,
  type: p.type,
  left: p.left || undefined,
  wt: p.wt,
  stats: p.stats.length === 3 && p.stats.every((x) => x !== undefined) ? p.stats : undefined,
  rush: p.rush,
  burst: p.burst,
  us: usPart(p) || undefined,
  like: p.like?.id,
}));
for (const p of outParts) if (!p.aka.length) delete p.aka;

const outProducts = products.map((p) => ({ code: p.code, name: p.name, us: p.us || undefined, group: p.group || undefined, price: p.price, random: p.random || undefined, tops: uniq(p.has.map(idOf)) }));

// A half-loaded wiki must never quietly shrink the catalog.
const gone = old.parts.filter((o) => !outParts.some((p) => p.id === o.id));
if (gone.length) throw new Error('These parts would disappear: ' + gone.map((p) => p.id).join(', '));

const line = (a) => '[\n' + a.map((x) => '    ' + JSON.stringify(x)).join(',\n') + '\n  ]';
fs.writeFileSync(OUT, `{\n  "updated": "${new Date().toISOString().slice(0, 10)}",\n  "parts": ${line(outParts)},\n  "tops": ${line(outTops)},\n  "products": ${line(outProducts)}\n}\n`);

console.log(order.map((k) => `${k}: ${outParts.filter((p) => p.kind === k).length}`).join(', '));
console.log(`tops: ${outTops.length}, products: ${outProducts.length} (${outProducts.filter((p) => p.us).length} US)`);
console.log('New parts:', outParts.filter((p) => !old.parts.some((o) => o.id === p.id)).length);
console.log('No code:', outParts.filter((p) => ['bit', 'assist', 'over', 'rbit'].includes(p.kind) && !p.code).map((p) => p.name).join(', ') || 'none');
console.log('No type:', outParts.filter((p) => !p.type && !['chip', 'ratchet'].includes(p.kind)).map((p) => p.name).join(', ') || 'none');
console.log('Products with no tops found:', rows.filter((r) => !products.some((p) => p.code === r.code)).map((r) => `${r.code} ${r.name}`).join('; '));
