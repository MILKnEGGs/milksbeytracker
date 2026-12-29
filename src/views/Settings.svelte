<script lang="ts">
  import TopBar from '../components/TopBar.svelte';
  import { PARTS, UPDATED } from '../lib/catalog';
  import { backupJson, newData, parseBackup } from '../lib/data';
  import { fileStamp, shareFile } from '../lib/files';
  import { csv } from '../lib/share';
  import { app, isStandalone, replaceData, save, toast } from '../lib/store.svelte';
  import type { Data, ThemeMode } from '../lib/types';

  let { offlineReady }: { offlineReady: boolean } = $props();

  let fileInput: HTMLInputElement;
  const THEMES: [ThemeMode, string][] = [['auto', 'Match device'], ['light', 'Light'], ['dark', 'Dark']];

  const exportBackup = () =>
    shareFile(new File([backupJson($state.snapshot(app.d) as Data)], `beytracker-backup-${fileStamp()}.json`, { type: 'application/json' }), "Milk's Bey Tracker backup");
  const exportCsv = () => shareFile(new File([csv(app.d)], `beyblade-parts-${fileStamp()}.csv`, { type: 'text/csv' }), 'Beyblade X parts');

  async function importBackup(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    try {
      const d = parseBackup(await file.text());
      if (!confirm(`Replace everything on this device with this backup?\n\n${d.copies.length} parts, ${d.decks.length} decks, ${d.combos.length} combos, ${d.battles.length} battles.`)) return;
      await replaceData(d);
      toast('Backup restored');
    } catch (err) {
      alert((err as Error).message);
    }
  }

  async function eraseAll() {
    const typed = prompt("Erase ALL parts, decks, combos and battles on this device? This can't be undone.\n\nType ERASE to confirm.");
    if (typed?.trim().toUpperCase() !== 'ERASE') return;
    await replaceData({ ...newData(), settings: { ...$state.snapshot(app.d.settings) } });
    toast('Everything erased');
  }
</script>

<TopBar title="Settings" showBack />

<main class="page stack" style="gap:16px">
  <section class="card stack">
    <h3>Collecting</h3>
    <label class="toggle">
      <input type="checkbox" bind:checked={app.d.settings.usOnly} onchange={save} />
      <span><strong>Count US releases only</strong>
        <span class="muted small">Your progress and the Missing list skip parts only sold in Japan, unless you own them. Search always finds everything.</span></span>
    </label>
    <label class="field"><span>Points to win a match</span>
      <select class="input" bind:value={app.d.settings.target} onchange={save}>{#each [3, 4, 5, 7, 10] as n (n)}<option value={n}>{n}</option>{/each}</select>
    </label>
  </section>

  <section class="card stack">
    <h3>Look</h3>
    <div class="seg">
      {#each THEMES as [t, label] (t)}<button class:on={app.d.settings.theme === t} onclick={() => ((app.d.settings.theme = t), save())}>{label}</button>{/each}
    </div>
  </section>

  <section class="card stack">
    <h3>Backup and moving to another device</h3>
    <p class="muted small" style="margin:0">
      Everything is saved only on this device. A backup holds all of it, and importing one <strong>replaces</strong> what's here. To combine
      two phones instead, use Share on the Parts screen and Paste on the other phone.
    </p>
    <div class="row">
      <button class="btn primary" onclick={exportBackup}>Export backup</button>
      <button class="btn" onclick={() => fileInput.click()}>Import backup</button>
      <button class="btn" onclick={exportCsv}>Export spreadsheet (CSV)</button>
      <input bind:this={fileInput} type="file" accept=".json,application/json" hidden onchange={importBackup} />
    </div>
  </section>

  <section class="card stack">
    <h3>Install on your phone</h3>
    <p class="muted small" style="margin:0">
      {#if isStandalone}You're using the installed app{offlineReady ? ', and it works offline' : ''}.{:else}Add the app to your Home Screen so it opens like an app and works with no signal.{/if}
    </p>
    <a class="btn" href="#/install">How to install</a>
  </section>

  <section class="card stack">
    <h3>About the parts list</h3>
    <p class="muted small" style="margin:0">
      {PARTS.length} parts, last updated {new Date(UPDATED + 'T12:00').toLocaleDateString(undefined, { dateStyle: 'medium' })}. Names, weights and stats come from the
      <a href="https://beyblade.fandom.com" target="_blank" rel="noopener">Beyblade Wiki</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA</a>).
      This is a fan-made app, not connected to Hasbro or Takara Tomy.
    </p>
  </section>

  <section class="card stack">
    <h3>Start over</h3>
    <button class="btn danger" onclick={eraseAll}>Erase everything on this device</button>
  </section>

  <p class="muted small" style="text-align:center">Milk's Bey Tracker v{__APP_VERSION__}</p>
</main>

<style>
  .toggle {
    display: flex;
    gap: 12px;
  }
  .toggle input {
    flex: none;
    width: 22px;
    height: 22px;
    accent-color: var(--accent);
  }
  .toggle span span {
    display: block;
  }
</style>
