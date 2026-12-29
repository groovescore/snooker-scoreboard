<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2022, 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import Break from './Break.svelte';
  import type { Game } from './Game.svelte.ts';
  import type { Player } from './Player.ts';

  interface Props {
    game: Game;
    player: Player;
    editing: boolean;
  }

  let { game, player, editing }: Props = $props();
  const active: boolean = $derived(game.state.is_current_player(player.pid));
  const side: string = $derived(player.pid === 0 ? 'left' : 'right');
</script>

{#snippet score()}
  <span class='player'>
    <strong class='name' title={player.name}>{player.name}</strong>
    <span class='frames'>Frames <b>{player.frame_wins}</b></span>
  </span>
  <span class='points' style:--digits={String(player.points).length}>{player.points}</span>
  <span class='break'>
    <span>{active ? 'Break' : 'Last break'} <b>{active ? player.cur_break : player.last_break}</b></span>
    <span class={['balls', { dim: !active }]}>
      <Break balls={active ? player._cur_break : player._last_break} />
    </span>
  </span>
{/snippet}

{#snippet result(label: string, path: string)}
  <span class='result'>
    <svg viewBox='0 0 24 24' aria-hidden='true'>
      <path d={path} fill='none' stroke='currentColor' stroke-width='1.8'
	    stroke-linecap='round' stroke-linejoin='round' />
    </svg>
    {label}
  </span>
{/snippet}

{#if !editing && game.state.can_select_player(player.pid)}
  <button class='panel score-card {side}' title={player.pid === 0 ? 'Shortcut: ←' : 'Shortcut: →'}
	  onclick={() => game.select_player(player.pid)}>
    {@render score()}
    <span class='control'>Play first</span>
  </button>
{:else if !editing && active && game.state.can_end_turn()}
  <button class='panel score-card active {side}' title='Shortcut: [space]' onclick={() => game.end_turn()}>
    {@render score()}
    <span class='control'>
      <svg viewBox='0 0 24 24' aria-hidden='true'>
	<path d='M3 7h18M17 3l4 4-4 4M21 17H3M7 13l-4 4 4 4' fill='none' stroke='currentColor' stroke-width='2'
	      stroke-linecap='round' stroke-linejoin='round' />
      </svg>
      End turn
    </span>
  </button>
{:else}
  <section class={['panel', 'score-card', side, { active }]}>
    {@render score()}
    {#if editing}
      <div class='adjust'>
	<button class='control' aria-label='Subtract point from {player.name}'
		disabled={!game.state.can_player_edit_points(player.pid, -1)}
		onclick={() => game.edit_points(player.pid, -1)}>−</button>
	<button class='control' aria-label='Add point to {player.name}'
		disabled={!game.state.can_player_edit_points(player.pid, 1)}
		onclick={() => game.edit_points(player.pid, 1)}>+</button>
      </div>
    {:else if game.state.is_game_winner(player.pid)}
      {@render result('Game winner', 'M6 3h12v6a6 6 0 0 1-12 0zM6 5H2v1a6 6 0 0 0 5 6M18 5h4v1a6 6 0 0 1-5 6M12 15v6M7 21h10')}
    {:else if game.state.is_frame_winner(player.pid)}
      {@render result('Frame winner', 'M5 21V4q4-2 8 0t7 0v10q-3 2-7 0t-8 0')}
    {/if}
  </section>
{/if}

<style>
  .panel {
    padding-inline: var(--pad);
  }

  .panel.score-card.active {
    border: 3px solid var(--accent);
    padding: calc(var(--pad) - 2px);
  }

  .player, .break {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: .15em;
  }

  .name {
    font-size: 1.28em;
    letter-spacing: -.025em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .frames, .break {
    color: var(--muted);
    font-size: .88em;
  }

  b {
    color: var(--ink);
    margin-left: .2em;
  }

  .points {
    align-self: center;
    font-size: min(15vw, 20dvh, 48vw / var(--digits));
    line-height: 1.15;
    letter-spacing: -.06em;
    font-weight: 720;
  }

  .balls {
    height: 1.2em;
    white-space: nowrap;
  }

  .dim {
    filter: brightness(50%);
  }

  .adjust {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--gap);
    font-size: 1.5em;
  }

  .result {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: .5em;
    color: var(--accent);
  }

  .result svg {
    width: 1.2em;
  }
</style>
