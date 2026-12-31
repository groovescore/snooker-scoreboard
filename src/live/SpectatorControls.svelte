<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import { onMount } from 'svelte';

  interface Props {
    auto_hide: boolean;
    on_menu: () => void;
    on_fullscreen: (enable: boolean) => void;
  }

  let { auto_hide, on_menu, on_fullscreen }: Props = $props();
  let fullscreen: boolean = $state(!!document.fullscreenElement);
  const label: string = $derived(fullscreen ? 'Exit fullscreen' : 'Fullscreen');
  let idle: boolean = $state(false);
  let timer: ReturnType<typeof setTimeout>;

  function reveal(): void {
    if (!auto_hide)
      return;
    idle = false;
    clearTimeout(timer);
    timer = setTimeout(() => idle = true, 3500);
  }

  function changed(): void {
    fullscreen = !!document.fullscreenElement;
    reveal();
  }

  onMount(() => {
    reveal();
    return () => clearTimeout(timer);
  });
</script>

<svelte:document onfullscreenchange={changed} onpointermove={reveal} onpointerdown={reveal}
		 onkeydown={reveal} onfocusin={reveal} onfocusout={reveal} />

<nav aria-label='Spectator controls' class={{ idle }}>
  {#if document.fullscreenEnabled}
    <button aria-label={label} title={label} onclick={() => on_fullscreen(!fullscreen)}>
      <svg viewBox='0 0 24 24' aria-hidden='true'>
	{#if fullscreen}
	  <path d='M3 9H9V3 M15 3V9H21 M21 15H15V21 M9 21V15H3' />
	{:else}
	  <path d='M3 9V3H9 M15 3H21V9 M21 15V21H15 M9 21H3V15' />
	{/if}
      </svg>
    </button>
  {/if}
  <button aria-label='Menu' title='Menu' onclick={on_menu}>
    <svg viewBox='0 0 24 24' aria-hidden='true'><path d='M3 6H21 M3 12H21 M3 18H21' /></svg>
  </button>
</nav>

<style>
  nav {
    position: fixed;
    top: var(--inset);
    right: var(--inset);
    display: flex;
    gap: 8px;
  }

  nav.idle:not(:has(:focus-visible)) {
    opacity: 0;
    pointer-events: none;
  }

  @media (prefers-reduced-motion: no-preference) {
    nav { transition: opacity .2s; }
  }

  button {
    width: var(--size);
    height: var(--size);
    display: grid;
    place-items: center;
    padding: 0;
    color: inherit;
    background: #20453d;
    border: 1px solid #ffffff24;
    border-radius: 12px;
    cursor: pointer;
  }

  button:hover { border-color: var(--mint); }
  button:focus-visible { outline: 3px solid #86bfff; outline-offset: 2px; }

  svg {
    width: 55%;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    fill: none;
  }
</style>
