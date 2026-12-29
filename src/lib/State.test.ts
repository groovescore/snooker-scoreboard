// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Options } from './Options.svelte.ts';
import { State, type SavedState } from './State.ts';
import { new_options, setup_storage } from './test-utils.ts';

beforeEach(setup_storage);

it('shares fixed game options independently of the setup screen', () => {
  const setup: Options = new_options();
  setup.mode = 0;
  setup.num_frames = 3;
  const state: State = new State(setup);

  setup.mode = 2;
  setup.num_frames = 5;
  expect(state.options).toEqual({ num_reds: 6, num_frames: 3 });
  expect(Object.isFrozen(state.options)).toBe(true);
  expect(state.deepcopy().options).toBe(state.options);
});

it('copies a break in progress without sharing player state', () => {
  const state: State = new State(new_options());
  state.pot_ball(1);
  const snapshot: SavedState = state.snapshot();
  const copy: State = state.deepcopy();
  expect(copy.snapshot()).toEqual(snapshot);

  copy.pot_ball(7);
  expect(copy.current_player().cur_break).toBe(8);
  expect(state.current_player().cur_break).toBe(1);
  expect(state.can_pot_ball(7)).toBe(true);
  expect(state.snapshot()).toEqual(snapshot);
});

describe('remaining points', () => {
  it('keeps the color available until the turn ends', () => {
    const state = new State(new_options());

    expect(state.num_points()).toBe(147);
    state.pot_ball(1);
    expect(state.num_points()).toBe(146);
    state.end_turn();
    expect(state.num_points()).toBe(139);
  });

  it('distinguishes the color after the last red from the clearance', () => {
    const state = new State(new_options());

    for (let i = 0; i < 14; i++) {
      state.pot_ball(1);
      state.pot_ball(7);
    }

    state.pot_ball(1);
    expect(state.num_points()).toBe(34);
    state.pot_ball(2);
    expect(state.num_points()).toBe(27);
    expect(state.can_pot_ball(2)).toBe(true);
    expect(state.can_pot_ball(7)).toBe(false);
  });
});

it.each([
  { mode: 0, reds: 6, maximum: 75 },
  { mode: 1, reds: 10, maximum: 107 },
  { mode: 2, reds: 15, maximum: 147 },
])('scores a maximum break of $maximum with $reds reds', ({ mode, reds, maximum }) => {
  const options = new_options();
  options.mode = mode;
  const state = new State(options);
  const player = state.current_player();

  expect(state.num_reds()).toBe(reds);
  expect(state.num_points()).toBe(maximum);
  for (let i = 0; i < reds; i++) {
    state.pot_ball(1);
    state.pot_ball(7);
  }
  for (const color of [2, 3, 4, 5, 6, 7]) {
    expect(state.can_pot_ball(color)).toBe(true);
    state.pot_ball(color);
  }

  expect(state.num_points()).toBe(0);
  expect(player.points).toBe(maximum);
  expect(player.frame_high_break).toBe(maximum);
  expect(state.is_frame_winner(player.pid)).toBe(true);
  expect(state.can_new_frame()).toBe(true);
});

it('counts a free ball as a separate shot in the incoming player’s average', () => {
  vi.useFakeTimers();
  try {
    const state: State = new State(new_options());
    state.commit_foul(4);
    vi.advanceTimersByTime(3000);
    state.pot_free_ball();
    expect(state.current_player().snapshot()._frame_shots).toBe(1);
    expect(state.current_player().frame_shot_time).toBe('00:03');

    vi.advanceTimersByTime(5000);
    state.pot_ball(7);
    expect(state.current_player().snapshot()._frame_shots).toBe(2);
    expect(state.current_player().frame_shot_time).toBe('00:04');
  } finally {
    vi.useRealTimers();
  }
});

it('awards foul points and a free red without removing a red', () => {
  const state = new State(new_options());
  const opponent = state.other_player();

  state.commit_foul(5);
  expect(state.current_player()).toBe(opponent);
  expect(opponent.points).toBe(5);
  expect(state.free_ball_value()).toBe(1);

  state.pot_free_ball();
  expect(state.num_reds()).toBe(15);
  expect(state.can_pot_free_ball()).toBe(false);
  expect(state.can_pot_ball(7)).toBe(true);
  state.pot_ball(7);
  expect(opponent.points).toBe(13);
  expect(opponent.cur_break).toBe(8);
});

it('blocks the color after a red only while the table is empty', () => {
  const state: State = new State(new_options());
  state.pot_ball(1);
  while (state.can_minus_balls())
    state.minus_balls();

  expect(state.can_pot_ball(7)).toBe(false);
  state.plus_balls();
  expect(state.can_pot_ball(7)).toBe(true);
  state.pot_ball(7);
  expect(state.num_balls(0)).toBe(1);
});

it('disallows a free ball after manually removing all remaining balls', () => {
  const state: State = new State(new_options());
  state.commit_foul(4);
  while (state.can_minus_balls())
    state.minus_balls();

  expect(state.num_balls(0)).toBe(0);
  expect(state.can_pot_free_ball()).toBe(false);
  expect(state.free_ball_value()).toBe(0);
});

function respotted_black(): State {
  const state: State = new State(new_options());
  while (state.num_balls(0) > 1)
    state.minus_balls();
  state.player_edit_points(1, 7);
  state.pot_ball(7);
  return state;
}

it.each([0, 1])('lets player %i start a respotted black without recording a shot', (pid: number) => {
  const state: State = respotted_black();
  const before: SavedState = state.snapshot();
  expect(state.is_current_player(0)).toBe(false);
  expect(state.is_current_player(1)).toBe(false);
  expect(state.can_end_turn()).toBe(false);
  expect(state.can_pot_ball(7)).toBe(false);
  expect(state.can_pot_free_ball()).toBe(false);
  expect(state.can_commit_foul(7)).toBe(false);
  expect(state.can_select_player(2)).toBe(false);
  expect(state.can_select_player(pid)).toBe(true);
  state.select_player(pid);
  expect(state.snapshot()).toEqual({ ...before, cur_pid: pid, awaiting_player_selection: false });
  expect(state.is_current_player(pid)).toBe(true);
  expect(state.can_select_player(1 - pid)).toBe(false);
  expect(state.can_end_turn()).toBe(true);
  state.end_turn();
  expect(state.respot_black).toBe(true);
  expect(state.is_current_player(1 - pid)).toBe(true);
  expect(state.can_pot_ball(7)).toBe(true);
  state.pot_ball(7);
  expect(state.is_frame_winner(1 - pid)).toBe(true);
  expect(state.respot_black).toBe(false);
  state.new_frame();
  expect(state.is_current_player(1)).toBe(true);
});

it('re-spots a tied final black and ends the frame on a foul', () => {
  const state: State = respotted_black();
  expect(state.respot_black).toBe(true);
  expect(state.num_points()).toBe(7);
  expect(state.can_new_frame()).toBe(false);

  state.select_player(1);
  expect(state.can_commit_foul(7)).toBe(true);
  const winner = state.other_player();
  state.commit_foul(7);
  expect(state.respot_black).toBe(false);
  expect(winner.points).toBe(14);
  expect(state.is_frame_winner(winner.pid)).toBe(true);
  expect(state.can_new_frame()).toBe(true);
});

it('alternates break-offs and ends a best of three after two wins', () => {
  const options = new_options();
  options.num_frames = 3;
  const state = new State(options);
  const player = state.current_player();

  state.pot_ball(1);
  state.end_frame();
  expect(state.is_game_winner(player.pid)).toBe(false);
  expect(state.can_new_frame()).toBe(true);

  state.new_frame();
  expect(state.is_current_player(1)).toBe(true);
  expect(state.num_reds()).toBe(15);
  expect(player.points).toBe(0);
  expect(player.frame_wins).toBe(1);
  expect(player.frame_high_break).toBe(0);
  expect(player.game_high_break).toBe(1);

  state.commit_foul(4);
  state.end_frame();
  expect(player.frame_wins).toBe(2);
  expect(state.is_game_winner(player.pid)).toBe(true);
  expect(state.can_new_frame()).toBe(false);
});
