// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import type { Player } from './Player.ts';
import type { State } from './State.ts';

type LivePlayer = {
  name: string;
  points: number;
  frames: number;
};

type PlayerIndex = 0 | 1 | null;

export type LiveScore = {
  players: [LivePlayer, LivePlayer];
  best_of: number;
  active: PlayerIndex;
  frame_winner: PlayerIndex;
  match_winner: PlayerIndex;
  points_remaining: number;
  respot_black: boolean;
  break: number;
  break_pots: number[];
};

function live_player(player: Player): LivePlayer {
  return { name: player.name, points: player.points, frames: player.frame_wins };
}

function player_index(matches: (pid: number) => boolean): PlayerIndex {
  if (matches(0))
    return 0;
  if (matches(1))
    return 1;
  return null;
}

// Construct the public snapshot explicitly, independently of the save format.
export function live_score(state: State): LiveScore {
  const players: Player[] = state.get_players();
  const active: PlayerIndex = player_index((pid: number) => state.is_current_player(pid));
  const current: Player | undefined = active === null ? undefined : players[active];

  return {
    players: [live_player(players[0]), live_player(players[1])],
    best_of: state.max_frames,
    active,
    frame_winner: player_index((pid: number) => state.is_frame_winner(pid)),
    match_winner: player_index((pid: number) => state.is_game_winner(pid)),
    points_remaining: state.num_points(),
    respot_black: state.respot_black,
    break: current?.cur_break ?? 0,
    break_pots: current?._cur_break.filter((points: number) => points > 0) ?? [],
  };
}
