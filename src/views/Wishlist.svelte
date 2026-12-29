<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import PartSheet from '../components/PartSheet.svelte';
  import PasteSheet from '../components/PasteSheet.svelte';
  import ShareSheet from '../components/ShareSheet.svelte';
  import Sheet from '../components/Sheet.svelte';
  import TopBar from '../components/TopBar.svelte';
  import { allParts, kindOne, part, partMatches, productsWith } from '../lib/catalog';
  import { addCopies, whatToBuy } from '../lib/data';
  import { shareWish } from '../lib/share';
  import { app, book, save, undoable } from '../lib/store.svelte';
  import type { Part } from '../lib/types';

  let open = $state<string>();
  let sheet = $state<'add' | 'paste' | 'share'>();
  let q = $state('');
  let shown = $state(8);

  const buys = $derived(whatToBuy(app.d));
  const japan = $derived(app.d.wish.map((w) => part(w.part)).filter((p) => !p.custom && !productsWith(p.id).some((x) => x.us)));
  const found = $derived(q.trim() ? allParts().filter((p) => partMatches(p, q)).sort((a, b) => partMatches(b, q) - partMatches(a, q)).slice(0, 40) : []);
  const list = (ps: Part[]) => ps.map((p) => p.name).join(', ');

  function toggle(p: Part) {
    if (app.d.wish.some((w) => w.part === p.id)) app.d.wish = app.d.wish.filter((w) => w.part !== p.id);
    else app.d.wish.push({ part: p.id, note: '', at: Date.now() });
    save();
  }
</script>

<TopBar title="Wishlist">
  {#if app.d.wish.length}<button class="icon-btn" aria-label="Share your wishlist" onclick={() => (sheet = 'share')}><Icon name="share" /></button>{/if}
  <button class="icon-btn" aria-label="Paste a wishlist" onclick={() => (sheet = 'paste')}><Icon name="paste" /></button>
  <a class="icon-btn" aria-label="Settings" href="#/settings"><Icon name="settings" /></a>
</TopBar>

<main class="page stack">
  {#if !app.d.wish.length}
    <div class="empty">
      <h2>Hunting for a part?</h2>
      <p>Add the parts you want and you'll see which boxes have them, and what else you'd get.</p>
      <button class="btn primary" onclick={() => (sheet = 'add')}>Add a part</button>
    </div>
  {:else}
    <div class="list">
      {#each app.d.wish as w (w.part)}
        {@const p = part(w.part)}
        <div class="item t-{p.type}">
          <button class="main" onclick={() => (open = p.id)}>
            <span class="name">{p.name}</span>
            <span class="sub">{kindOne(p.kind)}{#if p.type}&nbsp;· <span class="type">{p.type}</span>{/if}{book.own.get(p.id) ? ` · you own ${book.own.get(p.id)}` : ''}</span>
          </button>
          <button class="btn small" onclick={() => undoable(`${p.name} added to your parts`, () => addCopies(app.d, [p.id]))}>Got it</button>
          <button class="btn small ghost" aria-label="Take {p.name} off the wishlist" onclick={() => undoable(`Took ${p.name} off`, () => (app.d.wish = app.d.wish.filter((x) => x.part !== p.id)))}><Icon name="x" size={18} /></button>
        </div>
      {/each}
    </div>

    <h2 style="margin-top:10px">What to buy</h2>
    {#each buys.slice(0, shown) as b, i (i)}
      <section class="card stack" style="gap:6px">
        <div class="row">
          <span class="name" style="flex:1">{b.product.name}</span>
          <strong class="num">{b.product.price ? `$${b.product.price.toFixed(2)}` : ''}</strong>
        </div>
        <span class="sub">{b.product.code} · {(b.product.group ?? '').replace('Beyblade X ', '').replace(/s$/, '')}</span>
        <span><strong>On your wishlist:</strong> {list(b.wanted)}</span>
        {#if b.fresh.length}<span><strong>Also new to you:</strong> {list(b.fresh)}</span>{/if}
        {#if b.have.length}<span class="muted">You already have: {list(b.have)}</span>{/if}
      </section>
    {/each}
    {#if buys.length > shown}<button class="btn" onclick={() => (shown += 20)}>Show {Math.min(20, buys.length - shown)} more</button>{/if}
    {#if buys.length}<p class="muted small" style="margin:0 2px">Prices are what each cost in the US at launch. Stores may charge more or less, and older ones may be sold out.</p>{/if}
    {#if japan.length}
      <p class="note"><strong>{list(japan)}</strong> {japan.length === 1 ? "isn't" : "aren't"} in a US release we know of. Tap {japan.length === 1 ? 'it' : 'one'} above to see any Japanese box it comes in.</p>
    {/if}
  {/if}
</main>

{#if app.d.wish.length}<button class="fab" onclick={() => (sheet = 'add')}>+ Add</button>{/if}

{#if sheet === 'add'}
  <Sheet onclose={() => ((sheet = undefined), (q = ''))} label="Add to wishlist" full>
    <div class="pinned stack">
      <div class="row"><h2>Add to wishlist</h2><span class="spacer"></span><button class="btn small" onclick={() => ((sheet = undefined), (q = ''))}>Done</button></div>
      <!-- svelte-ignore a11y_autofocus -->
      <input class="input" type="search" autofocus placeholder="Search parts" aria-label="Search parts" bind:value={q} />
    </div>
    {#each found as p (p.id)}
      {@const on = app.d.wish.some((w) => w.part === p.id)}
      <div class="item t-{p.type}" style="padding-inline:4px">
        <div class="main">
          <span class="name">{p.name}{p.code ? ` (${p.code})` : ''}</span>
          <span class="sub">{kindOne(p.kind)}{book.own.get(p.id) ? ` · you own ${book.own.get(p.id)}` : ''}</span>
        </div>
        <button class="btn small" class:primary={!on} aria-label="{on ? 'Remove' : 'Add'} {p.name} {kindOne(p.kind)}" onclick={() => toggle(p)}>{on ? 'Added' : 'Want it'}</button>
      </div>
    {:else}
      <p class="muted">{q.trim() ? `Nothing matches “${q}”.` : 'Search by US or Japanese name.'}</p>
    {/each}
  </Sheet>
{/if}
{#if sheet === 'paste'}<PasteSheet onclose={() => (sheet = undefined)} />{/if}
{#if sheet === 'share'}
  <ShareSheet
    title="Share your wishlist"
    text={'Beyblade X parts we want:\n' + app.d.wish.map((w) => part(w.part)).map((p) => { const box = whatToBuy(app.d).find((b) => b.wanted.some((x) => x.id === p.id)); return `${p.name} (${kindOne(p.kind).toLowerCase()})${box ? `, in ${box.product.name}` : ''}`; }).join('\n')}
    shared={shareWish(app.d)}
    onclose={() => (sheet = undefined)}
  />
{/if}
{#if open}<PartSheet id={open} onclose={() => (open = undefined)} />{/if}
