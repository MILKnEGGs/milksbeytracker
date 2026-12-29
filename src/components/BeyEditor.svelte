<script lang="ts">
  // The slots of one top: its system, and a picker for every part.
  import { kindOne, part, slotsOf, STYLES } from '../lib/catalog';
  import type { Bey, Kind, Style } from '../lib/types';
  import PartPicker from './PartPicker.svelte';

  let {
    bey,
    reserve = false,
    any = false,
    missing = [],
    onchange,
    onpart,
  }: {
    bey: Bey;
    reserve?: boolean;
    any?: boolean;
    /** Slots whose part isn't available. */
    missing?: Kind[];
    onchange: (b: Bey) => void;
    /** Overrides how a part goes into a slot (decks move it from wherever it was). */
    onpart?: (kind: Kind, id: string | undefined) => void;
  } = $props();

  let picking = $state<Kind>();

  /** Switches system, keeping every part that still has a slot. */
  function shape(style: Style, solo: boolean) {
    const b: Bey = { style, solo: solo && style !== 'uxi', parts: {} };
    for (const k of slotsOf(b)) if (bey.parts[k]) b.parts[k] = bey.parts[k];
    onchange(b);
  }

  function put(id: string | undefined) {
    const k = picking!;
    picking = undefined;
    if (onpart) return onpart(k, id);
    const parts = { ...bey.parts };
    if (id) parts[k] = id;
    else delete parts[k];
    onchange({ ...bey, parts });
  }
</script>

<label class="field">
  <span>System</span>
  <select class="input" value={bey.style} onchange={(e) => shape(e.currentTarget.value as Style, bey.solo)}>
    {#each STYLES as s (s.style)}<option value={s.style}>{s.label}</option>{/each}
  </select>
  <span class="sub" style="font-weight:400">{STYLES.find((s) => s.style === bey.style)!.hint}</span>
</label>

<div class="slots">
  {#each slotsOf(bey) as k (k)}
    {@const p = bey.parts[k] ? part(bey.parts[k]!) : undefined}
    <button class="slot t-{p?.type}" class:bad={missing.includes(k)} class:blank={!p} onclick={() => (picking = k)}>
      <span class="sub">{kindOne(k)}</span>
      <span class="name">{p ? p.name : 'Choose'}</span>
      {#if missing.includes(k)}<span class="tag warn">No free copy</span>{/if}
    </button>
  {/each}
</div>

{#if bey.style !== 'uxi'}
  <button class="linkish" onclick={() => shape(bey.style, !bey.solo)}>
    {bey.solo ? 'Use a separate ratchet and bit' : 'Use a one-piece ratchet + bit'}
  </button>
{/if}

{#if picking}
  <PartPicker kind={picking} current={bey.parts[picking]} {reserve} {any} onpick={put} onclose={() => (picking = undefined)} />
{/if}

<style>
  .slots {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    gap: 8px;
  }
  .slot {
    display: grid;
    align-content: start;
    justify-items: start;
    gap: 2px;
    min-height: 62px;
    padding: 8px 12px;
    border: 1.5px solid var(--border);
    border-radius: 10px;
    background: var(--bg);
    text-align: left;
    cursor: pointer;
  }
  .blank {
    border-style: dashed;
  }
  .blank .name {
    color: var(--accent);
  }
  .bad {
    border-color: var(--gold);
  }
</style>
