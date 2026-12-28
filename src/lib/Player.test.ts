// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { expect, it } from 'vitest';
import { Player, type SavedPlayer } from './Player.ts';

it('round-trips saved player fields without sharing break arrays', () => {
  const saved: SavedPlayer = {
    pid: 1,
    name: 'Player 2',
    frame_wins: 2,
    game_high_break: 42,
    game_balls: 35,
    _game_pot_timestamp: 1767225600000,
    points: 15,
    frame_high_break: 8,
    frame_balls: 4,
    _frame_time: 30000,
    _frame_shots: 5,
    _cur_break: [1, 7],
    _last_break: [1, 6, -4],
  };

  const player: Player = Player.from_snapshot(saved);
  expect(JSON.parse(JSON.stringify(player))).toEqual(saved);
  const snapshot: SavedPlayer = player.snapshot();
  player.log_foul(5);
  player._last_break.push(1);
  expect(saved._cur_break).toEqual([1, 7]);
  expect(saved._last_break).toEqual([1, 6, -4]);
  expect(snapshot).toEqual(saved);
});
