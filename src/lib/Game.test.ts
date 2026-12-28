// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { beforeEach, expect, it } from 'vitest';
import { Game } from './Game.svelte.ts';
import { SaveGame } from './SaveGame.svelte.ts';
import { new_options, setup_storage } from './test-utils.ts';

beforeEach(setup_storage);

function new_game() {
  const saves = new SaveGame('test');
  const slot = saves.new_game_slot();
  const game = new Game();
  game.new_game(new_options(), slot);
  return { game, slot };
}

it('restores a playable break and its history from autosave', () => {
  const { game, slot } = new_game();
  game.pot_ball(1);
  game.pot_ball(7);

  const loaded = new Game();
  loaded.load(slot);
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
  resumed.load(slot);
  expect(resumed.state.current_player().cur_break).toBe(6);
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
