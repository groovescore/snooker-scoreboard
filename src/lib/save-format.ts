// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import type { GameOptions, SavedState } from './State.ts';

export const schema_version = 1;

// Keep these fields at the top level across all future schemas. Older apps
// must be able to list and protect a save without interpreting its payload.
export type SaveHeader = {
  schema_version: number;
  app_version: string; // identifies the writer, not the format
  created_at: number; // game start, in milliseconds since the Unix epoch
};

// Game options apply to the entire history; application preferences stay outside it.
// The stack starts with the initial state. Entries after undo_index are redo history.
export type SavedGameV1 = {
  options: GameOptions;
  undo_stack: SavedState[];
  undo_index: number;
};

export type SavedGame = SaveHeader & {
  schema_version: typeof schema_version;
  game: SavedGameV1;
};

type LegacyState = SavedState & {
  version: string;
  max_balls: number;
  max_frames: number;
};

function read_game(value: unknown): SavedGameV1 {
  if (typeof value !== 'object' || value === null)
    throw new Error('Invalid game save');

  const data: Partial<SavedGameV1> = value;
  if (!data.options || !Array.isArray(data.undo_stack) || !Number.isInteger(data.undo_index) ||
      data.undo_index < 0 || data.undo_index >= data.undo_stack.length)
    throw new Error('Invalid game save');

  return {
    options: Object.freeze(data.options),
    undo_stack: data.undo_stack,
    undo_index: data.undo_index,
  };
}

export type ParsedSave =
  | { status: 'newer', save: SaveHeader }
  | { status: 'ready', save: SavedGame };

export function read_save(value: unknown): ParsedSave {
  if (typeof value !== 'object' || value === null)
    throw new Error('Invalid save header');

  const data: Partial<SaveHeader> = value;
  if (!Number.isSafeInteger(data.schema_version) || data.schema_version < 1 ||
      typeof data.app_version !== 'string' || !Number.isSafeInteger(data.created_at) || data.created_at < 0)
    throw new Error('Invalid save header');

  const { app_version, created_at }: Partial<SaveHeader> = data;
  if (data.schema_version > schema_version)
    return { status: 'newer', save: { schema_version: data.schema_version, app_version, created_at } };

  if (!('game' in value))
    throw new Error('Missing game payload');
  return { status: 'ready', save: { schema_version, app_version, created_at, game: read_game(value.game) } };
}

// Legacy saves are bare snapshot arrays. They always resumed at the end.
export function read_legacy_game(snapshots: unknown): SavedGame {
  if (!Array.isArray(snapshots) || !snapshots.length)
    throw new Error('Invalid legacy game save');

  const first: Partial<LegacyState> = snapshots[0];
  if (!first || !Number.isInteger(first.max_balls) || !Number.isInteger(first.max_frames) ||
      !Number.isSafeInteger(first.timestamp))
    throw new Error('Invalid legacy game save');

  return {
    schema_version,
    app_version: first.version ?? '',
    created_at: first.timestamp,
    game: read_game({
      options: { num_reds: first.max_balls - 6, num_frames: first.max_frames },
      undo_stack: snapshots,
      undo_index: snapshots.length - 1,
    }),
  };
}
