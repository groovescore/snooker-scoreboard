// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { beforeEach, expect, it, vi } from 'vitest';
import v010 from '../../tests/fixtures/legacy-v0.1.0.json?raw';
import v020 from '../../tests/fixtures/legacy-v0.2.0.json?raw';
import { Game } from './Game.svelte.ts';
import { SaveGame, type SaveGameId } from './SaveGame.svelte.ts';
import { read_legacy_game, schema_version, type SaveHeader, type SavedGame } from './save-format.ts';
import type { GameOptions, SavedState } from './State.ts';
import { new_options, setup_storage } from './test-utils.ts';

beforeEach(setup_storage);

const legacy: string = 'groovescore-save-0';
const key: string = `groovescore-game-${crypto.randomUUID()}`;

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
  expect(saves.saved_games[0].key).toBe(legacy);
  expect(saves.saved_games[0].timestamp).toBeGreaterThan(0);
  expect(saves.saved_games[0].modified_at).toBe(saves.saved_games[0].timestamp);

  const game: Game = new Game();
  expect(game.load(legacy)).toBe(true);
  expect(localStorage.length).toBe(1);
  expect(localStorage.getItem(legacy)).toBe(json);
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
  expect(localStorage.getItem(legacy)).toBeNull();
  saves.reload();
  expect(saves.saved_games).toHaveLength(1);
  const resumed: Game = new Game();
  expect(resumed.load(saves.saved_games[0].key)).toBe(true);
  expect(resumed.state.current_player().points).toBe(8);
});

it('lists the players from the selected snapshot, not the redo history', () => {
  const save: SavedGame = read_legacy_game(JSON.parse(v020)).save;
  save.game.undo_index = 0;
  save.game.undo_stack[0].players[0].name = 'Alice';
  save.game.undo_stack[0].players[1].name = 'Bob';
  localStorage.setItem(key, JSON.stringify(save));

  const saves: SaveGame = new SaveGame('groovescore');
  expect(saves.saved_games[0].player_names).toEqual(['Alice', 'Bob']);
});

it('updates the modification time on writes, not when loading a game', () => {
  localStorage.setItem('groovescore-save-0', v020);
  const saves: SaveGame = new SaveGame('groovescore');
  const created_at: number = saves.saved_games[0].timestamp;
  const game: Game = new Game();
  expect(game.load(legacy)).toBe(true);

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
    expect(game.load(saves.saved_games[0].key)).toBe(true);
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
  localStorage.setItem(key, JSON.stringify(save));
  const game: Game = new Game();
  expect(game.load(key)).toBe(true);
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
  localStorage.setItem(key, json);
  const saves: SaveGame = new SaveGame('groovescore');
  expect(saves.saved_games[0].incomplete).toBe(true);
  const game: Game = new Game();
  expect(game.load(key)).toBe(true);
  expect(localStorage.getItem(key)).toBe(json);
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
  localStorage.setItem(key, JSON.stringify(save));
  const saves: SaveGame = new SaveGame('groovescore');
  expect(saves.saved_games[0].status).toBe('corrupt');
  expect(new Game().load(key)).toBe(false);
});

it('recovers the current legacy score even when the first snapshot is lost', () => {
  const legacy: unknown[] = JSON.parse(v020);
  legacy[0] = null;
  localStorage.setItem('groovescore-save-0', JSON.stringify(legacy));
  const saves: SaveGame = new SaveGame('groovescore');
  expect(saves.saved_games[0].incomplete).toBe(true);
  const game: Game = new Game();
  expect(game.load(saves.saved_games[0].key)).toBe(true);
  expect(game.state.current_player().points).toBe(1);
  expect(game.can_undo).toBe(false);
  expect(game.can_redo).toBe(false);
});

function newer_save(): void {
  const header: SaveHeader = { schema_version: schema_version + 1, app_version: '9.0.0', created_at: 1000, modified_at: 3000 };
  localStorage.setItem(key, JSON.stringify({ ...header, game: { unknown: true } }));
}

function store_game(modified_at: number): string {
  const save: SavedGame = read_legacy_game(JSON.parse(v020)).save;
  const id: string = `groovescore-game-${crypto.randomUUID()}`;
  localStorage.setItem(id, JSON.stringify({ ...save, modified_at }));
  return id;
}

it('lists newer saves by header without interpreting the payload', () => {
  newer_save();
  const saves: SaveGame = new SaveGame('groovescore');
  expect(saves.saved_games[0]).toEqual({ key, status: 'newer', timestamp: 1000, modified_at: 3000, app_version: '9.0.0' });
  expect(new Game().load(key)).toBe(false);
});

it('selects the most recently modified readable game if less than six hours old at startup', () => {
  const saves: SaveGame = new SaveGame('groovescore');
  const six_hours: number = 6 * 60 * 60 * 1000;
  expect(saves.recent_game(3000)).toBeUndefined();

  newer_save();
  store_game(1000);
  const latest: string = store_game(2000);
  saves.reload();
  expect(saves.recent_game(3000)?.key).toBe(latest);
  expect(saves.recent_game(2000 + six_hours - 1)?.key).toBe(latest);
  expect(saves.recent_game(2000 + six_hours)).toBeUndefined();
  expect(new Game().load(latest)).toBe(true);
});

it('discovers only UUID games and released legacy keys', () => {
  for (const other of ['groovescore-game-0', 'groovescore-game-extra', 'groovescore-save-3', 'other-save-0', 'groovescore-settings'])
    localStorage.setItem(other, v020);
  const saves: SaveGame = new SaveGame('groovescore');
  expect(saves.saved_games).toHaveLength(0);
  const game: Game = new Game();
  game.new_game(new_options(), 3);
  saves.reload();
  const first: string = saves.saved_games[0].key;
  expect(first).toMatch(/^groovescore-game-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  game.pot_ball(1);
  game.new_game(new_options(), 3);
  saves.reload();
  expect(saves.saved_games).toHaveLength(2);
  expect(game.load(first)).toBe(true);
  expect(game.state.current_player().points).toBe(1);
});

it('keeps the legacy entry until migration succeeds', () => {
  localStorage.setItem(legacy, v010);
  const saves: SaveGame = new SaveGame('groovescore');
  const game: Game = new Game();
  expect(game.load(legacy)).toBe(true);
  vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw new Error('Full'); });
  game.undo();
  expect(game.save_failed).toBe(true);
  expect(localStorage.getItem(legacy)).toBe(v010);
  game.redo();
  expect(localStorage.getItem(legacy)).toBeNull();
  saves.reload();
  expect(saves.saved_games).toHaveLength(1);
});

it('does not delete a replacement legacy game during migration', () => {
  localStorage.setItem(legacy, v010);
  const saves: SaveGame = new SaveGame('groovescore');
  const game: Game = new Game();
  expect(game.load(legacy)).toBe(true);
  localStorage.setItem(legacy, v020);
  game.undo();
  expect(localStorage.getItem(legacy)).toBe(v020);
  saves.reload();
  expect(saves.saved_games).toHaveLength(2);
});

it('keeps using the migrated key when removing the legacy entry fails', () => {
  localStorage.setItem(legacy, v010);
  const saves: SaveGame = new SaveGame('groovescore');
  const game: Game = new Game();
  expect(game.load(legacy)).toBe(true);
  vi.spyOn(localStorage, 'removeItem').mockImplementationOnce(() => { throw new Error('Access denied'); });
  game.undo();
  expect(game.save_failed).toBe(false);
  game.redo();
  saves.reload();
  expect(saves.saved_games).toHaveLength(2);
  expect(localStorage.getItem(legacy)).toBe(v010);
});

it('does not overwrite a game upgraded by another build after loading', () => {
  localStorage.setItem(key, JSON.stringify(read_legacy_game(JSON.parse(v020)).save));
  const saves: SaveGame = new SaveGame('groovescore');
  const game: Game = new Game();
  expect(game.load(key)).toBe(true);
  newer_save();
  game.undo();
  expect(game.save_failed).toBe(true);
  saves.reload();
  expect(saves.saved_games[0].status).toBe('newer');
});

it('prunes the least recently modified games, including legacy saves, only after a successful write', () => {
  const saves: SaveGame = new SaveGame('groovescore');
  newer_save();
  localStorage.setItem(legacy, v010);
  const oldest: string = store_game(1);
  const latest: string = store_game(4000000000000);
  const previous: string = store_game(3000000000000);
  const game: Game = new Game();
  vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw new Error('Full'); });
  game.new_game(new_options(), 3);
  expect(localStorage.length).toBe(5);
  game.pot_ball(1);
  expect(localStorage.getItem(legacy)).toBeNull();
  expect(localStorage.getItem(oldest)).toBeNull();
  saves.reload();
  expect(saves.saved_games.map(({ key }) => key)).toEqual([latest, previous, expect.any(String), key]);
  store_game(2);
  game.undo();
  expect(localStorage.length).toBe(5);
});

it.each([10, 25, 'all'] as const)('applies retention %s beyond the old slot limit', (limit: 10 | 25 | 'all') => {
  const saves: SaveGame = new SaveGame('groovescore');
  for (let i: number = 0; i < 26; i++)
    store_game(i);
  new Game().new_game(new_options(), limit);
  saves.reload();
  expect(saves.saved_games).toHaveLength(limit === 'all' ? 27 : limit);
});

it('protects the loaded game before any shots and after legacy migration', () => {
  localStorage.setItem(legacy, v020);
  const saves: SaveGame = new SaveGame('groovescore');
  const game: Game = new Game();
  expect(game.load(legacy)).toBe(true);
  expect(saves.remove(saves.saved_games[0], game.active_key)).toBe(false);
  expect(localStorage.getItem(legacy)).toBe(v020);
  game.undo();
  saves.reload();
  expect(game.active_key).toBe(saves.saved_games[0].key);
  expect(saves.remove(saves.saved_games[0], game.active_key)).toBe(false);
  expect(localStorage.length).toBe(1);
});

it('deletes only the selected inactive game, including legacy and corrupt saves', () => {
  localStorage.setItem(legacy, v010);
  localStorage.setItem(key, '{');
  const older: string = store_game(1000);
  const saves: SaveGame = new SaveGame('groovescore');
  const game: Game = new Game();
  game.new_game(new_options(), 10);
  saves.reload();
  for (const id of [older, legacy, key]) {
    const save: SaveGameId = saves.saved_games.find((entry: SaveGameId) => entry.key === id);
    expect(saves.remove(save, game.active_key)).toBe(true);
    expect(localStorage.getItem(id)).toBeNull();
  }
  expect(saves.saved_games.map(({ key }) => key)).toEqual([game.active_key]);
  expect(new Game().load(game.active_key)).toBe(true);
});

it('rechecks the save before deletion and protects newer formats', () => {
  localStorage.setItem(key, JSON.stringify(read_legacy_game(JSON.parse(v020)).save));
  const saves: SaveGame = new SaveGame('groovescore');
  newer_save();
  expect(saves.remove(saves.saved_games[0], undefined)).toBe(false);
  expect(saves.saved_games[0].status).toBe('newer');
  expect(saves.remove(saves.saved_games[0], undefined)).toBe(false);
  expect(localStorage.getItem(key)).not.toBeNull();
});

it('deletes listed games in bulk except active, newer and inaccessible saves', () => {
  newer_save();
  localStorage.setItem(legacy, v010);
  localStorage.setItem('groovescore-save-1', '{');
  localStorage.setItem('groovescore-settings', '{}');
  localStorage.setItem('groovescore-players', '{}');
  const older: string = store_game(1000);
  const inaccessible: string = store_game(2000);
  const game: Game = new Game();
  const saves: SaveGame = new SaveGame('groovescore');
  game.new_game(new_options(), 10);
  const read = localStorage.getItem.bind(localStorage);
  vi.spyOn(localStorage, 'getItem').mockImplementation((id: string) => {
    if (id === inaccessible)
      throw new Error('Access denied');
    return read(id);
  });
  saves.reload();
  const unlisted: string = store_game(4000);
  expect(saves.remove_all(game.active_key).sort()).toEqual([legacy, 'groovescore-save-1', older].sort());
  expect(saves.saved_games.map(({ key }) => key).sort()).toEqual([game.active_key, key, inaccessible, unlisted].sort());
  expect(localStorage.getItem('groovescore-settings')).toBe('{}');
  expect(localStorage.getItem('groovescore-players')).toBe('{}');
});

it('continues bulk deletion after a failure and skips changed saves', () => {
  const failed: string = store_game(3000);
  const changed: string = store_game(2000);
  const other: string = store_game(1000);
  const saves: SaveGame = new SaveGame('groovescore');
  localStorage.setItem(changed, localStorage.getItem(failed));
  vi.spyOn(localStorage, 'removeItem').mockImplementationOnce(() => { throw new Error('Access denied'); });
  expect(saves.remove_all(undefined)).toEqual([other]);
  expect(saves.saved_games).toHaveLength(2);
  expect(saves.remove_all(undefined).sort()).toEqual([failed, changed].sort());
  expect(saves.saved_games).toHaveLength(0);
});

it('reports failed deletion without losing the save', () => {
  localStorage.setItem(legacy, v020);
  const saves: SaveGame = new SaveGame('groovescore');
  vi.spyOn(localStorage, 'removeItem').mockImplementationOnce(() => { throw new Error('Access denied'); });
  expect(saves.remove(saves.saved_games[0], undefined)).toBe(false);
  expect(localStorage.getItem(legacy)).toBe(v020);
  expect(saves.saved_games).toHaveLength(1);
});

it('does not treat a storage access failure as a corrupt save', () => {
  localStorage.setItem(legacy, v020);
  vi.spyOn(localStorage, 'getItem').mockImplementation(() => { throw new Error('Access denied'); });
  const saves: SaveGame = new SaveGame('groovescore');
  expect(saves.saved_games[0].status).toBe('unavailable');
  expect(saves.remove(saves.saved_games[0], undefined)).toBe(false);
  expect(localStorage.length).toBe(1);
  vi.spyOn(localStorage, 'key').mockImplementation(() => { throw new Error('Access denied'); });
  saves.reload();
  expect(saves.unavailable).toBe(true);
});
