// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2022 Jani Nikula <jani@nikula.org>

import * as timeutil from './time-util.ts';

export type SavedPlayer = {
  pid: number;
  name: string;
  frame_wins: number;
  game_high_break: number;
  game_balls: number;
  _game_pot_timestamp: number;
  points: number;
  frame_high_break: number;
  frame_balls: number;
  _frame_time: number;
  _frame_shots: number;
  _cur_break: number[];
  _last_break: number[];
};

export class Player {
  // game
  readonly pid: number;
  readonly name: string;
  frame_wins: number = 0;

  game_high_break: number = 0;
  game_balls: number = 0;
  private _game_pot_timestamp: number = 0;

  // frame
  points: number = 0;
  frame_high_break: number = 0;
  frame_balls: number = 0;
  private _frame_time: number = 0;
  private _frame_shots: number = 0;

  // turn
  _cur_break: number[] = [];
  _last_break: number[] = [];

  constructor(pid: number, name: string) {
    this.pid = pid;
    this.name = name;
  }

  static from_snapshot(source: SavedPlayer): Player {
    const player: Player = new Player(source.pid, source.name);
    player.frame_wins = source.frame_wins;
    player.game_high_break = source.game_high_break;
    player.game_balls = source.game_balls;
    player._game_pot_timestamp = source._game_pot_timestamp;
    player.points = source.points;
    player.frame_high_break = source.frame_high_break;
    player.frame_balls = source.frame_balls;
    player._frame_time = source._frame_time;
    player._frame_shots = source._frame_shots;
    player._cur_break = [...source._cur_break];
    player._last_break = [...source._last_break];
    return player;
  }

  toJSON(): SavedPlayer {
    return this.snapshot();
  }

  snapshot(): SavedPlayer {
    return {
      pid: this.pid,
      name: this.name,
      frame_wins: this.frame_wins,
      game_high_break: this.game_high_break,
      game_balls: this.game_balls,
      _game_pot_timestamp: this._game_pot_timestamp,
      points: this.points,
      frame_high_break: this.frame_high_break,
      frame_balls: this.frame_balls,
      _frame_time: this._frame_time,
      _frame_shots: this._frame_shots,
      _cur_break: [...this._cur_break],
      _last_break: [...this._last_break],
    };
  }

  pot_points(points: number): void {
    this._game_pot_timestamp = Date.now()

    this.points += points;
    this._cur_break.push(points);

    const cur_break: number = this._cur_break.reduce((a, b) => a + b);

    // game stats
    this.game_balls++;
    this.game_high_break = Math.max(this.game_high_break, cur_break);

    // frame stats
    this.frame_balls++;
    this.frame_high_break = Math.max(this.frame_high_break, cur_break);
  }

  log_foul(points: number): void {
    this._cur_break.push(-points);
  }

  private _break_size(b: number[]): number {
    b = b.filter((v) => v > 0);

    if (b.length === 0)
      return 0;

    return b.reduce((a, b) => a + b);
  }

  get cur_break(): number {
    return this._break_size(this._cur_break);
  }

  get last_break(): number {
    return this._break_size(this._last_break);
  }

  end_turn(): void {
    this._last_break = [...this._cur_break];
    this._cur_break = [];
  }

  get frame_shots(): number {
    return this._frame_shots;
  }

  get frame_shot_time(): string {
    if (this._frame_shots == 0)
      return '';

    return timeutil.format_ms(this._frame_time / this._frame_shots);
  }

  time_since_last_pot_ms(now: number): number | undefined {
    return this._game_pot_timestamp === 0 ? undefined : now - this._game_pot_timestamp;
  }

  get time_since_last_pot(): string {
    const elapsed: number | undefined = this.time_since_last_pot_ms(Date.now());
    return elapsed === undefined ? '' : timeutil.format_ms(elapsed);
  }

  log_shot(duration: number, _value: number): void {
    this._frame_time += duration;
    this._frame_shots++;
  }

  new_frame(): void {
    this.points = 0;

    this._last_break = [];
    this._cur_break = [];
    this.frame_high_break = 0;
    this.frame_balls = 0;
    this._frame_time = 0;
    this._frame_shots = 0;
  }

  compare_frames(other: Player): number {
    return this.frame_wins - other.frame_wins;
  }
  compare_points(other: Player): number {
    return this.points - other.points;
  }
};
