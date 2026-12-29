<script lang="ts">
  // A text box that is always as tall as its text. A hidden copy of the text sets the height, so the page
  // doesn't jump while typing.
  let { value = $bindable(), placeholder = '', oninput }: { value: string; placeholder?: string; oninput?: () => void } = $props();
</script>

<span class="grow">
  <span class="input copy" aria-hidden="true">{value || placeholder}{'\n\u200b'}</span>
  <textarea class="input" bind:value {placeholder} {oninput}></textarea>
</span>

<style>
  .grow {
    display: grid;
  }
  .grow > * {
    grid-area: 1 / 1;
    min-width: 0;
    line-height: 1.45;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .copy {
    visibility: hidden;
    min-height: 120px;
  }
  textarea.input {
    height: 100%;
    resize: none;
    overflow: hidden;
  }
</style>
