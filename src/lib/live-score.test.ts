// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { beforeEach, expect, it } from 'vitest';
import { Game } from './Game.svelte.ts';
import { live_score, type LiveScore } from './live-score.ts';
import type { Options } from './Options.svelte.ts';
import { State } from './State.ts';
import { new_options, setup_storage } from './test-utils.ts';

beforeEach(setup_storage);

it('exposes only the public score and keeps a detached copy of the break', () => {
  const options: Options = new_options();
  options.names[0].name = 'Alice';
  options.names[1].name = 'Bob';
  const state: State = new State(options);
  state.pot_ball(1);
  const score: LiveScore = live_score(state);
  state.pot_ball(7);

  expect(score).toStrictEqual({
    players: [
      { name: 'Alice', points: 1, frames: 0 },
      { name: 'Bob', points: 0, frames: 0 },
    ],
    best_of: 0,
    active: 0,
    frame_winner: null,
    match_winner: null,
    points_remaining: 146,
    respot_black: false,
    break: 1,
    break_pots: [1],
  });
  expect(live_score(state)).toMatchObject({ break: 8, break_pots: [1, 7] });
});

it('includes foul points in the score but only pots in the current break', () => {
  const state: State = new State(new_options());
  state.pot_ball(1);
  state.commit_foul(5);
  expect(live_score(state)).toMatchObject({ active: 1, break: 0, break_pots: [] });
  state.pot_free_ball();
  state.pot_ball(7);
  expect(live_score(state)).toMatchObject({
    players: [{ points: 1 }, { points: 13 }],
    active: 1, break: 8, break_pots: [1, 7],
  });
});

it('shows no active player while awaiting selection on a respotted black', () => {
  const state: State = new State(new_options());
  while (state.num_balls(0) > 1)
    state.minus_balls();
  state.player_edit_points(1, 7);
  state.pot_ball(7);
  expect(live_score(state)).toMatchObject({
    active: null, frame_winner: null, match_winner: null,
    respot_black: true, break: 0, break_pots: [],
  });
  state.select_player(1);
  expect(live_score(state)).toMatchObject({ active: 1, respot_black: true });
});

it('distinguishes frame and match results without changing player order', () => {
  const options: Options = new_options();
  options.num_frames = 3;
  const state: State = new State(options);
  state.player_edit_points(1, 20);
  state.end_frame();
  expect(live_score(state)).toMatchObject({
    best_of: 3, active: null, frame_winner: 1, match_winner: null,
  });
  state.new_frame();
  expect(live_score(state)).toMatchObject({
    players: [{ points: 0, frames: 0 }, { points: 0, frames: 1 }],
    active: 1, frame_winner: null, match_winner: null,
  });
  state.pot_ball(1);
  state.end_frame();
  expect(live_score(state)).toMatchObject({
    players: [{ frames: 0 }, { frames: 2 }],
    active: null, frame_winner: 1, match_winner: 1, break: 0, break_pots: [],
  });
});

it('reflects the selected game state after undo and redo', () => {
  const game: Game = new Game();
  game.new_game(new_options(), 10);
  const initial: LiveScore = live_score(game.state);
  game.pot_ball(1);
  const scored: LiveScore = live_score(game.state);
  expect(scored).not.toEqual(initial);
  game.undo();
  expect(live_score(game.state)).toEqual(initial);
  game.redo();
  expect(live_score(game.state)).toEqual(scored);
});
