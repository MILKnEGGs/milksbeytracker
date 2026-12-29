<script lang="ts">
  import { allParts, KINDS, norm, partNames } from '../lib/catalog';
  import { addCopies, cleanPart, uid } from '../lib/data';
  import { app, save, toast } from '../lib/store.svelte';
  import type { BeyType, Kind } from '../lib/types';
  import Sheet from './Sheet.svelte';

  let { name: start = '', onclose }: { name?: string; onclose: () => void } = $props();
  // svelte-ignore state_referenced_locally
  let name = $state(start);
  let kind = $state<Kind>('blade');
  let type = $state<BeyType | ''>('');
  let code = $state('');
  let aka = $state('');

  const twin = $derived(name.trim() ? allParts().find((p) => p.kind === kind && partNames(p).some((n) => norm(n) === norm(name))) : undefined);
  const coded = $derived(['bit', 'rbit', 'assist', 'over'].includes(kind));

  function add(e: Event) {
    e.preventDefault();
    const p = cleanPart({ id: `${kind}-x${uid()}`, kind, name, type, code: coded ? code.trim() : '', aka: aka.trim() ? [aka.trim()] : undefined });
    if (!p) return;
    app.d.custom.push(p);
    addCopies(app.d, [p.id]);
    save();
    toast(`${p.name} added`);
    onclose();
  }
</script>

<Sheet {onclose} label="Add a part by hand">
  <form class="stack" onsubmit={add}>
    <h2>Add a part by hand</h2>
    <p class="muted" style="margin:0">For parts too new for the built-in list.</p>
    <label class="field"><span>Part type</span>
      <select class="input" bind:value={kind}>{#each KINDS as k (k.kind)}<option value={k.kind}>{k.one}</option>{/each}</select>
    </label>
    <label class="field"><span>Name</span><input class="input" bind:value={name} required /></label>
    {#if twin}<p class="note warn">That's already in the list as {twin.name}. Search for it to add one.</p>{/if}
    <label class="field"><span>Other name, like the Japanese one (optional)</span><input class="input" bind:value={aka} /></label>
    {#if coded}<label class="field"><span>Letter code, like LF (optional)</span><input class="input" bind:value={code} maxlength="3" /></label>{/if}
    <label class="field"><span>Type (optional)</span>
      <select class="input" bind:value={type}>
        <option value="">Not set</option>
        {#each ['Attack', 'Defense', 'Stamina', 'Balance'] as t (t)}<option>{t}</option>{/each}
      </select>
    </label>
    <button class="btn primary" disabled={!name.trim() || !!twin}>Add part</button>
  </form>
</Sheet>
