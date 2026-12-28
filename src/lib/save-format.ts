// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import type { SavedPlayer } from './Player.ts';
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

function check(valid: boolean): asserts valid {
  if (!valid)
    throw new Error('Invalid game save');
}

function record(value: unknown): Record<string, unknown> {
  check(typeof value === 'object' && value !== null && !Array.isArray(value));
  return value as Record<string, unknown>;
}

function integer(value: unknown, max: number = Number.MAX_SAFE_INTEGER): number {
  check(typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max);
  return value;
}

function flag(value: unknown): boolean {
  check(typeof value === 'boolean');
  return value;
}

function balls(value: unknown): number[] {
  check(Array.isArray(value) && value.every((n: unknown) =>
    typeof n === 'number' && Number.isInteger(n) &&
    ((n >= 1 && n <= 7) || (n >= -7 && n <= -4))));
  return value;
}

// Only pass known fields to the class constructors, including for legacy saves.
function read_player(value: unknown, pid: number): SavedPlayer {
  const p: Record<string, unknown> = record(value);
  check(p.pid === pid && typeof p.name === 'string');
  return {
    pid,
    name: p.name,
    frame_wins: integer(p.frame_wins),
    game_high_break: integer(p.game_high_break),
    game_balls: integer(p.game_balls),
    _game_pot_timestamp: integer(p._game_pot_timestamp),
    points: integer(p.points),
    frame_high_break: integer(p.frame_high_break),
    frame_balls: integer(p.frame_balls),
    _frame_time: integer(p._frame_time),
    _frame_shots: integer(p._frame_shots),
    _cur_break: balls(p._cur_break),
    _last_break: balls(p._last_break),
  };
}

function read_state(value: unknown, options: GameOptions): SavedState {
  const s: Record<string, unknown> = record(value);
  check(Array.isArray(s.players) && s.players.length === 2);
  return {
    break_off_pid: integer(s.break_off_pid, 1),
    num_frames: integer(s.num_frames),
    _game_over: flag(s._game_over),
    timestamp: integer(s.timestamp),
    _start_timestamp: integer(s._start_timestamp),
    _end_timestamp: integer(s._end_timestamp),
    _shot_timestamp: integer(s._shot_timestamp),
    _num_balls: integer(s._num_balls, options.num_reds + 6),
    cur_pid: integer(s.cur_pid, 1),
    red: flag(s.red),
    foul: flag(s.foul),
    respot_black: flag(s.respot_black),
    _frame_over: flag(s._frame_over),
    players: s.players.map(read_player),
  };
}

function read_options(value: unknown): GameOptions {
  const o: Record<string, unknown> = record(value);
  const num_reds: number = integer(o.num_reds);
  const num_frames: number = integer(o.num_frames, 35);
  check([6, 10, 15].includes(num_reds));
  check(num_frames === 0 || num_frames % 2 === 1);
  return Object.freeze({ num_reds, num_frames });
}

function read_game(value: unknown): SavedGameV1 {
  const data: Record<string, unknown> = record(value);
  const options: GameOptions = read_options(data.options);
  check(Array.isArray(data.undo_stack) && data.undo_stack.length > 0);
  return {
    options,
    undo_stack: data.undo_stack.map((s: unknown) => read_state(s, options)),
    undo_index: integer(data.undo_index, data.undo_stack.length - 1),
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
export function read_legacy_game(value: unknown): SavedGame {
  check(Array.isArray(value) && value.length > 0);
  const first: Record<string, unknown> = record(value[0]);
  return {
    schema_version,
    app_version: typeof first.version === 'string' ? first.version : '',
    created_at: integer(first.timestamp),
    game: read_game({
      options: { num_reds: integer(first.max_balls) - 6, num_frames: first.max_frames },
      undo_stack: value,
      undo_index: value.length - 1,
    }),
  };
}
