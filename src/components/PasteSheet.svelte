<script lang="ts">
  // One box for everything pasted: a share code (deck, parts, wishlist, combos) or a plain list of parts.
  import { beyKey, beyName, beyParts, part } from '../lib/catalog';
  import { addCopies } from '../lib/data';
  import { adoptCustom, decode, hasCode, mapBey, mergeParts, readList, unknown, type Shared } from '../lib/share';
  import { app, go, undoable } from '../lib/store.svelte';
  import type { Maker } from '../lib/types';
  import Sheet from './Sheet.svelte';

  // `deck`: opened from the Decks screen to bring in a deck, so a plain list isn't taken as parts.
  let { deck = false, onclose }: { deck?: boolean; onclose: () => void } = $props();

  let fileInput = $state<HTMLInputElement>();
  async function readFile(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (file) text = await file.text();
  }

  let text = $state('');
  let got = $state.raw<Shared>();
  let error = $state('');
  let how = $state<'same' | 'add'>('same');
  let maker = $state<Maker>('');

  $effect(() => {
    const t = text;
    got = undefined;
    error = '';
    if (hasCode(t)) decode(t).then((s) => t === text && (got = s), (e: Error) => t === text && (error = e.message));
  });

  const list = $derived(deck || hasCode(text) ? [] : readList(text));
  const good = $derived(list.filter((l) => !l.problem));
  const total = $derived(good.reduce((n, l) => n + l.n * l.parts.length, 0));
  const strangers = $derived.by(() => {
    if (!got) return 0;
    const ids = got.t === 'deck' ? got.deck.beys.flatMap((b) => beyParts(b).map((p) => p.id)) : got.t === 'parts' ? got.rows.map((r) => r[0]) : got.t === 'wish' ? got.parts : got.combos.flatMap((c) => beyParts(c.bey).map((p) => p.id));
    return unknown(ids, got.c);
  });

  function addList() {
    undoable(`Added ${total} part${total === 1 ? '' : 's'}`, () => {
      for (const l of good) for (let i = 0; i < l.n; i++) addCopies(app.d, l.parts, { maker });
    });
    onclose();
  }

  function take() {
    const s = got!;
    if (s.t === 'deck') {
      undoable(`Added “${s.deck.name}”`, () => {
        const to = adoptCustom(app.d, s.c);
        app.d.decks.push({ ...s.deck, beys: s.deck.beys.map((b) => mapBey(b, to)) });
      });
      go('d/' + s.deck.id);
    } else if (s.t === 'parts') {
      undoable('Parts combined', () => {
        const to = adoptCustom(app.d, s.c);
        mergeParts(app.d, s.rows.map((r) => [to(r[0]), r[1], r[2], r[3]]), how);
      });
    } else if (s.t === 'wish') {
      undoable('Wishlist combined', () => {
        const to = adoptCustom(app.d, s.c);
        for (const id of s.parts.map(to)) if (!app.d.wish.some((w) => w.part === id)) app.d.wish.push({ part: id, note: '', at: Date.now() });
      });
      go('wishlist');
    } else {
      undoable('Combos added', () => {
        const to = adoptCustom(app.d, s.c);
        for (const c of s.combos) {
          const bey = mapBey(c.bey, to);
          if (!app.d.combos.some((m) => beyKey(m.bey) === beyKey(bey))) app.d.combos.push({ ...c, bey });
        }
      });
      go('combos');
    }
    onclose();
  }
</script>

<Sheet {onclose} label={deck ? 'Import a deck' : 'Paste'} full>
  <div class="stack">
    <h2>{deck ? 'Import a deck' : 'Paste'}</h2>
    <p class="muted" style="margin:0">
      {deck
        ? 'Paste the whole message someone sent you, or choose the deck file they saved.'
        : 'Paste a message someone shared from this app, or type a list with one thing per line: tops, product codes or single parts, in US or Japanese names.'}
    </p>
    {#if deck}
      <button class="btn" onclick={() => fileInput!.click()}>Choose a file</button>
      <input bind:this={fileInput} type="file" accept=".txt,text/plain" hidden onchange={readFile} />
    {/if}
    <!-- svelte-ignore a11y_autofocus -->
    <textarea class="input" rows="6" autofocus bind:value={text} placeholder={deck ? 'Paste the message here' : 'Sword Dran 3-60F x2\nBX-34\n9-60 ratchet\nLow Flat'} aria-label="Pasted text"></textarea>

    {#if error}<p class="note warn" role="alert">{error}</p>{/if}
    {#if deck && text.trim() && !hasCode(text)}
      <p class="note warn" role="alert">There's no deck code in that text. Ask for the whole message, including the part that starts with MBT:</p>
    {/if}
    {#if strangers}
      <p class="note warn">{strangers} part{strangers === 1 ? " isn't" : "s aren't"} in this version of the app. Update it to see the right name.</p>
    {/if}

    {#if got?.t === 'deck'}
      <h3>Deck: {got.deck.name}</h3>
      <ol class="plain">{#each got.deck.beys as b, i (i)}<li>{beyName(b) || 'Empty'}</li>{/each}</ol>
      <button class="btn primary" onclick={take}>Add this deck</button>
      {#if got.deck.note.trim()}<p class="desc">{got.deck.note.trim()}</p>{/if}
    {:else if got?.t === 'parts'}
      <h3>{got.rows.reduce((n, r) => n + r[1], 0)} parts</h3>
      <div class="seg">
        <button class:on={how === 'same'} onclick={() => (how = 'same')}>Same collection</button>
        <button class:on={how === 'add'} onclick={() => (how = 'add')}>Extra parts</button>
      </div>
      <p class="muted small" style="margin:0">
        {how === 'same'
          ? 'For two phones tracking the same pile. Anything missing here is added, and nothing is counted twice.'
          : 'For a different pile. Every part is added on top of what you have.'}
      </p>
      <button class="btn primary" onclick={take}>Combine</button>
    {:else if got?.t === 'wish'}
      <h3>Wishlist</h3>
      <p style="margin:0">{got.parts.map((p) => part(p).name).join(', ')}</p>
      <button class="btn primary" onclick={take}>Add to my wishlist</button>
    {:else if got?.t === 'combos'}
      <h3>{got.combos.length} combo{got.combos.length === 1 ? '' : 's'}</h3>
      <p style="margin:0">{got.combos.map((c) => beyName(c.bey)).join(', ')}</p>
      <button class="btn primary" onclick={take}>Add to my combos</button>
    {:else if list.length}
      <div class="seg" role="group" aria-label="Maker">
        <button class:on={maker === ''} onclick={() => (maker = '')}>Any maker</button>
        <button class:on={maker === 'Hasbro'} onclick={() => (maker = 'Hasbro')}>Hasbro</button>
        <button class:on={maker === 'Takara Tomy'} onclick={() => (maker = 'Takara Tomy')}>Takara Tomy</button>
      </div>
      <button class="btn primary" disabled={!total} onclick={addList}>Add {total} part{total === 1 ? '' : 's'}</button>
      <div>
        {#each list as l, i (i)}
          <div class="item">
            <div class="main">
              <span class="name">{l.n > 1 ? `${l.n} × ` : ''}{l.label}</span>
              <span class="sub">{l.problem ?? l.parts.map((p) => part(p).name).join(' · ')}</span>
            </div>
            {#if l.problem}<span class="tag warn">Skipped</span>{/if}
          </div>
        {/each}
      </div>
    {/if}
  </div>
</Sheet>

<style>
  .desc {
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
