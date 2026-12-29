<script lang="ts">
  // Put a finished combo into a deck.
  import { beyName } from '../lib/catalog';
  import { newDeck } from '../lib/data';
  import { app, go, undoable } from '../lib/store.svelte';
  import type { Bey } from '../lib/types';
  import Sheet from './Sheet.svelte';

  let { bey, onclose }: { bey: Bey; onclose: () => void } = $props();

  function put(deckId: string | undefined, i: number) {
    const fresh = deckId ? undefined : newDeck(`Deck ${app.d.decks.length + 1}`);
    undoable(`Added ${beyName(bey)}`, () => {
      if (fresh) app.d.decks.push(fresh);
      app.d.decks.find((d) => d.id === (deckId ?? fresh!.id))!.beys[i] = $state.snapshot(bey) as Bey;
    });
    onclose();
    go('d/' + (deckId ?? fresh!.id));
  }
</script>

<Sheet {onclose} label="Put in a deck">
  <div class="stack">
    <h2>Put {beyName(bey)} in</h2>
    <button class="btn" onclick={() => put(undefined, 0)}>A new deck</button>
    {#each app.d.decks as d (d.id)}
      <h3>{d.name}</h3>
      <div class="stack" style="gap:6px">
        {#each d.beys as b, i (i)}
          <button class="btn" onclick={() => put(d.id, i)}>{beyName(b) ? `Replace ${beyName(b)}` : `Empty spot ${i + 1}`}</button>
        {/each}
      </div>
    {/each}
  </div>
</Sheet>
