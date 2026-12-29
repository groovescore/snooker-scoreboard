<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2022, 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import type { Game } from './Game.svelte.ts';

  interface Props {
    game: Game;
    editing: boolean;
    frame_time: string;
    on_menu: () => void;
    on_continue: () => void;
  }

  let { game, editing, frame_time, on_menu, on_continue }: Props = $props();
</script>

<section class='score-card middle'>
  <div class='clock'>{frame_time}</div>
  <div class='remaining'>
    <strong>{game.state.num_points()}</strong>
    Points remaining
  </div>
  <div class='status'>
    {#if game.state.max_frames}
      Best of {game.state.max_frames}
    {:else}
      Frames played: {game.state.num_frames}
    {/if}
    {#if game.state.respot_black}
      <div class='highlight'>Re-spot black</div>
    {/if}
    {#if game.save_failed}
      <div class='highlight' role='alert'>Game not saved</div>
    {/if}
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

  .status:has(.highlight) {
    font-size: .8em;
  }

  strong {
    display: block;
    margin-bottom: .1em;
    color: var(--ink);
    font-size: 2em;
  }

  svg {
    width: 1.2em;
    color: var(--accent);
  }
</style>
