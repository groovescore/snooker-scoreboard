// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

import { expect, it } from 'vitest';
import type { SavedPlayer } from './Player.ts';
import type { SavedState } from './State.ts';
import v010 from '../../tests/fixtures/legacy-v0.1.0.json?raw';
import v020 from '../../tests/fixtures/legacy-v0.2.0.json?raw';
import { read_legacy_game, read_save, type SavedGame } from './save-format.ts';

function saved_game(): SavedGame {
  const legacy: unknown = JSON.parse(v020);
  return read_legacy_game(legacy).save;
}

it.each([
  { release: 'v0.1.0', json: v010 },
  { release: 'v0.2.0', json: v020 },
])('preserves $release history after a backwards clock adjustment', ({ json }) => {
  const snapshots: SavedState[] = JSON.parse(json);
  const expected: SavedGame = read_legacy_game(snapshots).save;
  snapshots[0].players[0]._frame_time = -500;
  snapshots[snapshots.length - 1].players[1]._frame_time = -1000;
  expect(read_legacy_game(snapshots)).toEqual({ status: 'ready', save: expected, incomplete: false });
});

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
    { pid: 1 }, { points: '1' }, { points: -1 }, { frame_wins: 0.5 }, { _frame_time: -1 },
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

it('rejects invalid fields in the current frame', () => {
  const save: SavedGame = saved_game();
  const current: SavedState = save.game.undo_stack[save.game.undo_index];
  for (const change of [
    { cur_pid: 2 }, { break_off_pid: -1 }, { foul: 1 }, { red: 'false' },
    { _num_balls: -1 }, { _num_balls: 17 }, { timestamp: -1 },
    { awaiting_player_selection: 1 }, { awaiting_player_selection: true, respot_black: false },
  ]) {
    const game: unknown = { ...save.game, undo_stack: [{ ...current, ...change }], undo_index: 0 };
    expect(() => read_save({ ...save, game })).toThrow();
  }
});

it('accepts a manual ball count correction without a corresponding pot', () => {
  const save: SavedGame = saved_game();
  const current: SavedState = save.game.undo_stack[save.game.undo_index];
  save.game.undo_stack.push({ ...current, _num_balls: current._num_balls - 1 });
  save.game.undo_index++;
  expect(read_save(save)).toMatchObject({ status: 'ready', save });
});

it('defaults to player selection only for a live respotted black in older saves', () => {
  const save: SavedGame = saved_game();
  const current: SavedState = save.game.undo_stack[save.game.undo_index];
  for (const over of [false, true]) {
    const snapshot: Partial<SavedState> = { ...current, respot_black: true, _frame_over: over };
    delete snapshot.awaiting_player_selection;
    const game: unknown = { ...save.game, undo_stack: [snapshot], undo_index: 0 };
    expect(read_save({ ...save, game })).toMatchObject({
      status: 'ready', save: { game: { undo_index: 0, undo_stack: [{ awaiting_player_selection: !over }] } },
    });
  }
});

it('requires a current snapshot within the history', () => {
  const save: SavedGame = saved_game();
  for (const undo_index of [-1, 0.5, '1', save.game.undo_stack.length])
    expect(() => read_save({ ...save, game: { ...save.game, undo_index } })).toThrow();
  expect(() => read_save({ ...save, game: { ...save.game, undo_stack: [] } })).toThrow();
});
