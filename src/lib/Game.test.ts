// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { beforeEach, expect, it, vi } from 'vitest';
import { Game } from './Game.svelte.ts';
import { SaveGame } from './SaveGame.svelte.ts';
import type { Options } from './Options.svelte.ts';
import type { SavedGame } from './save-format.ts';
import type { SavedState } from './State.ts';
import { version } from '../../package.json';
import { new_options, setup_storage } from './test-utils.ts';

beforeEach(setup_storage);

function new_game(options: Options = new_options()): { game: Game, key: string } {
  const saves: SaveGame = new SaveGame('test');
  const game: Game = new Game();
  game.new_game(options, 10);
  saves.reload();
  return { game, key: saves.saved_games[0].key };
}

it('saves the player choice on a respotted black as a separate undo step', () => {
  const { game, key } = new_game();
  while (game.state.num_balls(0) > 1)
    game.minus_balls();
  game.edit_points(1, 7);
  const before: SavedState = game.state.snapshot();
  game.pot_ball(7);
  const pending: SavedState = game.state.snapshot();
  game.select_player(0);

  const loaded: Game = new Game();
  expect(loaded.load(key)).toBe(true);
  expect(loaded.state.is_current_player(0)).toBe(true);
  loaded.end_turn();
  loaded.pot_ball(7);
  expect(loaded.state.is_frame_winner(1)).toBe(true);
  loaded.undo();
  expect(loaded.state.respot_black).toBe(true);
  expect(loaded.state.is_current_player(1)).toBe(true);
  loaded.undo();
  expect(loaded.state.is_current_player(0)).toBe(true);
  loaded.undo();

  const resumed: Game = new Game();
  expect(resumed.load(key)).toBe(true);
  expect(resumed.state.snapshot()).toEqual(pending);
  const stored: string | null = localStorage.getItem(key);
  resumed.select_player(2);
  resumed.pot_ball(7);
  resumed.commit_foul(7);
  resumed.pot_free_ball();
  resumed.end_turn();
  expect(localStorage.getItem(key)).toBe(stored);
  expect(resumed.can_redo).toBe(true);
  resumed.undo();
  expect(resumed.state.snapshot()).toEqual(before);
  resumed.redo();
  expect(resumed.state.snapshot()).toEqual(pending);
  resumed.redo();
  expect(resumed.state.is_current_player(0)).toBe(true);
  resumed.redo();
  resumed.redo();
  expect(resumed.state.is_frame_winner(1)).toBe(true);
});

it('retries a failed initial save on the first shot', () => {
  vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => {
    throw new DOMException('Storage full', 'QuotaExceededError');
  });
  const saves: SaveGame = new SaveGame('test');
  const game: Game = new Game();
  game.new_game(new_options(), 10);
  expect(game.active).toBe(true);
  expect(game.save_failed).toBe(true);
  saves.reload();
  expect(saves.saved_games).toHaveLength(0);

  game.pot_ball(1);
  expect(game.save_failed).toBe(false);
  saves.reload();
  const loaded: Game = new Game();
  expect(loaded.load(saves.saved_games[0].key)).toBe(true);
  expect(loaded.state.current_player().points).toBe(1);
});

it('can resume a game before the first shot and after match completion', () => {
  const options: Options = new_options();
  options.num_frames = 1;
  const { game, key } = new_game(options);
  const loaded: Game = new Game();
  expect(game.active).toBe(true);
  expect(loaded.load(key)).toBe(true);
  expect(loaded.state.snapshot()).toEqual(game.state.snapshot());
  expect(loaded.can_undo).toBe(false);
  expect(loaded.can_redo).toBe(false);

  game.pot_ball(1);
  game.end_frame();
  expect(game.active).toBe(true);
  expect(game.state.is_game_winner(0)).toBe(true);

  expect(loaded.load(key)).toBe(true);
  expect(loaded.active).toBe(true);
  expect(loaded.can_undo).toBe(true);
});

it('keeps the autosave readable when the clock moves backwards between shots', () => {
  const { game, key } = new_game();
  vi.useFakeTimers();
  try {
    vi.setSystemTime(2000);
    game.pot_ball(1);
    vi.setSystemTime(1000);
    game.pot_ball(7);
  } finally {
    vi.useRealTimers();
  }

  const loaded: Game = new Game();
  expect(loaded.load(key)).toBe(true);
  expect(loaded.state.current_player().points).toBe(8);
  expect(loaded.state.current_player().snapshot()._frame_time).toBe(0);
});

it('preserves the selected snapshot and redo history across reloads', () => {
  const { game, key } = new_game();
  game.pot_ball(1);
  game.pot_ball(7);
  game.undo();

  const loaded: Game = new Game();
  expect(loaded.load(key)).toBe(true);
  expect(loaded.state.current_player().points).toBe(1);
  expect(loaded.can_undo).toBe(true);
  expect(loaded.can_redo).toBe(true);

  loaded.undo();
  expect(loaded.load(key)).toBe(true);
  expect(loaded.state.current_player().points).toBe(0);
  expect(loaded.can_undo).toBe(false);

  loaded.redo();
  expect(loaded.load(key)).toBe(true);
  expect(loaded.state.current_player().points).toBe(1);
  expect(loaded.can_redo).toBe(true);

  loaded.redo();
  expect(loaded.load(key)).toBe(true);
  expect(loaded.state.current_player().points).toBe(8);
  expect(loaded.can_redo).toBe(false);
});

it('stores immutable game options and version metadata once per game', () => {
  const setup: Options = new_options();
  setup.mode = 0;
  setup.num_frames = 3;
  const { game, key } = new_game(setup);
  setup.mode = 2;
  setup.num_frames = 5;
  game.pot_ball(1);

  const saved: SavedGame = JSON.parse(localStorage.getItem(key));
  expect(saved.schema_version).toBe(1);
  expect(saved.app_version).toBe(version);
  expect(saved.created_at).toBe(game.state.timestamp);
  expect(saved.game.options).toEqual({ num_reds: 6, num_frames: 3 });
  expect(saved.game.undo_index).toBe(1);
  for (const snapshot of saved.game.undo_stack) {
    expect(snapshot).not.toHaveProperty('version');
    expect(snapshot).not.toHaveProperty('options');
    expect(snapshot).not.toHaveProperty('max_frames');
    expect(snapshot).not.toHaveProperty('max_balls');
  }

  saved.app_version = '0.1.0';
  localStorage.setItem(key, JSON.stringify(saved));
  const loaded: Game = new Game();
  expect(loaded.load(key)).toBe(true);
  loaded.end_frame();
  loaded.new_frame();
  expect(loaded.state.max_frames).toBe(3);
  expect(loaded.state.num_reds()).toBe(6);
});

it('keeps playing after a failed write and retries on the next action', () => {
  const { game, key } = new_game();
  game.pot_ball(1);
  vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => {
    throw new DOMException('Storage full', 'QuotaExceededError');
  });
  game.pot_ball(7);
  expect(game.save_failed).toBe(true);
  expect(game.state.current_player().points).toBe(8);

  const loaded: Game = new Game();
  expect(loaded.load(key)).toBe(true);
  expect(loaded.state.current_player().points).toBe(1);

  game.pot_ball(1);
  expect(game.save_failed).toBe(false);
  expect(loaded.load(key)).toBe(true);
  expect(loaded.state.current_player().points).toBe(9);
  loaded.undo();
  expect(loaded.state.current_player().points).toBe(8);
});

it('restores a playable break and its history from autosave', () => {
  const { game, key } = new_game();
  game.pot_ball(1);
  game.pot_ball(7);

  const loaded = new Game();
  loaded.load(key);
  expect(loaded.state.current_player().cur_break).toBe(8);
  expect(loaded.state.num_reds()).toBe(14);
  expect(loaded.can_undo).toBe(true);

  loaded.undo();
  expect(loaded.state.current_player().points).toBe(1);
  expect(loaded.state.can_pot_ball(5)).toBe(true);
  expect(loaded.can_redo).toBe(true);

  loaded.pot_ball(5);
  expect(loaded.can_redo).toBe(false);
  const resumed = new Game();
  resumed.load(key);
  expect(resumed.state.current_player().cur_break).toBe(6);
});

it('shows zero elapsed time for a frame ended before the first shot', () => {
  const { game, key } = new_game();
  game.edit_points(0, 1);
  game.end_frame();

  const loaded: Game = new Game();
  expect(loaded.load(key)).toBe(true);
  expect(loaded.state.is_frame_winner(0)).toBe(true);
  expect(loaded.state.get_frame_time()).toBe('00:00');
  loaded.undo();
  expect(loaded.state.get_frame_time()).toBe('00:00');
  loaded.redo();
  expect(loaded.state.get_frame_time()).toBe('00:00');
});

it('finalizes the closing break when ending a frame manually', () => {
  const { game, key } = new_game();
  game.pot_ball(1);
  game.pot_ball(7);
  game.end_frame();

  const loaded: Game = new Game();
  expect(loaded.load(key)).toBe(true);
  expect(loaded.state.current_player().last_break).toBe(8);
  expect(loaded.state.current_player().cur_break).toBe(0);

  loaded.undo();
  expect(loaded.state.current_player().cur_break).toBe(8);
  expect(loaded.state.current_player().last_break).toBe(0);
  loaded.redo();
  expect(loaded.state.current_player().last_break).toBe(8);
});

it('keeps the previous break when ending a frame before the next shot', () => {
  const { game }: { game: Game } = new_game();
  game.pot_ball(1);
  game.end_turn();
  game.end_turn();
  game.end_frame();
  expect(game.state.current_player().last_break).toBe(1);
});

it('undoes and redoes a frame transition without changing earlier scores', () => {
  const { game } = new_game();
  game.pot_ball(1);
  game.end_frame();
  game.new_frame();

  game.undo();
  expect(game.state.is_frame_winner(0)).toBe(true);
  expect(game.state.num_frames).toBe(1);
  game.undo();
  expect(game.state.num_frames).toBe(0);
  expect(game.state.current_player().points).toBe(1);
  expect(game.state.current_player().frame_wins).toBe(0);

  game.redo();
  game.redo();
  expect(game.state.is_current_player(1)).toBe(true);
  expect(game.state.other_player().points).toBe(0);
  expect(game.state.other_player().frame_wins).toBe(1);
  expect(game.can_redo).toBe(false);
});
