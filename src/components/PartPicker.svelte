<script lang="ts">
  // Pick one part for a slot. In a deck, only copies that aren't in use elsewhere are free; tapping a used one
  // moves it here.
  import { allParts, kindOne } from '../lib/catalog';
  import { addCopies } from '../lib/data';
  import { app, book, save, toast } from '../lib/store.svelte';
  import { dropTag, hasTag, readTags, tagMatches, TAGS, type Tag } from '../lib/tags';
  import type { Kind, Part } from '../lib/types';
  import Sheet from './Sheet.svelte';

  let {
    kind,
    current,
    reserve = false,
    any = false,
    onpick,
    onclose,
  }: {
    kind: Kind;
    current?: string;
    /** Picking for a deck, where each copy can only be used once. */
    reserve?: boolean;
    /** Offer every part, owned or not (an opponent's top). */
    any?: boolean;
    onpick: (id: string | undefined) => void;
    onclose: () => void;
  } = $props();

  let q = $state('');
  let tapped = $state<Tag[]>([]);
  const isFree = (p: Part) => !!book.free.get(p.id);
  const parts = $derived(allParts().filter((p) => p.kind === kind));
  /** Only tags that would narrow something down: ratchets and lock chips have no type, for one. */
  const tags = $derived.by(() => {
    const own = parts.filter((p) => book.own.get(p.id));
    const from = any || !own.length ? parts : own;
    return TAGS.filter((t) => (t !== 'Free' || (reserve && own.length)) && from.some((p) => hasTag(p, t, isFree(p))) && from.some((p) => !hasTag(p, t, isFree(p))));
  });
  /** Tags work when typed even if nothing owned has them, so "defense" finds nothing instead of odd names. */
  const words = $derived(TAGS.filter((t) => t !== 'Free' || reserve));
  const on = $derived([...tapped, ...readTags(q, words).tags]);
  function tap(t: Tag) {
    if (!on.includes(t)) tapped.push(t);
    else {
      tapped = tapped.filter((x) => x !== t);
      if (readTags(q, words).tags.includes(t)) q = dropTag(q, t, words);
    }
  }

  const all = $derived(
    parts
      .map((p) => ({ p, m: tagMatches(p, q, tapped, words, isFree(p)), n: book.own.get(p.id) ?? 0, f: book.free.get(p.id) ?? 0 }))
      .filter((x) => x.m)
      .sort((a, b) => b.m - a.m || a.p.name.localeCompare(b.p.name, 'en', { numeric: true })),
  );
  const mine = $derived(any ? all : all.filter((x) => x.n).sort((a, b) => (reserve ? Number(b.f > 0) - Number(a.f > 0) : 0)));
  const rest = $derived(any ? [] : all.filter((x) => !x.n));

  const where = (id: string) => [...new Set((book.used.get(id) ?? []).map((u) => u.deck.name))].join(', ');

  function own(p: Part) {
    addCopies(app.d, [p.id]);
    save();
    toast(`${p.name} added to your parts`);
    onpick(p.id);
  }
</script>

<Sheet {onclose} label="Pick a part" full>
  <div class="pinned stack">
    <h2>{kindOne(kind)}</h2>
    <input class="input" type="search" placeholder={tags.length ? 'Search by name or tag' : 'Search'} aria-label="Search parts by name or tag" bind:value={q} />
    {#if tags.length}
      <div class="chips" role="group" aria-label="Filter by tag">
        {#each tags as t (t)}<button class="chip t-{t}" class:on={on.includes(t)} aria-pressed={on.includes(t)} onclick={() => tap(t)}>{t}</button>{/each}
      </div>
    {/if}
  </div>
  {#if current}
    <button class="linkish" onclick={() => onpick(undefined)}>Leave this slot empty</button>
  {/if}
  {#each mine as { p, n, f } (p.id)}
    <button class="item t-{p.type}" onclick={() => onpick(p.id)} disabled={p.id === current}>
      <span class="main">
        <span class="name">{p.name}{p.code ? ` (${p.code})` : ''}</span>
        <span class="sub">
          {#if p.type}<span class="type">{p.type}</span>{p.left || p.wt ? ' · ' : ''}{/if}{[p.left && 'Left spin', p.wt && `${p.wt} g`].filter(Boolean).join(' · ')}
        </span>
      </span>
      {#if p.id === current}
        <span class="tag">In this slot</span>
      {:else if reserve && !f}
        <span class="tag warn">In {where(p.id)} · Move here</span>
      {:else if reserve}
        <span class="tag num">{f === n ? `${n} free` : `${f} of ${n} free`}</span>
      {:else if !any}
        <span class="tag num">×{n}</span>
      {/if}
    </button>
  {:else}
    <p class="muted">{q || on.length ? `Nothing you own matches ${[...new Set([...tapped, ...(q ? [`“${q}”`] : [])])].join(' + ')}.` : `You don't have any of these yet.`}</p>
  {/each}
  {#if rest.length && (readTags(q, words).rest || !mine.length)}
    <h3 style="margin-top:16px">Not in your parts yet</h3>
    {#each rest.slice(0, 60) as { p } (p.id)}
      <button class="item t-{p.type}" onclick={() => own(p)}>
        <span class="main">
          <span class="name">{p.name}{p.code ? ` (${p.code})` : ''}</span>
          {#if p.type}<span class="sub"><span class="type">{p.type}</span></span>{/if}
        </span>
        <span class="tag">I own this</span>
      </button>
    {/each}
  {/if}
</Sheet>

<style>
  .chip:not(.on) {
    color: var(--t, inherit);
  }
  .item {
    padding-left: 4px;
    padding-right: 4px;
  }
</style>
