// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import type { Game } from './Game.svelte.ts';
import type { LiveHighlight } from './live-protocol.ts';
import type { Player } from './Player.ts';
import type { State } from './State.ts';

const minute: number = 60000;

// Check the interval since the last tick, not an exact wall-clock second.
export function time_highlight(game: Game, previous: number, now: number): LiveHighlight | undefined {
  const state: State = game.state;
  if (!state.can_end_turn() || state.respot_black)
    return undefined;

  function reached(ms: number, first: number, interval: number): boolean {
    return ms >= first * minute && ms % (interval * minute) < now - previous;
  }

  const match: number = game.match_time_ms(now);
  if (reached(match, 60, 60))
    return { type: 'highlight', text: 'Match time {time}', seconds: Math.floor(match / 1000) };
  const frame: number = state.frame_time_ms(now);
  if (reached(frame, 20, 10))
    return { type: 'highlight', text: 'Frame time {time}', seconds: Math.floor(frame / 1000) };
  const players: Player[] = state.get_players();
  for (const player of [0, 1] as const) {
    const since: number | undefined = players[player].time_since_last_pot_ms(now);
    if (since !== undefined && reached(since, 10, 5))
      return { type: 'highlight', player, text: '{time} since last pot', seconds: Math.floor(since / 1000) };
  }
  return undefined;
}

export type Counts = { balls: number, shots: number };

export function shot_highlight(players: Player[], before: Counts[]): LiveHighlight | undefined {
  for (const player of [0, 1] as const) {
    const current: Player = players[player];
    if (current.game_balls === before[player].balls + 1 && current.game_balls % 50 === 0)
      return { type: 'highlight', player, text: `${current.game_balls} match balls potted` };
    if (current.frame_shots === before[player].shots + 1 && current.frame_shots % 30 === 0)
      return { type: 'highlight', player, text: `Frame shot time ${current.frame_shot_time.replace(/^0/, '')}` };
  }
  return undefined;
}
