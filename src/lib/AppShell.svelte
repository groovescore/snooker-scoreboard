<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script module lang='ts'>
  const common_pages = [
    { id: 'settings', label: 'Settings', path: 'M3 6h3m5 0h10M3 18h10m5 0h3M6 6a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M13 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0' },
    { id: 'about', label: 'About', path: 'M21 12a9 9 0 1 0-18 0a9 9 0 1 0 18 0M12 11v5M12 8v.1' },
  ] as const;

  export const scoreboard_pages = [
    { id: 'setup', label: 'New game', path: 'M12 4v16M4 12h16' },
    { id: 'saves', label: 'Saved games', path: 'M3 7h18v14H3zM2 3h20v4H2zM9 12h6' },
    ...common_pages,
  ] as const;

  export const scoreboard_icon: string = 'M4 5h16q2 0 2 2v11q0 2-2 2H4q-2 0-2-2V7q0-2 2-2zM7 3v4m10-4v4M12 5v15M6 11l1-1v5m8-5h3v2.5h-3V15h3';
  export const viewer_pages = [
    { id: 'watch', label: 'Live score', path: scoreboard_icon },
    { id: 'recent', label: 'Recent', path: 'M3 5v5h5M3 10a9 9 0 1 1 2 8M12 7v5l3 2' },
    ...common_pages,
  ] as const;

  export type ShellPage = typeof scoreboard_pages[number]['id'];
  export type ViewerPage = typeof viewer_pages[number]['id'];
</script>

<script lang='ts' generics='Page extends string'>
  import { tick, type Snippet } from 'svelte';
  import type { LiveSharing } from './LiveSharing.svelte.ts';
  import SharingIcon from './SharingIcon.svelte';

  interface Props {
    pages: readonly { id: Page, label: string, path: string }[];
    page: Page;
    viewer?: boolean;
    sharing?: LiveSharing;
    active?: boolean;
    on_navigate: (page: NoInfer<Page> | 'settings') => void;
    on_resume?: () => void;
    children: Snippet;
  }

  let { pages, page, viewer = false, sharing, active, on_navigate, on_resume, children }: Props = $props();
  const ready: boolean = $derived(sharing?.status.type === 'connected' && !active);
  const sharing_title: string = $derived(`${ready ? 'Connected — no active game' : sharing?.label} · Live score settings`);

  async function show_sharing(): Promise<void> {
    on_navigate('settings');
    await tick();
    const card: HTMLElement | null = document.getElementById('live-score');
    card?.focus({ preventScroll: true });
    card?.scrollIntoView({ block: 'nearest' });
  }

  const title: string = $derived(pages.find(item => item.id === page)?.label ?? '');
</script>

<div class={{ shell: true, viewer }}>
  <header>
    <div class='bar'>
      <div class='brand'>
	<svg viewBox='0 0 40 40' aria-hidden='true'>
	  <rect width='40' height='40' rx='12' fill='var(--ink)' />
	  <g fill='#a4f6c2'>
	    <circle cx='20' cy='13' r='5.6' />
	    <circle cx='13.5' cy='25' r='5.6' />
	    <circle cx='26.5' cy='25' r='5.6' />
	  </g>
	</svg>
	<span>Groovescore{#if viewer}{' '}<span class='live'>Live</span>{/if}</span>
      </div>
      {#if sharing?.label}
	<button class={{ sharing: true, ready, warning: sharing.status.type !== 'connected' }}
		title={sharing_title} aria-label={sharing_title} onclick={show_sharing}>
	  <SharingIcon />
	</button>
      {/if}
      {#if on_resume}
	<button class='resume' onclick={on_resume}>
	  {#if viewer}
	    <svg viewBox='0 0 24 24' stroke='currentColor' stroke-width='1.8' stroke-linejoin='round'
		 stroke-linecap='round' fill='none' aria-hidden='true'><path d={scoreboard_icon} /></svg>
	    Resume
	  {:else}
	    <svg viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'><path d='M6 3v18l15-9z' /></svg>
	    Resume game
	  {/if}
	</button>
      {/if}
    </div>
    <nav aria-label='Main'>
      {#each pages as item (item.id)}
	<button aria-current={page === item.id ? 'page' : undefined} onclick={() => on_navigate(item.id)}>
	  <svg viewBox='0 0 24 24' stroke='currentColor' stroke-width='2' stroke-linecap='round' fill='none' aria-hidden='true'>
	    <path d={item.path} />
	  </svg>
	  {item.label}
	</button>
      {/each}
    </nav>
  </header>
  <main>
    <h1>{title}</h1>
    {@render children()}
  </main>
</div>

<style>
  :global(body):has(.shell) {
    margin: 0;
  }

  .shell {
    --ink: #103c34;
    --accent: #08684f;
    --line: #d7e1dd;
    --edge: clamp(16px, 4vw, 56px);
    --content-width: min(840px, 100% - 2 * var(--edge));
    min-height: 100dvh;
    font: 1.125rem/1.45 system-ui, sans-serif;
    color: #172e2a;
    background: #f3f6f5;
  }

  header {
    background: white;
    border-bottom: 1px solid var(--line);
  }

  .bar, nav, h1 {
    width: var(--content-width);
    margin: 0 auto;
  }

  .bar, .brand, button {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .bar {
    min-height: 84px;
    justify-content: space-between;
  }

  .brand {
    flex: none;
    margin-right: auto;
    font-size: 1.4em;
    font-weight: 750;
    letter-spacing: -.055em;
  }

  .live {
    color: var(--accent);
  }

  .brand svg {
    width: 42px;
  }

  nav {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
  }

  button {
    justify-content: center;
    min-height: 48px;
    padding: 14px 4px;
    border: 0;
    border-bottom: 4px solid transparent;
    border-radius: 10px 10px 0 0;
    font: inherit;
    font-weight: 600;
    background: none;
    color: #48635e;
    cursor: pointer;
    touch-action: manipulation;
  }

  button svg {
    width: 1.3em;
    flex: none;
  }

  .sharing {
    flex: none;
    width: 48px;
    padding: 0;
    border: none;
    border-radius: 10px;
    color: var(--accent);
    font-size: 1.2em;
  }

  .sharing.ready {
    color: #58796f;
  }

  .sharing.warning {
    color: #986000;
  }

  .resume {
    padding: 10px 20px;
    min-height: 52px;
    border: 0;
    border-radius: 12px;
    background: var(--accent);
    color: white;
    gap: 6px;
  }

  @media (hover: hover) {
    .resume:hover {
      background: var(--ink);
    }

    nav button:hover, .sharing:hover {
      background: #e4efea;
    }
  }

  button[aria-current] {
    color: var(--accent);
    border-color: var(--accent);
    background: linear-gradient(transparent, #e0f6eb);
  }

  button:focus-visible {
    outline: 3px solid #347aca;
    outline-offset: -3px;
  }

  main {
    padding: clamp(20px, 4vh, 40px) 0;
  }

  h1 {
    font-size: clamp(1.4em, 3vw, 1.8em);
    letter-spacing: -.045em;
    line-height: 1.15;
    margin-bottom: 20px;
  }

  @media (max-width: 800px) {
    nav button {
      flex-direction: column;
      justify-content: flex-start;
      padding: 8px 0;
      gap: 6px;
      line-height: 1.2;
    }
  }

  @media (max-width: 580px) {
    .bar, nav {
      width: calc(100% - 20px);
    }

    .bar {
      min-height: 76px;
      gap: 6px;
    }

    .resume {
      padding: 8px 12px;
    }

    .brand {
      font-size: 1.12em;
      gap: 6px;
    }

    .brand svg {
      width: 32px;
    }

    nav {
      grid-template-columns: 1.1fr 1.1fr 1fr .85fr;
    }

    button {
      font-size: 1rem;
    }
  }

  @media (max-width: 450px) {
    .sharing + .resume {
      padding-inline: 8px;
      line-height: 1.15;
    }

    .sharing + .resume svg {
      display: none;
    }
  }

  @media (max-width: 430px) {
    .viewer .resume svg {
      display: none;
    }
  }

  @media (max-width: 380px) {
    .viewer nav {
      grid-template-columns: 1.16fr .9fr 1.1fr .84fr;
    }

    .viewer nav button {
      font-size: .92rem;
    }

    .brand {
      font-size: 1em;
    }

    .brand svg {
      width: 28px;
    }

    .resume {
      padding-inline: 8px;
    }

    .resume svg {
      display: none;
    }
  }
</style>
