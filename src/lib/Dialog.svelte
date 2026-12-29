<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2024, 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import type { Snippet } from 'svelte';

  interface Props {
    show: boolean;
    title: string;
    children: Snippet;
  }

  let { show = $bindable(), title, children }: Props = $props();
  let dialog: HTMLDialogElement;

  $effect(() => {
    if (show)
      dialog.showModal();
    else
      dialog.close();
  });
</script>

<dialog bind:this={dialog} aria-label={title} oncancel={() => (show = false)}
	onclick={(event) => { if (event.target === dialog) show = false; }}>
  <div class='panel'>
    <header>
      <h2>{title}</h2>
      <button aria-label='Close' onclick={() => (show = false)}>
	<svg viewBox='0 0 24 24' aria-hidden='true'>
	  <path d='M6 6l12 12M6 18L18 6' />
	</svg>
      </button>
    </header>
    {@render children()}
  </div>
</dialog>

<style>
  :global(body:has(dialog[open])) {
    overflow: hidden;
  }

  dialog {
    --surface: #102b26;
    --control: #20453d;
    --ink: #f3faf7;
    --accent: #a4f6c2;
    --muted: #abc6bd;
    --line: rgb(255 255 255 / 16%);
    --space: clamp(6px, 3vmin, 28px);
    box-sizing: border-box;
    width: min(44rem, 96vw);
    max-width: none;
    max-height: 96dvh;
    padding: 0;
    color: var(--ink);
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 20px;
    box-shadow: 0 18px 56px rgb(0 0 0 / 40%);
    font: clamp(.875rem, 4.5vmin, 1.125rem)/1.35 system-ui, sans-serif;
    text-transform: none;
    text-align: left;
  }

  dialog::backdrop {
    background: rgb(0 0 0 / 50%);
  }

  .panel {
    padding: var(--space);
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--space);
  }

  h2 {
    margin: 0;
    font-size: clamp(1.4em, 3vw, 1.8em);
    letter-spacing: -.045em;
    line-height: 1.15;
  }

  button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 1px solid transparent;
    border-radius: 10px;
    font: inherit;
    background: var(--control);
    cursor: pointer;
  }

  @media (hover: hover) {
    dialog :global(button:enabled:hover) {
      border-color: var(--accent);
    }
  }

  dialog :global(button svg) {
    width: 1.35em;
    color: var(--accent);
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  dialog :global(button:focus-visible) {
    outline: 3px solid #86bfff;
    outline-offset: -3px;
  }

  @media (max-height: 300px) {
    .panel {
      padding-block: 0 4px;
    }

    header {
      margin-bottom: 0;
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    dialog[open], dialog[open]::backdrop {
      animation: fade .15s ease-out;
    }
  }

  @keyframes fade {
    from { opacity: 0; }
  }
</style>
