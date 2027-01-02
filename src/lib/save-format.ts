// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

import type { SavedPlayer } from './Player.ts';
import type { GameOptions, SavedState } from './State.ts';

export const schema_version = 1;

// Keep these fields at the top level across all future schemas. Older apps
// must be able to list and protect a save without interpreting its payload.
export type SaveHeader = {
  schema_version: number;
  app_version: string; // identifies the writer, not the format
  created_at: number; // game start, in milliseconds since the Unix epoch
  modified_at: number; // last save, independent of the selected snapshot
};

// Game options apply to the entire history; application preferences stay outside it.
// Entries after undo_index are redo history. Recovery may trim either end.
export type SavedGameV1 = {
  options: GameOptions;
  undo_stack: SavedState[];
  undo_index: number;
};

export type SavedGame = SaveHeader & {
  schema_version: typeof schema_version;
  game: SavedGameV1;
};

class InvalidSave extends Error {}

function check(valid: boolean): asserts valid {
  if (!valid)
    throw new InvalidSave('Invalid game save');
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

type SaveFormat = 'legacy' | 'v1';

// Only pass known fields to the class constructors, including for legacy saves.
function read_player(value: unknown, pid: number, format: SaveFormat): SavedPlayer {
  const p: Record<string, unknown> = record(value);
  check(p.pid === pid && typeof p.name === 'string');
  // Legacy writers counted negative shot durations when the clock moved back.
  const time: unknown = p._frame_time;
  const frame_time: number = format === 'legacy' && typeof time === 'number' &&
    Number.isSafeInteger(time) && time < 0 ? 0 : integer(time);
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
    _frame_time: frame_time,
    _frame_shots: integer(p._frame_shots),
    _cur_break: balls(p._cur_break),
    _last_break: balls(p._last_break),
  };
}

function read_state(value: unknown, options: GameOptions, format: SaveFormat): SavedState {
  const s: Record<string, unknown> = record(value);
  check(Array.isArray(s.players) && s.players.length === 2);
  const frame_over: boolean = flag(s._frame_over);
  const respot_black: boolean = flag(s.respot_black) && !frame_over;
  // Older saves switched players automatically when the black was respotted.
  const awaiting_player_selection: boolean = s.awaiting_player_selection === undefined
    ? respot_black : flag(s.awaiting_player_selection);
  check(!awaiting_player_selection || respot_black);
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
    respot_black,
    awaiting_player_selection,
    _frame_over: frame_over,
    players: s.players.map((player: unknown, pid: number) => read_player(player, pid, format)),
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

type ReadySave = { status: 'ready', save: SavedGame, incomplete: boolean };
export type ParsedSave = ReadySave | { status: 'newer', save: SaveHeader };

function read_game(value: unknown, format: SaveFormat, app_version: string,
                   created_at?: number, modified_at?: number): ReadySave {
  const data: Record<string, unknown> = record(value);
  const options: GameOptions = read_options(data.options);
  check(Array.isArray(data.undo_stack) && data.undo_stack.length > 0);
  const snapshots: unknown[] = data.undo_stack;
  const current: number = integer(data.undo_index, snapshots.length - 1);

  // Never substitute another score for the selected snapshot. In either
  // direction, stop at the first gap so undo and redo cannot skip actions.
  const undo_stack: SavedState[] = [read_state(snapshots[current], options, format)];
  function extend(step: -1 | 1): void {
    for (let i: number = current + step; i >= 0 && i < snapshots.length; i += step) {
      try {
        undo_stack.push(read_state(snapshots[i], options, format));
      } catch (error) {
        if (error instanceof InvalidSave)
          break;
        throw error;
      }
    }
  }

  extend(-1);
  undo_stack.reverse();
  const undo_index: number = undo_stack.length - 1;
  extend(1);

  const start: number = created_at ?? undo_stack[0].timestamp;
  const save: SavedGame = {
    schema_version,
    app_version,
    created_at: start,
    modified_at: modified_at ?? start,
    game: { options, undo_stack, undo_index },
  };
  return { status: 'ready', save, incomplete: undo_stack.length !== snapshots.length };
}

export function read_save(value: unknown): ParsedSave {
  if (typeof value !== 'object' || value === null)
    throw new Error('Invalid save header');

  const data: Partial<SaveHeader> = value;
  if (!Number.isSafeInteger(data.schema_version) || data.schema_version < 1 ||
      typeof data.app_version !== 'string' || !Number.isSafeInteger(data.created_at) || data.created_at < 0)
    throw new Error('Invalid save header');

  const { app_version, created_at }: Partial<SaveHeader> = data;
  // Missing or damaged recency metadata must not make a newer save replaceable.
  const modified_at: number = Number.isSafeInteger(data.modified_at) && data.modified_at >= 0
    ? data.modified_at : created_at;
  if (data.schema_version > schema_version)
    return { status: 'newer', save: { schema_version: data.schema_version, app_version, created_at, modified_at } };

  if (!('game' in value))
    throw new Error('Missing game payload');
  return read_game(value.game, 'v1', app_version, created_at, modified_at);
}

// Legacy saves are bare snapshot arrays. They always resumed at the end.
export function read_legacy_game(value: unknown): ReadySave {
  check(Array.isArray(value) && value.length > 0);
  // The selected snapshot also contains the options if the first one is damaged.
  const last: Record<string, unknown> = record(value[value.length - 1]);
  const timestamp: unknown = value[0]?.timestamp;
  const created_at: number | undefined = typeof timestamp === 'number' &&
    Number.isSafeInteger(timestamp) && timestamp >= 0 ? timestamp : undefined;
  return read_game({
    options: { num_reds: integer(last.max_balls) - 6, num_frames: last.max_frames },
    undo_stack: value,
    undo_index: value.length - 1,
  }, 'legacy', typeof last.version === 'string' ? last.version : '', created_at);
}
