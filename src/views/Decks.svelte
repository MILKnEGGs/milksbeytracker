<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import PasteSheet from '../components/PasteSheet.svelte';
  import TopArt from '../components/TopArt.svelte';
  import TopBar from '../components/TopBar.svelte';
  import { beyName, isFull } from '../lib/catalog';
  import { newDeck } from '../lib/data';
  import { app, book, go, save } from '../lib/store.svelte';
  import type { Bey } from '../lib/types';

  let paste = $state(false);

  function add() {
    const d = newDeck(`Deck ${app.d.decks.length + 1}`);
    app.d.decks.push(d);
    save();
    go('d/' + d.id);
  }
  // Keep "4-60LF" together instead of breaking it at the hyphen.
  const front = (b: Bey) => beyName(b).split(' ').slice(0, -1).join(' ');
  const end = (b: Bey) => beyName(b).split(' ').at(-1) || 'Empty';
  const short = $derived.by(() => {
    const n = new Map<string, number>();
    for (const us of book.used.values()) for (const u of us) if (!u.ok) n.set(u.deck.id, (n.get(u.deck.id) ?? 0) + 1);
    return n;
  });
</script>

<TopBar title="Decks">
  <a class="icon-btn" aria-label="Settings" href="#/settings"><Icon name="settings" /></a>
</TopBar>

<main class="page stack">
  {#if app.d.decks.length}<button class="btn" onclick={() => (paste = true)}><Icon name="paste" size={18} /> Import a deck</button>{/if}
  {#each app.d.decks as d (d.id)}
    <a class="card deck" href="#/d/{d.id}">
      <div class="row">
        <h2>{d.name}</h2>
        <span class="spacer"></span>
        {#if short.get(d.id)}
          <span class="tag warn">{short.get(d.id)} part{short.get(d.id) === 1 ? '' : 's'} short</span>
        {:else if d.beys.every(isFull)}
          <span class="tag">Ready</span>
        {/if}
      </div>
      <div class="three">
        {#each d.beys as b, i (i)}
          <div class="one"><TopArt bey={b} size={76} /><span class="name">{front(b)} <span class="end">{end(b)}</span></span></div>
        {/each}
      </div>
    </a>
  {:else}
    <div class="empty">
      <h2>Three tops, one deck</h2>
      <p>Build a deck from the parts you own. A part in a deck is taken, so you'll never plan on using the same one twice.</p>
      <button class="btn primary" onclick={add}>Start a deck</button>
      <button class="btn" onclick={() => (paste = true)}>Import a deck</button>
    </div>
  {/each}
</main>

{#if app.d.decks.length}<button class="fab" onclick={add}>+ New deck</button>{/if}
{#if paste}<PasteSheet deck onclose={() => (paste = false)} />{/if}

<style>
  .deck {
    display: grid;
    gap: 12px;
    color: inherit;
    text-decoration: none;
  }
  .three {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .one {
    display: grid;
    justify-items: center;
    align-content: start;
    gap: 6px;
    text-align: center;
  }
  .one .name {
    font-size: 1.05rem;
  }
  .end {
    white-space: nowrap;
  }
</style>
