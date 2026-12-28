// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { beforeEach, describe, expect, it } from 'vitest';
import { State } from './State.ts';
import { new_options, setup_storage } from './test-utils.ts';

beforeEach(setup_storage);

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
});
