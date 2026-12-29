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
  const can_end_turn: boolean = $derived(!editing && active && game.state.can_end_turn());

  function edit_points(amount: number): void {
    if (game.state.can_player_edit_points(player.pid, amount))
      game.edit_points(player.pid, amount);
  }
</script>

<div class={['score-card', player.pid === 0 ? 'left' : 'right', { active }]}
     onclick={() => { if (can_end_turn) game.end_turn(); }}>
  <div class='name' title={player.name}>{player.name}</div>
  <div>{player.frame_wins}</div>
  <div class='score-card-points'>{player.points}</div>
  <div>{active ? player.cur_break : `(${player.last_break})`}</div>
  <div class={['score-card-break', { unavailable: !active }]}>
    <Break balls={active ? player._cur_break : player._last_break} />
  </div>
  {#if editing}
    <div class='double-button'>
      <div class='card-button' onclick={() => edit_points(-1)}>&ndash;</div>
      <div class='card-button' onclick={() => edit_points(1)}>+</div>
    </div>
  {:else if can_end_turn}
    <div title='Shortcut: [space]' class='card-button'>End turn</div>
  {:else if game.state.is_game_winner(player.pid)}
    <div class='highlight'>Game Winner</div>
  {:else if game.state.is_frame_winner(player.pid)}
    <div class='highlight'>Frame Winner</div>
  {:else}
    <div></div>
  {/if}
</div>

<style>
  .name {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .double-button {
    display: grid;
    grid-template-columns: 50% 50%;
    grid-template-rows: 100%;
    border-radius: inherit;
  }

  .score-card-points {
    font-size: 300%;
    font-weight: bold;
  }

  .score-card-break {
    overflow-x: hidden;
  }

  .score-card.active {
    border-color: white;
  }
</style>
