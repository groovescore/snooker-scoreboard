// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { beforeEach, expect, it } from 'vitest';
import v010 from '../../tests/fixtures/legacy-v0.1.0.json?raw';
import v020 from '../../tests/fixtures/legacy-v0.2.0.json?raw';
import { Game } from './Game.svelte.ts';
import { SaveGame } from './SaveGame.svelte.ts';
import type { GameOptions } from './State.ts';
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

  const game: Game = new Game();
  game.load(0);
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
});
