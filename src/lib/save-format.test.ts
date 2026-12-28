// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { expect, it } from 'vitest';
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

it('requires a current snapshot within the history', () => {
  const save: SavedGame = saved_game();
  for (const undo_index of [-1, 0.5, '1', save.game.undo_stack.length])
    expect(() => read_save({ ...save, game: { ...save.game, undo_index } })).toThrow();
  expect(() => read_save({ ...save, game: { ...save.game, undo_stack: [] } })).toThrow();
});
