<script lang="ts">
  // Pick the top someone is battling with: from decks, saved combos, recent battles, or built on the spot.
  import { beyKey, beyName, isFull, newBey } from '../lib/catalog';
  import { app } from '../lib/store.svelte';
  import type { Bey } from '../lib/types';
  import BeyEditor from './BeyEditor.svelte';
  import Sheet from './Sheet.svelte';
  import TopArt from './TopArt.svelte';

  let { onpick, onclose }: { onpick: (b: Bey | undefined) => void; onclose: () => void } = $props();

  let building = $state.raw<Bey>();

  const groups = $derived.by(() => {
    const seen = new Set<string>();
    const fresh = (list: Bey[]) => list.filter((b) => isFull(b) && !seen.has(beyKey(b)) && seen.add(beyKey(b)));
    return [
      ...app.d.decks.map((d) => ({ name: d.name, beys: fresh(d.beys) })),
      { name: 'Saved combos', beys: fresh(app.d.combos.map((c) => c.bey)) },
      { name: 'Used in battles', beys: fresh(app.d.battles.toReversed().flatMap((b) => [b.a.bey, b.b.bey].filter((x) => !!x))).slice(0, 12) },
    ].filter((g) => g.beys.length);
  });
</script>

<Sheet {onclose} label="Choose a top" full>
  <div class="stack">
    {#if building}
      <h2>Build a top</h2>
      <BeyEditor bey={building} any onchange={(b) => (building = b)} />
      <button class="btn primary" disabled={!isFull(building)} onclick={() => onpick(building)}>Use {beyName(building) || 'this top'}</button>
      <button class="btn" onclick={() => (building = undefined)}>Back</button>
    {:else}
      <h2>Choose a top</h2>
      <div class="row">
        <button class="btn" onclick={() => (building = newBey())}>Build one</button>
        <button class="btn" onclick={() => onpick(undefined)}>Don't track the top</button>
      </div>
      {#each groups as g, gi (gi)}
        <div>
          <h3>{g.name}</h3>
          {#each g.beys as b (beyKey(b))}
            <button class="item" style="padding-inline:4px" onclick={() => onpick($state.snapshot(b) as Bey)}>
              <TopArt bey={b} size={44} /><span class="name">{beyName(b)}</span>
            </button>
          {/each}
        </div>
      {:else}
        <p class="muted">Tops from your decks and saved combos show up here.</p>
      {/each}
    {/if}
  </div>
</Sheet>
