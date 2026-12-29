<script lang="ts">
  // What Quick add made of the words: check it, fix any line, then add the lot.
  import { search, part, type Hit } from '../lib/catalog';
  import type { Heard } from '../lib/speech';
  import Icon from './Icon.svelte';

  let { heard, onadd }: { heard: Heard[]; onadd: (rows: { n: number; parts: string[] }[]) => void } = $props();

  interface Fix {
    n?: number;
    off?: boolean;
    pick?: { label: string; parts: string[] };
  }
  /** Changes by the words they belong to, so they stay put while more is dictated. */
  let fixes = $state<Record<string, Fix>>({});
  let fixing = $state('');
  let q = $state('');

  const rows = $derived.by(() => {
    const seen: Record<string, number> = {};
    return heard
      .map((h) => {
        const key = `${h.text.toLowerCase()}#${(seen[h.text.toLowerCase()] = (seen[h.text.toLowerCase()] ?? 0) + 1)}`;
        const f = fixes[key] ?? {};
        return { key, h, off: f.off, n: f.n ?? h.n, label: f.pick?.label ?? h.label, parts: f.pick?.parts ?? h.parts, guess: h.guess && !f.pick, problem: f.pick ? undefined : h.problem };
      })
      .filter((r) => !r.off);
  });
  const good = $derived(rows.filter((r) => !r.problem));
  const total = $derived(good.reduce((n, r) => n + r.n * r.parts.length, 0));

  const set = (key: string, f: Fix) => (fixes[key] = { ...fixes[key], ...f });
  function change(r: (typeof rows)[number]) {
    fixing = fixing === r.key ? '' : r.key;
    q = r.parts.length ? part(r.parts[0]).name : r.h.text;
  }
  function pick(h: Hit) {
    set(fixing, { pick: h.top ? { label: h.top.name, parts: h.top.parts } : { label: h.part!.name, parts: [h.part!.id] } });
    fixing = '';
  }
  const options = $derived(fixing ? search(q).filter((h) => !h.product).slice(0, 8) : []);
</script>

<div class="row head">
  <h3>Here's what I heard</h3>
  <span class="spacer"></span>
  <button class="btn primary" disabled={!total} onclick={() => onadd(good.map((r) => ({ n: r.n, parts: r.parts })))}>Add {total} part{total === 1 ? '' : 's'}</button>
</div>
<ul>
  {#each rows as r (r.key)}
    <li class:lost={!!r.problem}>
      <div class="line">
        <button class="main" aria-expanded={fixing === r.key} onclick={() => change(r)}>
          <span class="name">{r.label}</span>
          {#if r.problem}<span class="sub">{r.problem}. Tap to find it.</span>
          {:else}
            {#if r.parts.length > 1}<span class="sub">{r.parts.map((p) => part(p).name).join(' · ')}</span>{/if}
            <span class="sub">
              {#if r.guess}<span class="tag warn">Heard “{r.h.text}”</span>{/if}
              <span class="change">Change</span>
            </span>
          {/if}
        </button>
        {#if !r.problem}
          <div class="qty">
            <button aria-label="One fewer {r.label}" disabled={r.n < 2} onclick={() => set(r.key, { n: r.n - 1 })}><Icon name="minus" size={16} /></button>
            <strong class="num">{r.n}</strong>
            <button aria-label="One more {r.label}" onclick={() => set(r.key, { n: r.n + 1 })}><Icon name="plus" size={16} /></button>
          </div>
        {/if}
        <button class="x" aria-label="Leave out {r.label}" onclick={() => set(r.key, { off: true })}><Icon name="x" size={18} /></button>
      </div>
      {#if fixing === r.key}
        <div class="fix">
          <input class="input" type="search" aria-label="Find the right one" bind:value={q} />
          {#each options as o (o.top?.id ?? o.part!.id)}
            <button class="opt" onclick={() => pick(o)}>
              <span class="name">{o.top?.name ?? o.part!.name}</span>
              <span class="sub">{o.top ? 'Whole top' : 'Just this part'}</span>
            </button>
          {:else}<p class="muted small">Nothing matches “{q}”.</p>{/each}
        </div>
      {/if}
    </li>
  {/each}
</ul>

<style>
  .head {
    margin-top: 12px;
  }
  h3 {
    margin: 0;
  }
  ul {
    list-style: none;
    margin: 8px 0 0;
    padding: 0;
  }
  li {
    border-top: 1px solid var(--border);
  }
  .line {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 6px 0;
  }
  .main,
  .opt {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    padding: 4px;
    border: 0;
    background: none;
    text-align: left;
    cursor: pointer;
  }
  .name,
  .sub {
    display: block;
  }
  .lost .name {
    color: var(--muted);
  }
  .tag {
    display: inline-block;
    white-space: normal;
    margin-right: 4px;
  }
  .change {
    color: var(--accent);
    font-weight: 600;
  }
  .qty {
    flex: none;
    display: flex;
    align-items: center;
  }
  .qty strong {
    min-width: 1.5em;
    text-align: center;
  }
  .qty button,
  .x {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border: 0;
    border-radius: 10px;
    background: var(--surface-2);
    cursor: pointer;
  }
  .qty button:disabled {
    opacity: 0.4;
  }
  .x {
    flex: none;
    background: none;
    color: var(--muted);
  }
  .fix {
    margin: 0 0 10px 10px;
    padding-left: 10px;
    border-left: 3px solid var(--border);
  }
  .opt {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    width: 100%;
    border-bottom: 1px solid var(--border);
  }
</style>
