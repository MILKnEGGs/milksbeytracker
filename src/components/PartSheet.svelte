<script lang="ts">
  import { kindOne, otherName, part, productsWith } from '../lib/catalog';
  import { addCopies, rate, records } from '../lib/data';
  import { app, book, save, undoable } from '../lib/store.svelte';
  import Icon from './Icon.svelte';
  import Sheet from './Sheet.svelte';

  let { id, onclose }: { id: string; onclose: () => void } = $props();

  const p = $derived(part(id));
  const copies = $derived(app.d.copies.filter((c) => c.part === id));
  const used = $derived(book.used.get(id) ?? []);
  const wished = $derived(app.d.wish.some((w) => w.part === id));
  const boxes = $derived(productsWith(id).sort((a, b) => Number(!!b.us) - Number(!!a.us)));
  const rec = $derived(records(app.d.battles, 'part').find((r) => r.key === id));

  function wish() {
    if (wished) app.d.wish = app.d.wish.filter((w) => w.part !== id);
    else app.d.wish.push({ part: id, note: '', at: Date.now() });
    save();
  }
  function forget() {
    onclose();
    undoable(`Deleted ${p.name}`, () => {
      app.d.copies = app.d.copies.filter((c) => c.part !== id);
      app.d.wish = app.d.wish.filter((w) => w.part !== id);
      for (const k of app.d.decks) for (const b of k.beys) if (b.parts[p.kind] === id) delete b.parts[p.kind];
      app.d.combos = app.d.combos.filter((c) => c.bey.parts[p.kind] !== id);
      app.d.custom = app.d.custom.filter((c) => c.id !== id);
    });
  }
</script>

<Sheet {onclose} label={p.name}>
  <div class="stack t-{p.type}">
    <div>
      <h2>{p.name}{p.code ? ` (${p.code})` : ''}</h2>
      <span class="sub">
        {kindOne(p.kind)}{#if p.type}&nbsp;· <span class="type">{p.type}</span>{/if}{p.left ? ' · Spins left' : ''}{p.wt ? ` · About ${p.wt} g` : ''}
      </span>
      {#if otherName(p.name, p.aka)}<span class="sub">Also called {otherName(p.name, p.aka)}</span>{/if}
      {#if p.like}<span class="sub">Same mold as {part(p.like).name}</span>{/if}
      {#if !p.us && !p.custom}<span class="sub">Not sold in the US that we know of</span>{/if}
    </div>

    {#if p.stats}
      <div class="row num">
        {#each ['Attack', 'Defense', 'Stamina'] as s, i (s)}<span class="tag t-{s}"><span class="type">{s}</span> {p.stats[i]}</span>{/each}
        {#if p.rush !== undefined}<span class="tag">Rush {p.rush}</span>{/if}
        {#if p.burst !== undefined}<span class="tag">Burst {p.burst}</span>{/if}
      </div>
      {#if p.burst !== undefined}<span class="sub">Rush is how well it speeds off the rail. A higher Burst means it's harder to knock apart.</span>{/if}
    {/if}
    {#if rec}<span>In battles: <strong class="num">{rec.w} won, {rec.l} lost</strong> ({Math.round(rate(rec) * 100)}%)</span>{/if}

    <div class="row">
      <h3>You own {copies.length}</h3>
      <span class="spacer"></span>
      <button class="btn small" onclick={() => (addCopies(app.d, [id]), save())}>Add one</button>
      <button class="btn small" class:primary={wished} aria-pressed={wished} onclick={wish}>{wished ? 'On wishlist' : 'Wishlist'}</button>
    </div>
    {#each copies as c, i (c.id)}
      <div class="copy">
        <select class="input" aria-label="Maker of copy {i + 1}" bind:value={c.maker} onchange={save}>
          <option value="">Maker</option><option>Hasbro</option><option>Takara Tomy</option>
        </select>
        <input class="input" placeholder="Color or note" aria-label="Color or note for copy {i + 1}" bind:value={c.note} oninput={save} />
        <button class="btn small ghost danger" aria-label="Remove copy {i + 1}"
          onclick={() => undoable(`Removed one ${p.name}`, () => app.d.copies.splice(app.d.copies.findIndex((x) => x.id === c.id), 1))}><Icon name="x" size={18} /></button>
      </div>
    {/each}

    {#if used.length}
      <h3>In your decks</h3>
      {#each used as u, i (i)}
        <a href="#/d/{u.deck.id}" onclick={onclose}>{u.deck.name}, top {u.bey + 1}{u.ok ? '' : ' (no free copy)'}</a>
      {/each}
    {/if}

    {#if boxes.length}
      <h3>Comes in</h3>
      <div class="boxes">
        {#each boxes as b, i (i)}
          <div><strong>{b.name}</strong> <span class="muted small">{b.code}{b.price ? ` · $${b.price.toFixed(2)}` : ''}{b.us ? '' : ' · Japan'}{b.random ? ' · blind box' : ''}</span></div>
        {/each}
      </div>
    {/if}
    {#if p.custom}<button class="btn danger" onclick={forget}>Delete this hand-added part</button>{/if}
  </div>
</Sheet>

<style>
  .copy {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
    gap: 6px;
    align-items: center;
  }
  .boxes {
    display: grid;
    gap: 6px;
  }
</style>
