<script lang="ts">
  import { safeName, shareFile } from '../lib/files';
  import { encode, type Shared } from '../lib/share';
  import { toast } from '../lib/store.svelte';
  import Sheet from './Sheet.svelte';

  // `file`: also offer saving the message as a file with this name.
  let { title, text, shared, file, onclose }: { title: string; text: string; shared: Shared; file?: string; onclose: () => void } = $props();

  let message = $state('');
  $effect(() => {
    encode(shared).then((code) => (message = `${text}\n\nOpen Milk's Bey Tracker, tap ${shared.t === 'deck' ? 'Import on the Decks screen' : 'Paste'}, and paste this whole message:\n${code}`));
  });

  async function copy(what: string, done: string) {
    try {
      await navigator.clipboard.writeText(what);
      toast(done);
      onclose();
    } catch {
      alert('Copying was blocked. Press and hold the text to copy it.');
    }
  }
  async function send() {
    try {
      await navigator.share({ text: message });
      onclose();
    } catch (err) {
      if ((err as DOMException).name !== 'AbortError') copy(message, 'Copied. Paste it into a message');
    }
  }
  async function toFile() {
    if (await shareFile(new File([message], safeName(file!) + '.txt', { type: 'text/plain' }), file)) onclose();
  }
</script>

<Sheet {onclose} label={title}>
  <div class="stack">
    <h2>{title}</h2>
    <textarea class="input" rows="7" readonly value={message} aria-label="Message to share"></textarea>
    <div class="row">
      {#if 'share' in navigator}<button class="btn primary" disabled={!message} onclick={send}>Share</button>{/if}
      <button class="btn" disabled={!message} onclick={() => copy(message, 'Copied. Paste it into a message')}>Copy</button>
      {#if file}<button class="btn" disabled={!message} onclick={toFile}>Save as a file</button>{/if}
      <button class="btn ghost" onclick={() => copy(text, 'Copied the list')}>Copy without the code</button>
    </div>
  </div>
</Sheet>
