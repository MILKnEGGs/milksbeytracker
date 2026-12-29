<script lang="ts">
  // Pick one part for a slot. In a deck, only copies that aren't in use elsewhere are free; tapping a used one
  // moves it here.
  import { allParts, kindOne, partMatches } from '../lib/catalog';
  import { addCopies } from '../lib/data';
  import { app, book, save, toast } from '../lib/store.svelte';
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
  const all = $derived(
    allParts()
      .filter((p) => p.kind === kind)
      .map((p) => ({ p, m: partMatches(p, q), n: book.own.get(p.id) ?? 0, f: book.free.get(p.id) ?? 0 }))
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
    <input class="input" type="search" placeholder="Search" aria-label="Search parts" bind:value={q} />
  </div>
  {#if current}
    <button class="linkish" onclick={() => onpick(undefined)}>Leave this slot empty</button>
  {/if}
  {#each mine as { p, n, f } (p.id)}
    <button class="item t-{p.type}" onclick={() => onpick(p.id)} disabled={p.id === current}>
      <span class="main">
        <span class="name">{p.name}{p.code ? ` (${p.code})` : ''}</span>
        <span class="sub">
          {#if p.type}<span class="type">{p.type}</span>{p.wt ? ' · ' : ''}{/if}{p.wt ? `${p.wt} g` : ''}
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
    <p class="muted">{q ? `Nothing you own matches “${q}”.` : `You don't have any of these yet.`}</p>
  {/each}
  {#if rest.length && (q || !mine.length)}
    <h3 style="margin-top:16px">Not in your parts yet</h3>
    {#each rest.slice(0, 60) as { p } (p.id)}
      <button class="item t-{p.type}" onclick={() => own(p)}>
        <span class="main"><span class="name">{p.name}{p.code ? ` (${p.code})` : ''}</span></span>
        <span class="tag">I own this</span>
      </button>
    {/each}
  {/if}
</Sheet>

<style>
  .item {
    padding-left: 4px;
    padding-right: 4px;
  }
</style>
