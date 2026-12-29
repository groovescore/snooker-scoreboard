<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import Dialog from './Dialog.svelte';
  import type { State } from './State.ts';
  import type { Player } from './Player.ts';

  interface Props {
    show: boolean;
    state: State;
    live_update: (value: string) => string;
  }

  let { show = $bindable(), state, live_update }: Props = $props();
  const players: Player[] = $derived(state.get_players());
</script>

{#snippet row(label: string, value: (player: Player) => string | number)}
  <tr>
    <td>{value(players[0])}</td>
    <th scope='row'>{label}</th>
    <td>{value(players[1])}</td>
  </tr>
{/snippet}

<Dialog bind:show title='Statistics'>
  <table>
    <thead>
      <tr>
	<th scope='col' title={players[0].name}>{players[0].name}</th>
	<th scope='col'>Game</th>
	<th scope='col' title={players[1].name}>{players[1].name}</th>
      </tr>
    </thead>
    <tbody>
      {@render row(`Frames (${state.max_frames || state.num_frames})`, player => player.frame_wins)}
      {@render row('Highest break', player => player.game_high_break)}
      {@render row('Balls potted', player => player.game_balls)}
      {@render row('Time since last pot', player => live_update(player.time_since_last_pot))}
    </tbody>
    <tbody>
      <tr><th colspan='3' scope='rowgroup'>Frame</th></tr>
      {@render row('Highest break', player => player.frame_high_break)}
      {@render row('Balls potted', player => player.frame_balls)}
      {@render row('Average shot time', player => player.frame_shot_time)}
    </tbody>
  </table>
</Dialog>

<style>
  table {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }

  th, td {
    padding: clamp(0px, 2.8dvh - .56em, 12px) 0;
    border-bottom: 1px solid var(--line);
  }

  thead th {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  thead th:nth-child(2) {
    width: 43%;
  }

  thead th:nth-child(2), th[scope='rowgroup'] {
    color: var(--accent);
    font-size: 1.15em;
    line-height: 1.1;
  }

  th[scope='row'] {
    color: var(--muted);
    font-weight: 400;
  }

  td {
    font-weight: 650;
  }

  tbody:last-child tr:last-child > * {
    border: none;
  }
</style>
