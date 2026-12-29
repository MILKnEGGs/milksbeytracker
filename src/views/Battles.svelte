<script lang="ts">
  import ChooseBey from '../components/ChooseBey.svelte';
  import Icon from '../components/Icon.svelte';
  import TopArt from '../components/TopArt.svelte';
  import TopBar from '../components/TopBar.svelte';
  import { beyName } from '../lib/catalog';
  import { FINISHES, matchScore, POINTS, rate, records, uid } from '../lib/data';
  import { app, save, toast, undoable } from '../lib/store.svelte';
  import type { Battle, Finish, Side } from '../lib/types';

  type Who = 'a' | 'b';
  let choosing = $state<Who>();
  let tab = $state<'combo' | 'part' | 'player' | 'log'>('combo');
  let shown = $state(30);

  const m = $derived(app.d.match);
  const score = $derived(matchScore(app.d, m.id));
  const target = $derived(app.d.settings.target);
  const winner = $derived<Who | undefined>(score.a >= target ? 'a' : score.b >= target ? 'b' : undefined);
  const label = (s: Side, k: Who) => s.who.trim() || (k === 'a' ? 'Player 1' : 'Player 2');
  const names = $derived([...new Set(app.d.battles.flatMap((b) => [b.a.who.trim(), b.b.who.trim()]).filter(Boolean))]);
  const recs = $derived(tab === 'log' ? [] : records(app.d.battles, tab));

  function log(win: Battle['win'], how?: Finish) {
    const s = $state.snapshot(m);
    app.d.battles.push({ id: uid(), at: Date.now(), match: s.id, a: s.a, b: s.b, win, ...(how ? { how } : {}) });
    save();
  }
  function undo() {
    const i = app.d.battles.findLastIndex((b) => b.match === m.id);
    if (i >= 0) app.d.battles.splice(i, 1);
    save();
  }
  function next() {
    app.d.match.id = uid();
    save();
    toast('New match. Same players and tops');
  }
  const when = (t: number) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const howText = (b: Battle) => (b.how ? `${FINISHES.find((f) => f.how === b.how)!.label} finish` : 'won');
</script>

<TopBar title="Battles">
  <a class="icon-btn" aria-label="Settings" href="#/settings"><Icon name="settings" /></a>
</TopBar>

<main class="page stack">
  <section class="card stack">
    <div class="versus">
      {#each ['a', 'b'] as const as k (k)}
        <div class="side">
          <input class="input" list="players" placeholder={k === 'a' ? 'Player 1' : 'Player 2'} aria-label="{k === 'a' ? 'First' : 'Second'} player's name" bind:value={app.d.match[k].who} oninput={save} />
          <span class="points num" class:win={winner === k} aria-label="{label(m[k], k)} has {score[k]} points">{score[k]}</span>
          <button class="pick" onclick={() => (choosing = k)}>
            <TopArt bey={m[k].bey} size={72} />
            <span class="name">{m[k].bey ? beyName(m[k].bey!) : 'Choose a top'}</span>
          </button>
          <div class="fins">
            {#each FINISHES as f (f.how)}
              <button class="btn small" disabled={!!winner} aria-label="{label(m[k], k)} wins by {f.label} finish, {POINTS[f.how]} points" onclick={() => log(k, f.how)}>
                {f.label} <span class="num muted">+{POINTS[f.how]}</span>
              </button>
            {/each}
          </div>
        </div>
      {/each}
    </div>
    <datalist id="players">{#each names as n (n)}<option value={n}></option>{/each}</datalist>
    <p class="status" aria-live="polite">
      {#if winner}<strong>{label(m[winner], winner)} wins the match, {score[winner]} to {score[winner === 'a' ? 'b' : 'a']}!</strong>{:else}First to {target} points. Tap how the winner won.{/if}
    </p>
    <div class="row" style="justify-content:center">
      {#if !winner}<button class="btn small" onclick={() => log('draw')}>Draw</button>{/if}
      <button class="btn small" disabled={!score.n} onclick={undo}>Undo last</button>
      <button class="btn small" class:primary={!!winner} disabled={!score.n} onclick={next}>New match</button>
    </div>
  </section>

  {#if app.d.battles.length}
    <div class="seg">
      <button class:on={tab === 'combo'} onclick={() => (tab = 'combo')}>Tops</button>
      <button class:on={tab === 'part'} onclick={() => (tab = 'part')}>Parts</button>
      <button class:on={tab === 'player'} onclick={() => (tab = 'player')}>Players</button>
      <button class:on={tab === 'log'} onclick={() => (tab = 'log')}>History</button>
    </div>
    <div class="list">
      {#if tab === 'log'}
        {#each app.d.battles.toReversed().slice(0, shown) as b (b.id)}
          <div class="item">
            <div class="main">
              {#if b.win === 'draw'}
                <strong>{label(b.a, 'a')} and {label(b.b, 'b')} drew</strong>
              {:else}
                <strong>{label(b[b.win], b.win)} beat {label(b[b.win === 'a' ? 'b' : 'a'], b.win === 'a' ? 'b' : 'a')}</strong>
              {/if}
              <span class="sub">
                {b.win === 'draw' ? '' : howText(b) + ' · '}{when(b.at)}
                {#if b.a.bey || b.b.bey}<br />{b.a.bey ? beyName(b.a.bey) : 'Unknown top'} vs {b.b.bey ? beyName(b.b.bey) : 'unknown top'}{/if}
              </span>
            </div>
            <button class="btn small ghost" aria-label="Delete this battle" onclick={() => undoable('Battle deleted', () => (app.d.battles = app.d.battles.filter((x) => x.id !== b.id)))}><Icon name="trash" size={18} /></button>
          </div>
        {/each}
      {:else}
        {#each recs.slice(0, shown) as r (r.key)}
          <div class="item">
            {#if r.bey}<TopArt bey={r.bey} size={44} />{/if}
            <div class="main">
              <span class="name">{r.label}</span>
              <span class="sub">
                {r.w} won, {r.l} lost{r.d ? `, ${r.d} drawn` : ''}{#if r.w && Object.keys(r.how).length}&nbsp;· {FINISHES.filter((f) => r.how[f.how]).map((f) => `${r.how[f.how]} ${f.label.toLowerCase()}`).join(', ')}{/if}
              </span>
            </div>
            <strong class="pct num">{r.w + r.l ? Math.round(rate(r) * 100) + '%' : '–'}</strong>
          </div>
        {:else}
          <p class="muted" style="padding:0 14px">{tab === 'player' ? 'Type names above to track players.' : 'Choose tops above before you battle to track how they do.'}</p>
        {/each}
      {/if}
    </div>
    {#if (tab === 'log' ? app.d.battles.length : recs.length) > shown}<button class="btn" onclick={() => (shown += 50)}>Show more</button>{/if}
  {/if}
</main>

{#if choosing}
  <ChooseBey onpick={(b) => { app.d.match[choosing!].bey = b; choosing = undefined; save(); }} onclose={() => (choosing = undefined)} />
{/if}

<style>
  .versus {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }
  .side {
    display: grid;
    gap: 8px;
    align-content: start;
  }
  .points {
    font-family: var(--display);
    font-style: italic;
    font-weight: 700;
    font-size: 4.5rem;
    line-height: 0.9;
    text-align: center;
  }
  .points.win {
    color: var(--accent);
  }
  .pick {
    display: grid;
    justify-items: center;
    align-content: start;
    gap: 4px;
    padding: 6px 0;
    border: 0;
    background: none;
    cursor: pointer;
  }
  /* Two lines either way, so both players' buttons line up. */
  .pick .name {
    min-height: 2.3em;
  }
  .fins {
    display: grid;
    gap: 6px;
  }
  .fins .btn {
    min-height: 44px;
    justify-content: space-between;
  }
  .status {
    margin: 0;
    text-align: center;
  }
  .pct {
    font-size: 1.15rem;
  }
</style>
