<script lang="ts">
  import { beySums } from '../lib/catalog';
  import type { Bey } from '../lib/types';

  let { bey }: { bey: Bey } = $props();
  const s = $derived(beySums(bey));
  const ROWS = ['Attack', 'Defense', 'Stamina'] as const;
</script>

<div class="stats num">
  {#each ROWS as r, i (r)}
    <span class="lab">{r}</span>
    <span class="bar t-{r}"><i style="width:{Math.min(100, s.stats[i] / 1.4)}%"></i></span>
    <span class="v">{s.stats[i]}</span>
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
    background: var(--t);
  }
</style>
