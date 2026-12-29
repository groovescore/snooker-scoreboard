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

<div class='panel controls'>
<div class='button-bar'>
  <div>{editing ? 'Ball count' : 'Pot'}</div>
  {#each [1,2,3,4,5,6,7] as value}
    <Ball title={editing ? '' : `Shortcut: ${value}`} {value}
	  active={!editing && game.state.can_pot_ball(value)} action={() => game.pot_ball(value)}>
      {editing ? game.state.num_balls(value) : value}
    </Ball>
  {/each}
  <div></div>
</div>

<div class='button-bar'>
  <div>Undo</div>
  <Ball title='Shortcut: z' value={0} active={game.can_undo} action={() => game.undo()}>&#x21b6;</Ball>
  <Ball title='Shortcut: y' value={0} active={game.can_redo} action={() => game.redo()}>&#x21b7;</Ball>
  {#if editing}
    <div></div>
    <div></div>
    <div>Adjust ball count</div>
    <Ball title='Shortcut: -' value={0} active={game.state.can_minus_balls()} action={() => game.minus_balls()}>&ndash;</Ball>
    <Ball title='Shortcut: +' value={0} active={game.state.can_plus_balls()} action={() => game.plus_balls()}>+</Ball>
  {:else}
    <div>Foul</div>
    {#each [4,5,6,7] as value}
      <Ball title='Shortcut: f followed by {value}' value={0}
	    active={game.state.can_commit_foul(value)} action={() => game.commit_foul(value)}>
	{value}
      </Ball>
    {/each}
  {/if}
  <div></div>
</div>
</div>

<style>
  .controls {
    grid-area: controls;
    display: grid;
    grid-template-rows: repeat(2, minmax(0, 1fr));
    gap: var(--gap);
    padding: var(--gap);
  }

  .button-bar {
    --spacing: min(.85vw, 1.4dvh);
    display: grid;
    /* Mirror the label column to centre brown. Limit the whole row so
       wide screens don't spread the balls apart once height limits them. */
    grid-template-columns: minmax(0, 1.18fr) repeat(7, minmax(0, 1fr)) minmax(0, 1.18fr);
    width: min(100%, 9.36 * 14dvh + 8 * var(--spacing));
    gap: var(--spacing);
    justify-self: center;
    align-items: center;
  }
</style>
