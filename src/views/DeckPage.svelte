<script lang="ts">
  import BeyEditor from '../components/BeyEditor.svelte';
  import GrowText from '../components/GrowText.svelte';
  import Icon from '../components/Icon.svelte';
  import ShareSheet from '../components/ShareSheet.svelte';
  import Stats from '../components/Stats.svelte';
  import TopArt from '../components/TopArt.svelte';
  import TopBar from '../components/TopBar.svelte';
  import { beyKey, beyName, beyParts, isFull, newBey, part } from '../lib/catalog';
  import { repeats, uid } from '../lib/data';
  import { deckText, shareDeck } from '../lib/share';
  import { app, book, deckById, go, save, toast, undoable } from '../lib/store.svelte';
  import type { Bey, Kind } from '../lib/types';

  let { id }: { id: string } = $props();

  const deck = $derived(deckById(id));
  let share = $state(false);
  // Start on the first top that still needs parts.
  // svelte-ignore state_referenced_locally
  let open = $state(Math.max(0, deckById(id)?.beys.findIndex((b) => !isFull(b)) ?? 0));

  const twice = $derived(deck ? repeats(deck) : []);
  const chips = $derived(twice.filter((p) => p.kind === 'chip'));
  const others = $derived(twice.filter((p) => p.kind !== 'chip'));
  const needle = $derived(!!deck?.beys.some((b) => b.parts.bit === 'bit-metal-needle'));

  const missing = (i: number): Kind[] =>
    [...book.used.values()].flat().filter((u) => u.deck.id === id && u.bey === i && !u.ok).map((u) => u.kind);

  function put(i: number, kind: Kind, partId: string | undefined) {
    const b = deck!.beys[i];
    if (!partId) {
      delete b.parts[kind];
      return save();
    }
    if (book.free.get(partId)) {
      b.parts[kind] = partId;
      return save();
    }
    // Every copy is taken: move one here, from another deck if possible.
    const from = (book.used.get(partId) ?? []).filter((u) => u.ok).sort((x, y) => Number(x.deck.id === id) - Number(y.deck.id === id))[0];
    if (!from) {
      b.parts[kind] = partId;
      return save();
    }
    undoable(`Moved ${part(partId).name} from ${from.deck.id === id ? `top ${from.bey + 1}` : from.deck.name}`, () => {
      delete deckById(from.deck.id)!.beys[from.bey].parts[kind];
      deck!.beys[i].parts[kind] = partId;
    });
  }

  function keep(b: Bey) {
    if (app.d.combos.some((c) => beyKey(c.bey) === beyKey(b))) return toast('Already in your saved combos');
    app.d.combos.push({ id: uid(), name: '', note: '', bey: $state.snapshot(b) as Bey, at: Date.now() });
    save();
    toast('Saved to your combos');
  }

  function remove() {
    const d = deck!;
    go('decks', true);
    undoable(`Deleted ${d.name}`, () => (app.d.decks = app.d.decks.filter((x) => x.id !== d.id)));
  }
</script>

{#if !deck}
  <TopBar title="Deck" showBack />
  <main class="page"><p class="muted">This deck was deleted. <a href="#/decks">See your decks</a></p></main>
{:else}
  <TopBar title={deck.name} showBack>
    <button class="icon-btn" aria-label="Export this deck" onclick={() => (share = true)}><Icon name="share" /></button>
    <button class="icon-btn" aria-label="Delete this deck" onclick={remove}><Icon name="trash" /></button>
  </TopBar>

  <main class="page stack">
    <label class="field"><span>Deck name</span><input class="input" bind:value={deck.name} oninput={save} /></label>

    {#if others.length}
      <p class="note">
        <strong>{others.map((p) => p.name).join(', ')}</strong>
        {others.length === 1 ? 'is' : 'are'} in more than one top. That's fine at home, but official events don't allow repeated parts.
      </p>
    {/if}
    {#if chips.length}
      <p class="note">The <strong>{chips.map((p) => p.name).join(', ')}</strong> lock chip is in more than one top. Check your event's rules on repeating it.</p>
    {/if}
    {#if needle}<p class="note">World Beyblade Organization events ban the <strong>Metal Needle</strong> bit unless the organizer allows it.</p>{/if}

    {#each deck.beys as b, i (i)}
      {@const out = missing(i)}
      <section class="card stack">
        <button class="head" aria-expanded={open === i} onclick={() => (open = open === i ? -1 : i)}>
          <TopArt bey={b} size={64} />
          <span class="main">
            <span class="sub">Top {i + 1}</span>
            <span class="name">{beyName(b) || 'Empty'}</span>
            {#if out.length}<span class="tag warn">No free copy: {out.map((k) => part(b.parts[k]!).name).join(', ')}</span>{/if}
          </span>
        </button>
        {#if open === i}
          <BeyEditor bey={b} reserve missing={out} onchange={(x) => ((deck!.beys[i] = x), save())} onpart={(k, p) => put(i, k, p)} />
          {#if beyParts(b).length}
            <Stats bey={b} />
            <div class="row">
              {#if isFull(b)}<button class="btn small" onclick={() => keep(b)}>Save this combo</button>{/if}
              <button class="btn small ghost" onclick={() => undoable('Emptied the top', () => (deck!.beys[i] = newBey(b.style)))}>Take apart</button>
            </div>
          {/if}
        {/if}
      </section>
    {/each}

    <label class="field">
      <span>Description</span>
      <GrowText bind:value={deck.note} oninput={save} placeholder="How to use this deck: which top to start with, how to launch it, what it's good against…" />
    </label>
    <button class="btn" onclick={() => (share = true)}><Icon name="share" size={18} /> Export this deck</button>
  </main>

  {#if share}<ShareSheet title="Export this deck" file={deck.name} text={deckText(deck)} shared={shareDeck($state.snapshot(deck))} onclose={() => (share = false)} />{/if}
{/if}

<style>
  .head {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 0;
    border: 0;
    background: none;
    text-align: left;
    cursor: pointer;
  }
  .head .main {
    min-width: 0;
  }
  .head .name {
    display: block;
    font-size: 1.4rem;
  }
  .head .tag {
    white-space: normal;
  }
</style>
