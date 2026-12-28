// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2024, 2026 Jani Nikula <jani@nikula.org>

import { version } from '../../package.json';
import type { GameRetention } from './Settings.ts';
import { State, type SavedState } from './State.ts';
import { read_save, read_legacy_game, schema_version, type ParsedSave, type SavedGame } from './save-format.ts';

type SaveResult = (ParsedSave & { json: string }) | { status: 'corrupt' | 'unavailable' };

export type SaveGameId = {
  key: string;
  status: SaveResult['status'];
  timestamp: number; // creation time
  modified_at: number;
  player_names?: [string, string];
  app_version?: string;
  incomplete?: boolean;
};

type GameHistory = { created_at: number, undo_stack: State[], undo_index: number };
type StoredGame = { key: string, json: string };
export type SaveTarget = StoredGame | { retention: GameRetention };
export type LoadedGame = GameHistory & { target: StoredGame };

const game_key: RegExp = /^game-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const legacy_key: RegExp = /^save-[012]$/;

function uuid(): string {
  if (crypto.randomUUID)
    return crypto.randomUUID();

  // randomUUID requires a secure context, unlike getRandomValues on a LAN.
  const bytes: Uint8Array = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex: string = Array.from(bytes, (byte: number) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function can_remove(save: SaveGameId, active_key: string | undefined): boolean {
  return save.key !== active_key && (save.status === 'ready' || save.status === 'corrupt');
}

export class SaveGame {
  saved_games: SaveGameId[] = $state([]);
  unavailable: boolean = $state(false);
  private static prefix: string;

  constructor(saveprefix: string) {
    SaveGame.prefix = `${saveprefix}-`;
    this.reload();
  }

  private static read(key: string): SaveResult {
    let json: string | null;
    try {
      json = localStorage.getItem(key);
    } catch {
      return { status: 'unavailable' };
    }
    if (json === null)
      return { status: 'unavailable' };

    try {
      const data: unknown = JSON.parse(json);
      const parsed: ParsedSave = key.startsWith(`${this.prefix}save-`) ? read_legacy_game(data) : read_save(data);
      return { ...parsed, json };
    } catch {
      return { status: 'corrupt' };
    }
  }

  private static list(): SaveGameId[] {
    const saves: SaveGameId[] = [];
    for (let i: number = 0; i < localStorage.length; i++) {
      const key: string | null = localStorage.key(i);
      if (!key?.startsWith(this.prefix))
        continue;
      const suffix: string = key.slice(this.prefix.length);
      if (!game_key.test(suffix) && !legacy_key.test(suffix))
        continue;

      const result: SaveResult = this.read(key);
      if (result.status !== 'ready' && result.status !== 'newer') {
        saves.push({ key, status: result.status, timestamp: 0, modified_at: 0 });
        continue;
      }

      const { created_at, modified_at } = result.save;
      const entry: SaveGameId = { key, status: result.status, timestamp: created_at, modified_at };
      if (result.status === 'ready') {
        const { undo_stack, undo_index } = result.save.game;
        const { players } = undo_stack[undo_index];
        entry.player_names = [players[0].name, players[1].name];
        entry.incomplete = result.incomplete;
      } else {
        entry.app_version = result.save.app_version;
      }
      saves.push(entry);
    }
    return saves.sort((a: SaveGameId, b: SaveGameId) => b.modified_at - a.modified_at);
  }

  reload(): void {
    try {
      this.saved_games = SaveGame.list();
      this.unavailable = false;
    } catch {
      this.saved_games = [];
      this.unavailable = true;
    }
  }

  recent_game(now: number): SaveGameId | undefined {
    const six_hours: number = 6 * 60 * 60 * 1000;
    return this.saved_games.find((save: SaveGameId) =>
      save.status === 'ready' && save.modified_at <= now && now - save.modified_at < six_hours);
  }

  remove(save: SaveGameId, active_key: string | undefined): boolean {
    if (!can_remove(save, active_key) || !this.saved_games.includes(save))
      return false;

    const removed: boolean = SaveGame.remove_if_unchanged(save);
    this.reload();
    return removed;
  }

  remove_all(active_key: string | undefined): string[] {
    const removed: string[] = [];
    for (const save of this.saved_games) {
      if (can_remove(save, active_key) && SaveGame.remove_if_unchanged(save))
        removed.push(save.key);
    }
    this.reload();
    return removed;
  }

  private static remove_if_unchanged(save: SaveGameId): boolean {
    try {
      // Another build may have updated the save while the list was open.
      const current: SaveResult = SaveGame.read(save.key);
      if (current.status !== save.status)
        return false;
      if (current.status === 'ready') {
        if (current.save.created_at !== save.timestamp || current.save.modified_at !== save.modified_at)
          return false;
      } else if (current.status !== 'corrupt') {
        return false;
      }
      localStorage.removeItem(save.key);
      return true;
    } catch {
      return false;
    }
  }

  private static prune(current: string, limit: GameRetention): void {
    if (limit === 'all')
      return;

    // Reserve one place for the new game even if the clock moved backwards.
    const older: SaveGameId[] = this.list().filter((save: SaveGameId) =>
      save.key !== current && save.status === 'ready');
    for (const save of older.slice(limit - 1).reverse()) {
      const result: SaveResult = this.read(save.key);
      if (result.status === 'ready' && result.save.modified_at === save.modified_at)
        localStorage.removeItem(save.key);
    }
  }

  static save({ created_at, undo_stack, undo_index }: GameHistory, target: SaveTarget): StoredGame | undefined {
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
    const legacy: boolean = 'key' in target && target.key.startsWith(`${this.prefix}save-`);
    let stored: StoredGame;
    try {
      const key: string = 'key' in target && !legacy ? target.key : `${this.prefix}game-${uuid()}`;
      // Recheck changed saves in case another build upgraded the format.
      if ('key' in target && !legacy && localStorage.getItem(key) !== target.json && this.read(key).status !== 'ready')
        return undefined;
      stored = { key, json: JSON.stringify(save) };
      localStorage.setItem(key, stored.json);
    } catch {
      return undefined;
    }

    // Cleanup failure must not lose the new key or duplicate the next autosave.
    try {
      if ('retention' in target)
        this.prune(stored.key, target.retention);
      else if (legacy && localStorage.getItem(target.key) === target.json)
        localStorage.removeItem(target.key);
    } catch {
      // The game was saved, but old saves may remain.
    }
    return stored;
  }

  static load(key: string): LoadedGame | null {
    const result: SaveResult = this.read(key);
    if (result.status !== 'ready')
      return null;

    const { game }: SavedGame = result.save;
    const undo_stack: State[] = game.undo_stack.map((snapshot: SavedState) =>
      State.from_snapshot(game.options, snapshot));
    return { created_at: result.save.created_at, undo_stack, undo_index: game.undo_index, target: { key, json: result.json } };
  }
}
