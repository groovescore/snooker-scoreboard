// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2024 Jani Nikula <jani@nikula.org>

import { version } from '../../package.json';
import { State, type SavedState } from './State.ts';
import { read_save, read_legacy_game, schema_version, type ParsedSave, type SavedGame } from './save-format.ts';

type SaveResult = ParsedSave | { status: 'empty' | 'corrupt' | 'unavailable' };

export type SaveGameId = {
  slot: number;
  status: SaveResult['status'];
  timestamp: number; // creation time
  modified_at: number;
  player_names?: [string, string];
  app_version?: string;
  incomplete?: boolean;
};

export type LoadedGame = { created_at: number, undo_stack: State[], undo_index: number };

export class SaveGame {
  saved_games: SaveGameId[] = $state();
  private static prefix: string;

  constructor(saveprefix: string) {
    SaveGame.prefix = saveprefix;
    this.reload();
  }

  private static read(slot: number): SaveResult {
    let json: string | null;
    let legacy: boolean;
    try {
      json = localStorage.getItem(`${this.prefix}-game-${slot}`);
      // Never fall back to a stale legacy save if the new key exists.
      legacy = json === null;
      if (legacy)
        json = localStorage.getItem(`${this.prefix}-save-${slot}`);
    } catch {
      return { status: 'unavailable' };
    }
    if (json === null)
      return { status: 'empty' };

    try {
      const data: unknown = JSON.parse(json);
      if (legacy)
        return read_legacy_game(data);
      return read_save(data);
    } catch {
      return { status: 'corrupt' };
    }
  }

  reload(): void {
    this.saved_games = [0, 1, 2].map((slot: number): SaveGameId => {
      const result: SaveResult = SaveGame.read(slot);
      if (result.status !== 'ready' && result.status !== 'newer')
        return { slot, status: result.status, timestamp: 0, modified_at: 0 };

      const { created_at, modified_at } = result.save;
      if (result.status === 'ready') {
        const { undo_stack, undo_index } = result.save.game;
        const { players } = undo_stack[undo_index];
        return {
          slot, status: result.status, timestamp: created_at, modified_at,
          player_names: [players[0].name, players[1].name], incomplete: result.incomplete,
        };
      }
      return { slot, status: result.status, timestamp: created_at, modified_at, app_version: result.save.app_version };
    }).sort((a: SaveGameId, b: SaveGameId) => b.modified_at - a.modified_at);
  }

  recent_game(now: number): SaveGameId | undefined {
    const six_hours: number = 6 * 60 * 60 * 1000;
    return this.saved_games.find((save: SaveGameId) =>
      save.status === 'ready' && save.modified_at <= now && now - save.modified_at < six_hours);
  }

  new_game_slot(): number | undefined {
    // Never replace a newer save or assume an inaccessible slot is empty.
    for (const status of ['empty', 'corrupt', 'ready']) {
      const oldest: SaveGameId | undefined = this.saved_games.filter((s: SaveGameId) => s.status === status).pop();
      if (oldest)
        return oldest.slot;
    }
    return undefined;
  }

  static save({ created_at, undo_stack, undo_index }: LoadedGame, slot: number): boolean {
    const save: SavedGame = {
      schema_version,
      app_version: version,
      created_at,
      modified_at: Date.now(),
      game: {
        options: undo_stack[0].options,
        undo_stack: undo_stack.map((state: State) => state.snapshot()),
        undo_index,
      },
    };
    const json: string = JSON.stringify(save);
    try {
      localStorage.setItem(`${this.prefix}-game-${slot}`, json);
      return true;
    } catch {
      return false;
    }
  }

  static load(slot: number): LoadedGame | null {
    const result: SaveResult = this.read(slot);
    if (result.status !== 'ready')
      return null;

    const { game }: SavedGame = result.save;
    const undo_stack: State[] = game.undo_stack.map((snapshot: SavedState) =>
      State.from_snapshot(game.options, snapshot));
    return { created_at: result.save.created_at, undo_stack, undo_index: game.undo_index };
  }
}
