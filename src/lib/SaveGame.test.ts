// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { beforeEach, expect, it, vi } from 'vitest';
import v010 from '../../tests/fixtures/legacy-v0.1.0.json?raw';
import v020 from '../../tests/fixtures/legacy-v0.2.0.json?raw';
import { Game } from './Game.svelte.ts';
import { SaveGame } from './SaveGame.svelte.ts';
import { read_legacy_game, schema_version, type SaveHeader, type SavedGame } from './save-format.ts';
import type { GameOptions, SavedState } from './State.ts';
import { setup_storage } from './test-utils.ts';

beforeEach(setup_storage);

type LegacySaveCase = {
  release: string;
  json: string;
  reds: number;
  frames: number;
  player: number;
};

// Captured after potting the first red with each tagged release's own writer.
it.each([
  { release: 'v0.1.0', json: v010, reds: 6, frames: 0, player: 0 },
  { release: 'v0.2.0', json: v020, reds: 10, frames: 3, player: 1 },
])('resumes a game saved by $release', ({ json, reds, frames, player }: LegacySaveCase) => {
  localStorage.setItem('groovescore-save-0', json);
  const saves: SaveGame = new SaveGame('groovescore');
  expect(saves.saved_games[0].slot).toBe(0);
  expect(saves.saved_games[0].timestamp).toBeGreaterThan(0);
  expect(saves.saved_games[0].modified_at).toBe(saves.saved_games[0].timestamp);

  const game: Game = new Game();
  expect(game.load(0)).toBe(true);
  expect(localStorage.getItem('groovescore-game-0')).toBeNull();
  expect(game.state.max_frames).toBe(frames);
  expect(game.state.num_reds()).toBe(reds - 1);
  expect(game.state.current_player().pid).toBe(player);
  expect(game.state.current_player().cur_break).toBe(1);
  expect(game.state.can_pot_ball(7)).toBe(true);

  const options: GameOptions = game.state.options;
  expect(options).toEqual({ num_reds: reds, num_frames: frames });
  game.undo();
  expect(game.state.options).toBe(options);
  expect(game.state.num_reds()).toBe(reds);
  expect(game.state.current_player().points).toBe(0);
  game.redo();
  game.pot_ball(7);
  expect(game.state.current_player().points).toBe(8);
  expect(localStorage.getItem('groovescore-save-0')).toBe(json);
  const resumed: Game = new Game();
  expect(resumed.load(0)).toBe(true);
  expect(resumed.state.current_player().points).toBe(8);
});

it('lists the players from the selected snapshot, not the redo history', () => {
  const save: SavedGame = read_legacy_game(JSON.parse(v020)).save;
  save.game.undo_index = 0;
  save.game.undo_stack[0].players[0].name = 'Alice';
  save.game.undo_stack[0].players[1].name = 'Bob';
  localStorage.setItem('groovescore-game-0', JSON.stringify(save));

  const saves: SaveGame = new SaveGame('groovescore');
  expect(saves.saved_games[0].player_names).toEqual(['Alice', 'Bob']);
});

it('updates the modification time on writes, not when loading a game', () => {
  localStorage.setItem('groovescore-save-0', v020);
  const saves: SaveGame = new SaveGame('groovescore');
  const created_at: number = saves.saved_games[0].timestamp;
  const game: Game = new Game();
  expect(game.load(0)).toBe(true);

  function check_time(modified_at: number): void {
    saves.reload();
    expect(saves.saved_games[0]).toMatchObject({ timestamp: created_at, modified_at });
  }

  vi.useFakeTimers();
  try {
    vi.setSystemTime(1000);
    game.edit_points(0, 1);
    check_time(1000);
    vi.setSystemTime(2000);
    game.undo();
    check_time(2000);
    vi.setSystemTime(3000);
    expect(game.load(0)).toBe(true);
    check_time(2000);
    game.redo();
    check_time(3000);
  } finally {
    vi.useRealTimers();
  }
});

it('preserves the game creation time when history starts in a later frame', () => {
  const saves: SaveGame = new SaveGame('groovescore');
  const save: SavedGame = {
    schema_version, app_version: '0.2.0', created_at: 1000, modified_at: 1500,
    game: { options: { num_reds: 10, num_frames: 3 }, undo_stack: JSON.parse(v020), undo_index: 1 },
  };
  localStorage.setItem('groovescore-game-0', JSON.stringify(save));
  const game: Game = new Game();
  expect(game.load(0)).toBe(true);
  game.pot_ball(7);
  saves.reload();
  expect(saves.saved_games[0].timestamp).toBe(1000);
});

it('keeps only contiguous undo and redo history around the selected score', () => {
  const save: SavedGame = read_legacy_game(JSON.parse(v020)).save;
  const state: SavedState = save.game.undo_stack[1];
  function score(points: number): SavedState {
    const snapshot: SavedState = structuredClone(state);
    snapshot.players[snapshot.cur_pid].points = points;
    return snapshot;
  }

  const snapshots: unknown[] = [score(1), null, score(3), score(4), score(5), { ...state, players: [] }, score(7)];
  const json: string = JSON.stringify({
    ...save, game: { ...save.game, undo_stack: snapshots, undo_index: 3 },
  });
  localStorage.setItem('groovescore-game-0', json);
  const saves: SaveGame = new SaveGame('groovescore');
  expect(saves.saved_games[0].incomplete).toBe(true);
  const game: Game = new Game();
  expect(game.load(0)).toBe(true);
  expect(localStorage.getItem('groovescore-game-0')).toBe(json);
  expect(game.state.current_player().points).toBe(4);
  game.undo();
  expect(game.state.current_player().points).toBe(3);
  expect(game.can_undo).toBe(false);
  game.redo();
  game.redo();
  expect(game.state.current_player().points).toBe(5);
  expect(game.can_redo).toBe(false);
});

it('rejects a corrupt selected snapshot even when the last snapshot is valid', () => {
  const save: SavedGame = read_legacy_game(JSON.parse(v020)).save;
  save.game.undo_index = 0;
  save.game.undo_stack[0].players[0].points = -1;
  localStorage.setItem('groovescore-game-0', JSON.stringify(save));
  const saves: SaveGame = new SaveGame('groovescore');
  expect(saves.saved_games[0].status).toBe('corrupt');
  expect(new Game().load(0)).toBe(false);
});

it('recovers the current legacy score even when the first snapshot is lost', () => {
  const legacy: unknown[] = JSON.parse(v020);
  legacy[0] = null;
  localStorage.setItem('groovescore-save-0', JSON.stringify(legacy));
  const saves: SaveGame = new SaveGame('groovescore');
  expect(saves.saved_games[0].incomplete).toBe(true);
  const game: Game = new Game();
  expect(game.load(0)).toBe(true);
  expect(game.state.current_player().points).toBe(1);
  expect(game.can_undo).toBe(false);
  expect(game.can_redo).toBe(false);
});

function newer_save(slot: number): void {
  const header: SaveHeader = { schema_version: schema_version + 1, app_version: '9.0.0', created_at: 1000 + slot, modified_at: 3000 + slot };
  localStorage.setItem(`groovescore-game-${slot}`, JSON.stringify({ ...header, game: { unknown: true } }));
}

it('lists newer saves by header without interpreting the payload or falling back', () => {
  localStorage.setItem('groovescore-save-2', v020);
  newer_save(2);
  const saves: SaveGame = new SaveGame('groovescore');
  expect(saves.saved_games[0]).toEqual({ slot: 2, status: 'newer', timestamp: 1002, modified_at: 3002, app_version: '9.0.0' });
  expect(new Game().load(2)).toBe(false);
  expect(saves.new_game_slot()).not.toBe(2);
});

it('selects the most recently modified readable game if less than six hours old at startup', () => {
  const saves: SaveGame = new SaveGame('groovescore');
  const six_hours: number = 6 * 60 * 60 * 1000;
  expect(saves.recent_game(3000)).toBeUndefined();

  newer_save(0);
  const save: SavedGame = read_legacy_game(JSON.parse(v020)).save;
  localStorage.setItem('groovescore-game-1', JSON.stringify({ ...save, modified_at: 1000 }));
  localStorage.setItem('groovescore-game-2', JSON.stringify({ ...save, modified_at: 2000 }));
  saves.reload();
  expect(saves.recent_game(3000)?.slot).toBe(2);
  expect(saves.recent_game(2000 + six_hours - 1)?.slot).toBe(2);
  expect(saves.recent_game(2000 + six_hours)).toBeUndefined();
  expect(new Game().load(2)).toBe(true);
});

it('offers no new game slot when all three saves require a newer app', () => {
  [0, 1, 2].forEach(newer_save);
  const saves: SaveGame = new SaveGame('groovescore');
  expect(saves.new_game_slot()).toBeUndefined();
});

it('prefers empty slots, then corrupt slots, then the least recently modified supported game', () => {
  newer_save(0);
  localStorage.setItem('groovescore-game-2', '{');
  const saves: SaveGame = new SaveGame('groovescore');
  expect(saves.new_game_slot()).toBe(1);

  localStorage.setItem('groovescore-save-1', v010);
  saves.reload();
  expect(saves.new_game_slot()).toBe(2);

  localStorage.setItem('groovescore-game-2', JSON.stringify({
    schema_version, app_version: '0.2.0', created_at: 2000, modified_at: 4000000000000,
    game: { options: { num_reds: 10, num_frames: 3 }, undo_stack: JSON.parse(v020), undo_index: 1 },
  }));
  saves.reload();
  expect(saves.saved_games.map(({ slot }) => slot)).toEqual([2, 1, 0]);
  expect(saves.new_game_slot()).toBe(1);
});

it('does not treat a storage access failure as a corrupt save', () => {
  vi.spyOn(localStorage, 'getItem').mockImplementation(() => { throw new Error('Access denied'); });
  const saves: SaveGame = new SaveGame('groovescore');
  expect(saves.new_game_slot()).toBeUndefined();
});
