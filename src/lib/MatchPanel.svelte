<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2022, 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import type { Game } from './Game.svelte.ts';

  import type { LiveSharing } from './LiveSharing.svelte.ts';
  import SharingIcon from './SharingIcon.svelte';

  interface Props {
    sharing: LiveSharing;
    game: Game;
    editing: boolean;
    frame_time: string;
    on_menu: () => void;
    on_continue: () => void;
  }

  let { game, sharing, editing, frame_time, on_menu, on_continue }: Props = $props();
</script>

<section class='score-card middle'>
  <div class='clock'>{frame_time}</div>
  <div class='remaining'>
    <strong>{game.state.num_points()}</strong>
    Points remaining
  </div>
  <div class='status'>
    <div>
      {#if game.state.max_frames}
	Best of {game.state.max_frames}
      {:else}
	Frames played {game.state.num_frames}
      {/if}
    </div>
    {#if game.save_failed}
      <div class='warning' role='alert'>
	<svg viewBox='0 0 24 24' aria-hidden='true'>
	  <path d='M12 3L2 21h20L12 3zM12 10v4m0 3v.1' fill='none' stroke='currentColor'
		stroke-width='2' stroke-linecap='round' stroke-linejoin='round' />
	</svg>
	Game not saved
      </div>
    {:else if game.state.respot_black}
      <div class='respotted'>Respotted black</div>
    {/if}
    <div class={{ sharing: true, warning: sharing.status.type !== 'connected' }} role='status'>
      {#if sharing.label}
	<SharingIcon size='1.1em' />
	{sharing.label}
      {/if}
    </div>
  </div>
  {#if editing}
    <button class='control' title='Shortcut: [ESC]' onclick={on_continue}>Continue play</button>
  {:else}
    <button class='control' title='Shortcut: m' onclick={on_menu}>
      <svg viewBox='0 0 24 24' aria-hidden='true'>
	<path d='M3 6h18M3 12h18M3 18h18' stroke='currentColor' stroke-width='2' stroke-linecap='round' />
      </svg>
      Menu
    </button>
  {/if}
</section>

<style>
  .middle {
    --status-height: 4em;
    border-block: 1px solid transparent;
  }

  .clock {
    align-self: center;
    font-weight: 680;
    font-size: 1.55em;
  }

  .remaining, .status {
    align-self: center;
    color: var(--muted);
    font-size: .9em;
  }

  .status {
    display: grid;
    grid-template-rows: repeat(3, 1.1em);
    gap: .25em;
  }

  .sharing {
    grid-row: 3;
    color: var(--accent);
  }

  .sharing, .warning {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: .35em;
  }

  .warning {
    color: #ffcb88;
  }

  .warning svg {
    width: 1.1em;
  }

  .respotted {
    color: var(--accent);
  }

  strong {
    display: block;
    margin-bottom: .1em;
    color: var(--ink);
    font-size: 2em;
  }
</style>
