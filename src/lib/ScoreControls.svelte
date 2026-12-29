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

<style>
  .button-bar {
    grid-column: 1 / 4;
    display: grid;
    grid-template-columns: repeat(9, 1fr);
    grid-template-rows: 1fr;
    gap: 2vmin;
    align-items: center;
  }

  .button-bar > * {
    overflow-x: hidden;
  }
</style>
