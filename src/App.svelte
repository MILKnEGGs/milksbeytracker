<script lang="ts">
  import { registerSW } from 'virtual:pwa-register';
  import Icon from './components/Icon.svelte';
  import { requestPersistence } from './lib/db';
  import { app, dismissToast, isStandalone, router, toast, toasts } from './lib/store.svelte';
  import { setThemeMode } from './lib/theme';
  import Install from './views/Install.svelte';
  import Battles from './views/Battles.svelte';
  import Combos from './views/Combos.svelte';
  import DeckPage from './views/DeckPage.svelte';
  import Decks from './views/Decks.svelte';
  import Parts from './views/Parts.svelte';
  import Settings from './views/Settings.svelte';
  import Wishlist from './views/Wishlist.svelte';

  let updateReady = $state(false);
  let offlineReady = $state(false);
  const updateSW = registerSW({
    onNeedRefresh: () => (updateReady = true),
    onOfflineReady() {
      offlineReady = true;
      if (isStandalone) toast('✓ Ready to use offline', undefined, 4000);
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      if (registration.active) offlineReady = true;
      // Check for a new version hourly while the app stays open. Failures (no signal) are harmless.
      setInterval(() => registration.update().catch(() => {}), 60 * 60 * 1000);
    },
  });
  requestPersistence();

  $effect(() => setThemeMode(app.d.settings.theme));

  const r = $derived(router.route);
  const TABS = [
    { page: 'parts', href: '#/', ico: 'parts', label: 'Parts' },
    { page: 'decks', href: '#/decks', ico: 'deck', label: 'Decks' },
    { page: 'combos', href: '#/combos', ico: 'combo', label: 'Combos' },
    { page: 'battles', href: '#/battles', ico: 'battle', label: 'Battles' },
    { page: 'wishlist', href: '#/wishlist', ico: 'star', label: 'Wishlist' },
  ] as const;
  const showTabs = $derived(TABS.some((t) => t.page === r.page));
</script>

{#if r.page === 'deck'}
  {#key r.arg}<DeckPage id={r.arg ?? ''} />{/key}
{:else if r.page === 'decks'}
  <Decks />
{:else if r.page === 'combos'}
  <Combos />
{:else if r.page === 'battles'}
  <Battles />
{:else if r.page === 'wishlist'}
  <Wishlist />
{:else if r.page === 'settings'}
  <Settings {offlineReady} />
{:else if r.page === 'install'}
  <Install />
{:else}
  <Parts />
{/if}

{#if updateReady}
  <div class="update" role="status">
    <span>A new version is ready.</span>
    <button class="btn small primary" onclick={() => updateSW(true)}>Update</button>
    <button class="btn small ghost" onclick={() => (updateReady = false)}>Later</button>
  </div>
{/if}

{#if showTabs}
  <nav class="tabbar">
    {#each TABS as t (t.page)}
      <a href={t.href} class:active={r.page === t.page} aria-current={r.page === t.page ? 'page' : undefined}>
        <span class="ico"><Icon name={t.ico} size={25} /></span>{t.label}
      </a>
    {/each}
  </nav>
{/if}

<div class="toasts" aria-live="polite">
  {#each toasts as t (t.id)}
    <div class="toast">
      <span>{t.text}</span>
      {#if t.action}
        <button onclick={() => (t.action!.run(), dismissToast(t.id))}>{t.action.label}</button>
      {/if}
    </div>
  {/each}
</div>

<style>
  .update {
    position: fixed;
    left: 12px;
    right: 12px;
    top: calc(66px + env(safe-area-inset-top));
    z-index: 40;
    max-width: 616px;
    margin: 0 auto;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    padding: 10px 14px;
    border-radius: 16px;
    background: var(--surface);
    box-shadow: 0 8px 24px rgb(0 0 0 / 15%);
    font-weight: 800;
  }
  .update span {
    flex: 1;
  }
  .ico {
    position: relative;
    display: inline-grid;
  }
</style>
