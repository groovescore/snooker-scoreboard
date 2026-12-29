<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import Dialog from './Dialog.svelte';
  import type { Game } from './Game.svelte.ts';

  interface Props {
    show: boolean;
    game: Game;
    on_edit: () => void;
    on_new_frame: () => void;
    on_stats: () => void;
    on_fullscreen: () => void;
    on_leave: (page: 'setup' | 'settings') => void;
  }

  let { show = $bindable(), game, on_edit, on_new_frame, on_stats, on_fullscreen, on_leave }: Props = $props();

  const icons = {
    edit: 'M4 16L16 4a2.83 2.83 0 0 1 4 4L8 20H4zM14 6l4 4',
    ball: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 10q.5-2 2.5-2.5',
    flag: 'M5 21V4q4-2 8 0t7 0v10q-3 2-7 0t-8 0',
    plus: 'M12 4v16M4 12h16',
    stats: 'M5 20V12M12 20V4M19 20V8',
    fullscreen: 'M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5',
    settings: 'M3 6h3m5 0h10M3 18h10m5 0h3M6 6a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M13 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
    home: 'M3 10l9-7 9 7M5 9v12h5v-7h4v7h5V9',
  } as const;

  interface Item {
    label: string;
    icon: keyof typeof icons;
    action: () => void;
    enabled?: boolean;
    key?: string;
  }

  const free_ball: number = $derived(game.state.free_ball_value());
  const scoring: Item[] = $derived([
    { label: 'Edit score', icon: 'edit', action: on_edit, key: 'e' },
    { label: free_ball ? `Pot free ball (${free_ball})` : 'Pot free ball', icon: 'ball',
      action: () => game.pot_free_ball(), enabled: game.state.can_pot_free_ball(), key: '8' },
    { label: 'End frame', icon: 'flag', action: () => game.end_frame(), enabled: game.state.can_end_frame() },
    { label: 'New frame', icon: 'plus', action: on_new_frame, enabled: game.state.can_new_frame(), key: 'n' },
  ]);
  const options: Item[] = $derived([
    { label: 'Statistics', icon: 'stats', action: on_stats, key: 's' },
    { label: 'Full screen', icon: 'fullscreen', action: on_fullscreen },
    { label: 'Settings', icon: 'settings', action: () => on_leave('settings') },
    { label: 'Main screen', icon: 'home', action: () => on_leave('setup') },
  ]);

  function select(item: Item): void {
    show = false;
    item.action();
  }
</script>

{#snippet group(title: string, items: Item[])}
  <section>
    <h3>{title}</h3>
    {#each items as item (item.icon)}
      <button disabled={item.enabled === false} title={item.key ? `Shortcut: ${item.key}` : undefined}
	      onclick={() => select(item)}>
	<svg viewBox='0 0 24 24' aria-hidden='true'>
	  <path d={icons[item.icon]} />
	</svg>
	{item.label}
      </button>
    {/each}
  </section>
{/snippet}

<Dialog bind:show title='Game menu'>
  <div class='menu'>
    {@render group('Scoring', scoring)}
    {@render group('Options', options)}
  </div>
</Dialog>

<style>
  .menu {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: var(--space);
  }

  section {
    display: flex;
    flex-direction: column;
    gap: clamp(3px, 1.6vmin - 1.5px, 12px);
  }

  h3 {
    margin: 0;
    font-size: 1.15em;
    line-height: 1.1;
  }

  button {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: clamp(44px, 12dvh, 68px);
    padding: 4px clamp(8px, 2.4vmin, 20px);
    border: 1px solid transparent;
    border-radius: 12px;
    background: var(--control);
    color: var(--ink);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  button:disabled {
    opacity: .46;
    cursor: default;
  }
</style>
