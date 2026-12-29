<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2022, 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import Ball from './Ball.svelte';
  import type { Game } from './Game.svelte.ts';

  interface Props {
    game: Game;
    editing: boolean;
  }

  let { game, editing }: Props = $props();
</script>

{#snippet arrow()}
  <svg viewBox='0 0 24 24' aria-hidden='true'>
    <path d='M9 4L3 10l6 6M3 10h11q7 0 7 9' fill='none' stroke='currentColor'
	  stroke-width='2' stroke-linecap='round' stroke-linejoin='round' />
  </svg>
{/snippet}

<div class='panel controls'>
  <div class='buttons'>
    <div class='pots'>
      <span>{editing ? 'Ball count' : 'Pot'}</span>
      {#each [1,2,3,4,5,6,7] as value}
	<Ball {value} count={editing ? game.state.num_balls(value) : undefined}
	      active={game.state.can_pot_ball(value)} on_pot={() => game.pot_ball(value)} />
      {/each}
    </div>
    <div class='history'>
      <span>History</span>
      <button class='control' title='Shortcut: z' aria-label='Undo' disabled={!game.can_undo} onclick={() => game.undo()}>
	{@render arrow()}
      </button>
      <button class='control redo' title='Shortcut: y' aria-label='Redo' disabled={!game.can_redo} onclick={() => game.redo()}>
	{@render arrow()}
      </button>
    </div>
    {#if editing}
      <div class='adjust'>
	<span>Adjust ball count</span>
	<button class='control' title='Shortcut: -' aria-label='Remove ball'
		disabled={!game.state.can_minus_balls()} onclick={() => game.minus_balls()}>−</button>
	<button class='control' title='Shortcut: +' aria-label='Add ball'
		disabled={!game.state.can_plus_balls()} onclick={() => game.plus_balls()}>+</button>
      </div>
    {:else}
      <div class='fouls'>
	<span>Foul</span>
	{#each [4,5,6,7] as value}
	  <button class='control' title='Shortcut: f followed by {value}' aria-label='Foul {value}'
		  disabled={!game.state.can_commit_foul(value)} onclick={() => game.commit_foul(value)}>
	    {value}
	  </button>
	{/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .controls {
    grid-area: controls;
    display: grid;
    padding: var(--gap);
  }

  .buttons {
    --spacing: min(.85vw, 1.4dvh);
    display: grid;
    /* Mirror the label column to centre brown. Limit the whole grid so
       wide screens don't spread the balls apart once height limits them. */
    grid-template-columns: minmax(0, 1.18fr) repeat(7, minmax(0, 1fr)) minmax(0, 1.18fr);
    grid-template-rows: repeat(2, minmax(0, 1fr));
    width: min(100%, 9.36 * 14dvh + 8 * var(--spacing));
    gap: var(--gap) var(--spacing);
    justify-self: center;
  }

  .buttons > div {
    display: grid;
    grid-template-columns: subgrid;
    align-items: center;
  }

  .pots {
    grid-column: 1 / 9;
  }

  .history {
    grid-column: 1 / 4;
  }

  .fouls, .adjust {
    grid-column: 4 / 9;
  }

  .adjust span {
    grid-column: span 3;
  }

  span {
    color: var(--muted);
    font-size: .9em;
  }

  button.control {
    width: 100%;
    aspect-ratio: 1;
    font-size: 1.37em;
  }

  svg {
    width: 1.15em;
  }

  .redo svg {
    transform: scaleX(-1);
  }
</style>
