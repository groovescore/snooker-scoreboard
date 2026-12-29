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

{#if !editing && active && game.state.can_end_turn()}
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
      <span class='highlight'>Game winner</span>
    {:else if game.state.is_frame_winner(player.pid)}
      <span class='highlight'>Frame winner</span>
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

  .highlight {
    align-self: center;
  }
</style>
