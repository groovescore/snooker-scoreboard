// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { expect, it } from 'vitest';
import type { SavedPlayer } from './Player.ts';
import type { SavedState } from './State.ts';
import v020 from '../../tests/fixtures/legacy-v0.2.0.json?raw';
import { read_legacy_game, read_save, type SavedGame } from './save-format.ts';

function saved_game(): SavedGame {
  const legacy: unknown = JSON.parse(v020);
  return read_legacy_game(legacy);
}

it('rejects invalid game options without coercing values', () => {
  const save: SavedGame = saved_game();
  for (const options of [
    {},
    { num_reds: 8, num_frames: 3 },
    { num_reds: '10', num_frames: 3 },
    { num_reds: 10, num_frames: 2 },
    { num_reds: 10, num_frames: 37 },
  ]) {
    expect(() => read_save({ ...save, game: { ...save.game, options } })).toThrow();
  }
});

it('checks player identity, scores and break entries in the selected snapshot', () => {
  const save: SavedGame = saved_game();
  const current: SavedState = save.game.undo_stack[save.game.undo_index];
  const original: SavedPlayer = current.players[0];
  const players: unknown[] = current.players;
  for (const change of [
    { pid: 1 }, { points: '1' }, { points: -1 }, { frame_wins: 0.5 },
    { _cur_break: [8] }, { _last_break: [-3] }, { _last_break: null },
  ]) {
    players[0] = { ...original, ...change };
    expect(() => read_save(save)).toThrow();
  }
  players[0] = { ...original, _last_break: [1, 7, -4] };
  expect(() => read_save(save)).not.toThrow();
  players.pop();
  expect(() => read_save(save)).toThrow();
});

it('requires a current snapshot within the history', () => {
  const save: SavedGame = saved_game();
  for (const undo_index of [-1, 0.5, '1', save.game.undo_stack.length])
    expect(() => read_save({ ...save, game: { ...save.game, undo_index } })).toThrow();
  expect(() => read_save({ ...save, game: { ...save.game, undo_stack: [] } })).toThrow();
});
