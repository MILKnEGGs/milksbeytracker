<script lang="ts">
  import AddSheet from '../components/AddSheet.svelte';
  import Icon from '../components/Icon.svelte';
  import PartSheet from '../components/PartSheet.svelte';
  import PasteSheet from '../components/PasteSheet.svelte';
  import ShareSheet from '../components/ShareSheet.svelte';
  import TopBar from '../components/TopBar.svelte';
  import { allParts, kindOne, KINDS, knows, otherName, part, partMatches } from '../lib/catalog';
  import { addCopies, completion, removeOne } from '../lib/data';
  import { shareParts } from '../lib/share';
  import { app, book, save, undoable } from '../lib/store.svelte';
  import type { Kind, Part } from '../lib/types';

  let kind = $state<Kind | 'all'>('all');
  let show = $state<'own' | 'missing' | 'all'>('own');
  let q = $state('');
  let open = $state<string>();
  let sheet = $state<'add' | 'paste' | 'share'>();

  const usOnly = $derived(app.d.settings.usOnly);
  const everything = $derived([...allParts(), ...[...book.own.keys()].filter((id) => !knows(id)).map(part)]);
  const rows = $derived(
    everything.filter((p) => {
      const n = book.own.get(p.id) ?? 0;
      if (kind !== 'all' && p.kind !== kind) return false;
      if (show === 'own' ? !n : show === 'missing' ? n || (usOnly && !p.us) : usOnly && !p.us && !n) return false;
      return partMatches(p, q) > 0;
    }),
  );
  const groups = $derived(KINDS.map((k) => ({ ...k, rows: rows.filter((p) => p.kind === k.kind), done: completion(app.d, k.kind, usOnly) })).filter((g) => g.rows.length));
  /** Sections with nothing owned, so the overview still shows where the collection stands. */
  const total = $derived(app.d.copies.length);

  const usage = (id: string) => (book.used.get(id) ?? []).filter((u) => u.ok).length;

  function minus(p: Part) {
    if ((book.own.get(p.id) ?? 0) === 1 || usage(p.id) === book.own.get(p.id)) undoable(`Removed one ${p.name}`, () => removeOne(app.d, p.id));
    else {
      removeOne(app.d, p.id);
      save();
    }
  }
  function plus(p: Part) {
    addCopies(app.d, [p.id]);
    save();
  }
</script>

<TopBar title="Parts" sub={total ? `${total} parts, ${book.own.size} different` : undefined}>
  {#if total}<button class="icon-btn" aria-label="Share your parts" onclick={() => (sheet = 'share')}><Icon name="share" /></button>{/if}
  <button class="icon-btn" aria-label="Paste" onclick={() => (sheet = 'paste')}><Icon name="paste" /></button>
  <a class="icon-btn" aria-label="Settings" href="#/settings"><Icon name="settings" /></a>
</TopBar>

<main class="page stack">
  {#if !total && show === 'own' && !q}
    <div class="empty">
      <h2>What's in your bey box?</h2>
      <p>Add a top by its name or the code on the box, and each of its parts is counted for you. US and Japanese names both work, and you can say a whole list out loud with your keyboard's microphone.</p>
      <div class="row" style="justify-content:center">
        <button class="btn primary" onclick={() => (sheet = 'add')}>Add your first top</button>
        <button class="btn" onclick={() => (sheet = 'paste')}>Paste a list</button>
      </div>
      <button class="linkish" onclick={() => (show = 'all')}>Browse every part</button>
    </div>
  {:else}
    <input class="input" type="search" placeholder="Search your parts" aria-label="Search parts" bind:value={q} />
    <div class="seg three" role="group" aria-label="Show">
      <button class:on={show === 'own'} aria-pressed={show === 'own'} onclick={() => (show = 'own')}>Owned</button>
      <button class:on={show === 'missing'} aria-pressed={show === 'missing'} onclick={() => (show = 'missing')}>Missing</button>
      <button class:on={show === 'all'} aria-pressed={show === 'all'} onclick={() => (show = 'all')}>All</button>
    </div>
    <div class="chips scroll">
      <button class="chip" class:on={kind === 'all'} onclick={() => (kind = 'all')}>Everything</button>
      {#each KINDS as k (k.kind)}<button class="chip" class:on={kind === k.kind} onclick={() => (kind = k.kind)}>{k.short}</button>{/each}
    </div>

    {#each groups as g (g.kind)}
      <div class="section-head">
        <h2>{g.many}</h2>
        <span class="spacer"></span>
        <span class="muted small num">{g.done.have} of {g.done.of}{usOnly ? ' US' : ''}</span>
      </div>
      <div class="bar"><i style="width:{g.done.of ? (g.done.have / g.done.of) * 100 : 0}%"></i></div>
      <div class="list">
        {#each g.rows as p (p.id)}
          {@const n = book.own.get(p.id) ?? 0}
          <div class="item t-{p.type}" class:none={!n}>
            <button class="main" onclick={() => (open = p.id)}>
              <span class="name">{p.name}{p.code ? ` (${p.code})` : ''}</span>
              <span class="sub">
                {#if p.type}<span class="type">{p.type}</span>{/if}
                {#if p.kind !== 'bit' && otherName(p.name, p.aka)}{p.type ? '·' : ''} {otherName(p.name, p.aka)}{/if}
                {#if !p.us && !p.custom}<span class="tag">Japan</span>{/if}
                {#if usage(p.id)}<span class="tag">{usage(p.id)} in decks</span>{/if}
                {#if app.d.wish.some((w) => w.part === p.id)}<span class="tag">Wishlist</span>{/if}
              </span>
            </button>
            <div class="step">
              {#if n}
                <button aria-label="Remove one {p.name} {kindOne(p.kind)}" onclick={() => minus(p)}><Icon name="minus" size={18} /></button>
                <strong class="num">{n}</strong>
              {/if}
              <button aria-label="Add one {p.name} {kindOne(p.kind)}" onclick={() => plus(p)}><Icon name="plus" size={18} /></button>
            </div>
          </div>
        {/each}
      </div>
    {:else}
      <p class="muted" style="text-align:center">
        {q ? `Nothing here matches “${q}”.` : show === 'missing' ? 'You have every one of these!' : 'None yet.'}
        {#if show === 'own'}<button class="linkish" onclick={() => (show = 'all')}>Look in every part</button>{/if}
      </p>
    {/each}
  {/if}
</main>

{#if total || show !== 'own'}<button class="fab" onclick={() => (sheet = 'add')}>+ Add</button>{/if}

{#if open}<PartSheet id={open} onclose={() => (open = undefined)} />{/if}
{#if sheet === 'add'}<AddSheet onclose={() => (sheet = undefined)} onpaste={() => (sheet = 'paste')} />{/if}
{#if sheet === 'paste'}<PasteSheet onclose={() => (sheet = undefined)} />{/if}
{#if sheet === 'share'}
  <ShareSheet
    title="Share your parts"
    text={`My Beyblade X parts (${total})\n` + KINDS.map((k) => ({ k, ps: [...book.own].filter(([id]) => part(id).kind === k.kind) })).filter((g) => g.ps.length).map((g) => `${g.k.many}: ${g.ps.map(([id, n]) => part(id).name + (n > 1 ? ` x${n}` : '')).join(', ')}`).join('\n')}
    shared={shareParts(app.d.copies)}
    onclose={() => (sheet = undefined)}
  />
{/if}

<style>
  .three button {
    flex: 1;
  }
  .none .name {
    font-weight: 600;
    color: var(--muted);
  }
  .step {
    flex: none;
    display: flex;
    align-items: center;
    gap: 2px;
  }
  .step strong {
    min-width: 1.6em;
    text-align: center;
    font-size: 1.1rem;
  }
  .step button {
    display: grid;
    place-items: center;
    width: 42px;
    height: 42px;
    border: 0;
    border-radius: 10px;
    background: var(--surface-2);
    cursor: pointer;
  }
</style>
