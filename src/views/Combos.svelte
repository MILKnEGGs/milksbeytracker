<script lang="ts">
  import BeyEditor from '../components/BeyEditor.svelte';
  import Icon from '../components/Icon.svelte';
  import PasteSheet from '../components/PasteSheet.svelte';
  import PlaceSheet from '../components/PlaceSheet.svelte';
  import ShareSheet from '../components/ShareSheet.svelte';
  import Sheet from '../components/Sheet.svelte';
  import Stats from '../components/Stats.svelte';
  import TopArt from '../components/TopArt.svelte';
  import TopBar from '../components/TopBar.svelte';
  import { beyKey, beyName, beyParts, isFull, newBey, STYLES } from '../lib/catalog';
  import { newDeck, randomBey, rate, records, uid } from '../lib/data';
  import { shareCombos } from '../lib/share';
  import { app, book, go, save, toast, undoable } from '../lib/store.svelte';
  import type { Bey, Combo, Style } from '../lib/types';

  let style = $state<Style | ''>('');
  let freeOnly = $state(true);
  let rolled = $state.raw<Bey[]>([]);
  let nothing = $state('');
  let placing = $state.raw<Bey>();
  let paste = $state(false);
  let share = $state.raw<Combo[]>();
  let edit = $state<Combo>();

  function roll(n: 1 | 3) {
    const pool = new Map(freeOnly ? book.free : book.own);
    const out: Bey[] = [];
    for (let i = 0; i < n; i++) {
      const b = randomBey(pool, style || undefined);
      if (b) out.push(b);
    }
    rolled = out.length === n ? out : [];
    nothing = rolled.length ? '' : n === 3 && out.length ? "There aren't enough parts for three whole tops." : "There aren't enough parts for a whole top.";
  }

  const recs = $derived(new Map(records(app.d.battles, 'combo').map((r) => [r.key, r])));
  const saved = (b: Bey) => app.d.combos.some((c) => beyKey(c.bey) === beyKey(b));

  function keep(b: Bey) {
    app.d.combos.push({ id: uid(), name: '', note: '', bey: b, at: Date.now() });
    save();
    toast('Saved to your combos');
  }
  function deckIt() {
    const d = { ...newDeck(`Deck ${app.d.decks.length + 1}`), beys: rolled };
    undoable(`Made ${d.name}`, () => app.d.decks.push(d));
    go('d/' + d.id);
  }
  /** Whether a saved combo could be put together right now. */
  function status(b: Bey): string {
    const ps = beyParts(b);
    const none = ps.filter((p) => !book.own.get(p.id));
    if (none.length) return `Need ${none.map((p) => p.name).join(', ')}`;
    const busy = ps.filter((p) => !book.free.get(p.id));
    return busy.length ? `${busy.map((p) => p.name).join(', ')} in a deck` : 'Ready to build';
  }
  function done() {
    const c = edit!;
    edit = undefined;
    if (!isFull(c.bey)) return;
    const i = app.d.combos.findIndex((x) => x.id === c.id);
    if (i >= 0) app.d.combos[i] = $state.snapshot(c) as Combo;
    else app.d.combos.push($state.snapshot(c) as Combo);
    save();
  }
</script>

<TopBar title="Combos">
  {#if app.d.combos.length}<button class="icon-btn" aria-label="Share all combos" onclick={() => (share = app.d.combos)}><Icon name="share" /></button>{/if}
  <button class="icon-btn" aria-label="Paste combos" onclick={() => (paste = true)}><Icon name="paste" /></button>
  <a class="icon-btn" aria-label="Settings" href="#/settings"><Icon name="settings" /></a>
</TopBar>

<main class="page stack">
  <section class="card stack">
    <h2>Surprise me</h2>
    <label class="field"><span>System</span>
      <select class="input" bind:value={style}>
        <option value="">Any system</option>
        {#each STYLES as s (s.style)}<option value={s.style}>{s.label}</option>{/each}
      </select>
    </label>
    <label class="check"><input type="checkbox" bind:checked={freeOnly} /> Leave parts that are in decks alone</label>
    <div class="row">
      <button class="btn primary" onclick={() => roll(1)}>Random top</button>
      <button class="btn" onclick={() => roll(3)}>Random deck of 3</button>
    </div>
    <div class="stack" aria-live="polite">
      {#if nothing}<p class="note">{nothing} {freeOnly && app.d.decks.length ? 'Try including the parts in your decks, or add more.' : 'Add more parts first.'}</p>{/if}
      {#each rolled as b (b)}
        <div class="roll">
          <TopArt bey={b} size={84} />
          <div class="stack" style="gap:6px">
            <span class="name">{beyName(b)}</span>
            <Stats bey={b} />
            <div class="row">
              <button class="btn small" disabled={saved(b)} onclick={() => keep(b)}>{saved(b) ? 'Saved' : 'Save'}</button>
              {#if rolled.length === 1}<button class="btn small" onclick={() => (placing = b)}>Put in a deck</button>{/if}
            </div>
          </div>
        </div>
      {/each}
      {#if rolled.length === 3}<button class="btn" onclick={deckIt}>Make this a deck</button>{/if}
    </div>
  </section>

  <div class="section-head">
    <h2>Saved combos</h2>
    <span class="spacer"></span>
    <button class="linkish" onclick={() => (edit = { id: uid(), name: '', note: '', bey: newBey(), at: Date.now() })}>+ New combo</button>
  </div>
  {#if app.d.combos.length}
    <div class="list">
      {#each app.d.combos as c (c.id)}
        {@const r = recs.get(beyKey(c.bey))}
        <button class="item" onclick={() => (edit = $state.snapshot(c) as Combo)}>
          <TopArt bey={c.bey} size={52} />
          <span class="main">
            <span class="name">{c.name || beyName(c.bey)}</span>
            {#if c.name}<span class="sub">{beyName(c.bey)}</span>{/if}
            <span class="sub">{status(c.bey)}{c.note ? ` · ${c.note}` : ''}</span>
          </span>
          {#if r}<span class="tag num">{r.w}–{r.l} ({Math.round(rate(r) * 100)}%)</span>{/if}
        </button>
      {/each}
    </div>
  {:else}
    <p class="muted" style="margin:0 2px">Keep the tops you like here. Saving one doesn't use up its parts, so they stay free for decks.</p>
  {/if}
</main>

{#if edit}
  {@const c = edit}
  <Sheet onclose={done} label="Combo">
    <div class="stack">
      <h2>{beyName(c.bey) || 'New combo'}</h2>
      <BeyEditor bey={c.bey} onchange={(b) => (c.bey = b)} />
      {#if isFull(c.bey)}<Stats bey={c.bey} />{/if}
      <label class="field"><span>Nickname (optional)</span><input class="input" bind:value={c.name} /></label>
      <label class="field"><span>Notes</span><textarea class="input" rows="2" bind:value={c.note}></textarea></label>
      <div class="row">
        <button class="btn primary" disabled={!isFull(c.bey)} onclick={done}>Save</button>
        {#if isFull(c.bey)}
          <button class="btn" onclick={() => { const b = $state.snapshot(c.bey) as Bey; done(); placing = b; }}>Put in a deck</button>
          <button class="btn" onclick={() => { const k = $state.snapshot(c) as Combo; done(); share = [k]; }}>Share</button>
        {/if}
        {#if app.d.combos.some((x) => x.id === c.id)}
          <button class="btn ghost danger" onclick={() => { edit = undefined; undoable('Combo deleted', () => (app.d.combos = app.d.combos.filter((x) => x.id !== c.id))); }}>Delete</button>
        {/if}
      </div>
    </div>
  </Sheet>
{/if}
{#if placing}<PlaceSheet bey={placing} onclose={() => (placing = undefined)} />{/if}
{#if paste}<PasteSheet onclose={() => (paste = false)} />{/if}
{#if share}
  <ShareSheet title="Share combos" text={share.map((c) => [c.name, beyName(c.bey), c.note].filter(Boolean).join(': ')).join('\n')} shared={shareCombos($state.snapshot(share) as Combo[])} onclose={() => (share = undefined)} />
{/if}

<style>
  .roll {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 14px;
    padding-top: 12px;
    border-top: 1px solid var(--border);
  }
  .roll .name {
    font-size: 1.4rem;
  }
  .check {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
  }
  .check input {
    width: 22px;
    height: 22px;
    accent-color: var(--accent);
  }
</style>
