<script lang="ts">
  // A drawing of a top seen from above: the blade's shape follows its type, and the ring behind it has as many
  // points as the ratchet really has (3-60 has 3). Original line art, not a picture of the toy.
  import { beyType, part } from '../lib/catalog';
  import type { Bey, BeyType } from '../lib/types';

  let { bey, size = 72 }: { bey?: Bey; size?: number } = $props();

  const type = $derived(bey ? beyType(bey) : undefined);
  const teeth = $derived.by(() => {
    const r = bey?.parts.ratchet ? part(bey.parts.ratchet).name : '';
    return /^\d/.test(r) ? Number(r[0]) : 0;
  });
  const left = $derived(!!bey?.parts.blade && !!part(bey.parts.blade).left);

  const WING: Record<BeyType | 'none', { n: number; d: string }> = {
    Attack: { n: 3, d: 'M0-44C18-44 32-36 41-20L27-13C22-23 12-29 0-29Z' },
    Defense: { n: 8, d: 'M-10-41 10-41 15-29-15-29Z' },
    Stamina: { n: 2, d: 'M-41-6A41.500 41.500 0 0 1 41-6L29-5A29.500 29.500 0 0 0-29-5Z' },
    Balance: { n: 4, d: 'M-6-42C10-43 22-38 29-30L20-20C14-26 5-29-6-29Z' },
    none: { n: 2, d: 'M-40 0A40 40 0 0 1 40 0' },
  };
  const wing = $derived(WING[type ?? 'none']);
  const turns = (n: number) => Array.from({ length: n }, (_, i) => (360 / n) * i);
</script>

<svg width={size} height={size} viewBox="-48 -48 96 96" class="art t-{type}" class:blank={!type} aria-hidden="true">
  <g transform={left ? 'scale(-1 1)' : undefined}>
    {#each turns(teeth) as a (a)}
      <path d="M-5-47 5-47 8-36-8-36Z" transform="rotate({a + 180 / (teeth || 1)})" class="tooth" />
    {/each}
    {#each turns(wing.n) as a (a)}
      <path d={wing.d} transform="rotate({a})" class="wing" />
    {/each}
    <circle r="24" class="ring" />
    {#if type}<path d="M-9-9 9 9M9-9-9 9" class="x" />{/if}
  </g>
</svg>

<style>
  .art {
    flex: none;
    display: block;
  }
  .wing {
    fill: var(--t);
  }
  .tooth {
    fill: var(--muted);
    opacity: 0.55;
  }
  .ring {
    fill: var(--surface);
    stroke: var(--t, var(--border));
    stroke-width: 4;
  }
  .x {
    stroke: var(--text);
    stroke-width: 6;
    stroke-linecap: round;
  }
  .blank .wing {
    fill: none;
    stroke: var(--muted);
    opacity: 0.6;
    stroke-width: 3;
    stroke-dasharray: 7 6;
  }
</style>
