<script lang="ts">
  // Add what came out of the box: search by top, product code or part and tap to add, or say several at once.
  import { kindOne, otherName, part, search, top, type Hit } from '../lib/catalog';
  import { addCopies } from '../lib/data';
  import { hear } from '../lib/speech';
  import { app, undoable } from '../lib/store.svelte';
  import type { Maker, Top } from '../lib/types';
  import CustomSheet from './CustomSheet.svelte';
  import HeardList from './HeardList.svelte';
  import Sheet from './Sheet.svelte';

  let { onclose, onpaste }: { onclose: () => void; onpaste: () => void } = $props();

  let q = $state('');
  let maker = $state<Maker>('');
  let custom = $state(false);
  /** How many of each result were added while this sheet has been open. */
  let added = $state<Record<string, number>>({});

  let box = $state<HTMLTextAreaElement>();

  const hits = $derived(search(q));
  /** Set when the words are more than one plain search: several things, a count, or a name that's a bit off. */
  const heard = $derived.by(() => {
    const h = hear(q);
    const good = h.filter((x) => !x.problem);
    return good.length && (!hits.length || good.length > 1 || good[0].n > 1) ? h : undefined;
  });

  function addHeard(rows: { n: number; parts: string[] }[]) {
    const total = rows.reduce((n, r) => n + r.n * r.parts.length, 0);
    undoable(`Added ${total} part${total === 1 ? '' : 's'}`, () => {
      for (const r of rows) for (let i = 0; i < r.n; i++) addCopies(app.d, r.parts, { maker });
    });
    q = '';
    box?.focus();
  }

  function add(key: string, label: string, ids: string[]) {
    undoable(`Added ${label}`, () => addCopies(app.d, ids, { maker }));
    added[key] = (added[key] ?? 0) + 1;
  }
  const key = (h: Hit) => h.part?.id ?? h.top?.id ?? 'p' + h.product!.code + h.product!.name;
</script>

{#snippet topRow(t: Top, k: string)}
  <div class="item t-{t.type}">
    <div class="main">
      <span class="name">{t.name}</span>
      <span class="sub">{t.parts.map((p) => part(p).name).join(' · ')}</span>
      <span class="sub">{[otherName(t.name, t.aka), ...t.codes].filter(Boolean).join(' · ')}</span>
    </div>
    <button class="btn small primary" aria-label="Add {t.name}" onclick={() => add(k, t.name, t.parts)}>{added[k] ? `Added ${added[k]}` : 'Add'}</button>
  </div>
{/snippet}

<Sheet {onclose} label="Add parts" full>
  <div class="pinned stack">
    <div class="row">
      <h2>Add parts</h2>
      <span class="spacer"></span>
      <button class="btn small" onclick={onpaste}>Paste a list</button>
      <button class="btn small" onclick={onclose}>Done</button>
    </div>
    <!-- svelte-ignore a11y_autofocus -->
    <textarea
      class="input"
      rows={Math.min(5, 1 + Math.floor(q.length / 34))}
      autofocus
      placeholder="Say or type what you have"
      aria-label="Search, or list what you have"
      autocomplete="off"
      spellcheck="false"
      bind:this={box}
      bind:value={q}
    ></textarea>
    <div class="seg" role="group" aria-label="Maker">
      <button class:on={maker === ''} onclick={() => (maker = '')}>Any maker</button>
      <button class:on={maker === 'Hasbro'} onclick={() => (maker = 'Hasbro')}>Hasbro</button>
      <button class:on={maker === 'Takara Tomy'} onclick={() => (maker = 'Takara Tomy')}>Takara Tomy</button>
    </div>
  </div>

  {#if !q.trim()}
    <p class="note">
      <strong>Quick add:</strong> tap the microphone on your keyboard and say everything you have, like “sword dran three sixty flat,
      wizard rod, and two low flats”. You can check the list before it's added.
    </p>
    <p class="muted">
      Or search for one thing. Try <strong>Sword Dran 3-60F</strong>, <strong>Wizard Rod</strong>, <strong>Low Flat</strong>, or the code on the box, like
      <strong>G0198</strong> or <strong>BX-34</strong>. Adding a whole top adds each of its parts.
    </p>
  {/if}
  {#if heard}<HeardList {heard} onadd={addHeard} />{:else}
  {#each hits as h (key(h))}
    {#if h.top}
      {@render topRow(h.top, h.top.id)}
    {:else if h.product}
      {@const p = h.product}
      <div class="item">
        <div class="main">
          <span class="name">{p.name}</span>
          <span class="sub">{p.code} · {p.random ? 'Blind box: add the one you got' : `${p.tops.length} tops`}</span>
        </div>
        {#if !p.random}
          <button class="btn small primary" aria-label="Add {p.name}" onclick={() => add(key(h), p.name, p.tops.flatMap((t) => top(t).parts))}>
            {added[key(h)] ? `Added ${added[key(h)]}` : 'Add all'}
          </button>
        {/if}
      </div>
      <div class="inset">{#each p.tops as t (t)}{@render topRow(top(t), p.code + t)}{/each}</div>
    {:else if h.part}
      {@const p = h.part}
      <div class="item t-{p.type}">
        <div class="main">
          <span class="name">{p.name}{p.code ? ` (${p.code})` : ''}</span>
          <span class="sub">{kindOne(p.kind)}{p.type ? ` · ${p.type}` : ''}{otherName(p.name, p.aka) ? ` · ${otherName(p.name, p.aka)}` : ''}</span>
        </div>
        <button class="btn small" aria-label="Add {p.name}" onclick={() => add(p.id, p.name, [p.id])}>{added[p.id] ? `Added ${added[p.id]}` : 'Add'}</button>
      </div>
    {/if}
  {/each}
  {#if q.trim()}
    {#if !hits.length}<p class="muted">Nothing matches “{q}”.</p>{/if}
    <button class="linkish" onclick={() => (custom = true)}>Not listed? Add a part by hand</button>
  {/if}
  {/if}
</Sheet>

{#if custom}<CustomSheet name={q} onclose={() => (custom = false)} />{/if}

<style>
  textarea.input {
    min-height: 0;
    resize: none;
  }
  .item {
    padding-left: 4px;
    padding-right: 4px;
  }
  .inset {
    margin-left: 14px;
    padding-left: 8px;
    border-left: 3px solid var(--border);
  }
</style>
