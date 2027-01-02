<script lang="ts">
  import { beySums, PARTS } from '../lib/catalog';
  import type { Bey } from '../lib/types';

  let { bey }: { bey: Bey } = $props();
  const s = $derived(beySums(bey));
  // Rush and Burst come from the bit alone, so their bars fill up at the best bit's number.
  const best = (k: 'rush' | 'burst') => Math.max(...PARTS.map((p) => p[k] ?? 0));
  const MAX = [140, 140, 140, best('rush'), best('burst')];
  const rows = $derived([...s.stats, s.rush, s.burst]);
  const ROWS = ['Attack', 'Defense', 'Stamina', 'Rush', 'Burst'] as const;
</script>

<div class="stats num">
  {#each ROWS as r, i (r)}
    <span class="lab">{r}</span>
    <span class="bar t-{r}"><i style="width:{Math.min(100, ((rows[i] ?? 0) / MAX[i]) * 100)}%"></i></span>
    <span class="v">{rows[i] ?? '–'}</span>
  {/each}
</div>
<span class="sub num">About {s.wt} g{s.partial ? ' · some numbers aren’t known yet' : ''}</span>

<style>
  .stats {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 4px 10px;
    font-size: 0.88rem;
  }
  .lab {
    color: var(--muted);
  }
  .v {
    font-weight: 700;
    text-align: right;
  }
  .bar > i {
    background: var(--t, var(--accent));
  }
</style>
