// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2022 Jani Nikula <jani@nikula.org>

import * as timeutil from './time-util.ts';
import type { Options } from './Options.svelte.ts';
import { Player, type SavedPlayer } from './Player.ts';

export type GameOptions = Readonly<{
  num_reds: number;
  num_frames: number; // zero for continuous play
}>;

export type SavedState = {
  break_off_pid: number;
  num_frames: number;
  _game_over: boolean;
  timestamp: number;
  _start_timestamp: number;
  _end_timestamp: number;
  _shot_timestamp: number;
  _num_balls: number;
  cur_pid: number;
  red: boolean;
  foul: boolean;
  respot_black: boolean;
  awaiting_player_selection: boolean;
  _frame_over: boolean;
  players: SavedPlayer[];
};

export class State {
  // game
  readonly options: GameOptions;
  private break_off_pid: number = 0;
  num_frames: number = 0;
  private _game_over: boolean = false;

  get max_frames(): number {
    return this.options.num_frames;
  }

  private get max_balls(): number {
    return this.options.num_reds + 6;
  }

  // frame
  timestamp: number;
  private _start_timestamp: number = 0;
  private _end_timestamp: number = 0;
  private _shot_timestamp: number = 0;
  private _num_balls: number;

  private cur_pid: number = 0;
  private red: boolean = false;
  foul: boolean = false;
  respot_black: boolean = false;
  awaiting_player_selection: boolean = false;
  private _frame_over: boolean = false;

  private players: Player[] = [];

  constructor(setup: Options | { options: GameOptions, snapshot: SavedState }) {
    if ('snapshot' in setup) {
      this.options = setup.options;
      const source: SavedState = setup.snapshot;
      this.break_off_pid = source.break_off_pid;
      this.num_frames = source.num_frames;
      this._game_over = source._game_over;
      this.timestamp = source.timestamp;
      this._start_timestamp = source._start_timestamp;
      this._end_timestamp = source._end_timestamp;
      this._shot_timestamp = source._shot_timestamp;
      this._num_balls = source._num_balls;
      this.cur_pid = source.cur_pid;
      this.red = source.red;
      this.foul = source.foul;
      this.respot_black = source.respot_black;
      this.awaiting_player_selection = source.awaiting_player_selection;
      this._frame_over = source._frame_over;
      this.players = source.players.map(Player.from_snapshot);
    } else {
      this.options = Object.freeze({
        num_frames: Math.max(0, setup.num_frames),
        num_reds: setup.num_reds,
      });
      this._num_balls = this.max_balls;

      if (setup.randomize)
	this.break_off_pid = Math.random() < 0.5 ? 0 : 1;
      else
	this.break_off_pid = setup.first_to_break;

      this.cur_pid = this.break_off_pid;

      for (let pid of [0,1]) {
	let p: Player = new Player(pid, setup.names[pid].name);

	this.players.push(p)
      }

      // frame
      this.timestamp = Date.now()
    }
  }

  static from_snapshot(options: GameOptions, snapshot: SavedState): State {
    return new State({ options, snapshot });
  }

  toJSON(): SavedState {
    return this.snapshot();
  }

  snapshot(): SavedState {
    return {
      break_off_pid: this.break_off_pid,
      num_frames: this.num_frames,
      _game_over: this._game_over,
      timestamp: this.timestamp,
      _start_timestamp: this._start_timestamp,
      _end_timestamp: this._end_timestamp,
      _shot_timestamp: this._shot_timestamp,
      _num_balls: this._num_balls,
      cur_pid: this.cur_pid,
      red: this.red,
      foul: this.foul,
      respot_black: this.respot_black,
      awaiting_player_selection: this.awaiting_player_selection,
      _frame_over: this._frame_over,
      players: this.players.map((player: Player) => player.snapshot()),
    };
  }

  deepcopy(): State {
    return State.from_snapshot(this.options, this.snapshot());
  }

  private _get_player_by_pid(pid: number, other: boolean = false): Player {
    for (let p of this.players) {
      // FIXME: simplify
      if (other) {
	if (p.pid != pid)
	  return p;
      } else {
	if (p.pid == pid)
	  return p;
      }
    }

    console.assert(false, 'player by pid ' + pid + ' not found');

    return null;
  }

  private _other_player_pid(): number {
    return (this.cur_pid + 1) % 2;
  }

  current_player(): Player {
    return this._get_player_by_pid(this.cur_pid);
  }

  other_player(): Player {
    return this._get_player_by_pid(this.cur_pid, true);
  }

  // All the statuses
  num_reds(): number {
    if (this._num_balls > 6)
      return this._num_balls - 6;
    else
      return 0
  }

  num_colors(): number {
    if (this._num_balls > 6)
      return 6;
    else
      return this._num_balls;
  }

  num_balls(value: number): number {
    if (value === 0)
      return this._num_balls;
    else if (value === 1)
      return this.num_reds();
    else if (this.num_colors() - (7 - value + 1) >= 0)
      return 1;
    else
      return 0;
  }

  num_points(): number {
    if (this.num_colors() === 0)
      return 0;

    const reds_and_blacks: number = this.num_reds() * (1 + 7);
    const colors: number = [2, 3, 4, 5, 6, 7].slice(-this.num_colors()).reduce((a, b) => a + b);

    const color_after_red = this.red ? 7 : 0;

    return reds_and_blacks + color_after_red + colors;
  }

  get_players(): Player[] {
    return [...this.players];
  }

  // All the actions

  can_end_frame(): boolean {
    if (this._is_frame_over())
      return false;

    let player: Player = this.current_player();
    let other: Player = this.other_player();

    // can end frame if there's a point difference
    return player.points != other.points;
  }

  end_frame(): void {
    console.assert(this.can_end_frame());

    const player: Player = this.current_player();
    if (player.cur_break > 0)
      player.end_turn();

    this._end_frame();
  }

  can_select_player(pid: number): boolean {
    return this.awaiting_player_selection && (pid === 0 || pid === 1);
  }

  select_player(pid: number): void {
    if (!this.can_select_player(pid))
      return;

    this.cur_pid = pid;
    this.awaiting_player_selection = false;
  }

  is_current_player(pid: number): boolean {
    return this.can_end_turn() && pid === this.cur_pid;
  }

  is_game_winner(pid: number): boolean {
    if (!this._game_over)
      return false;

    const players: Player[] = [...this.players].sort((p1, p2) => p1.compare_frames(p2));
    return pid === players[1].pid;
  }

  is_frame_winner(pid: number): boolean {
    if (!this._is_frame_over())
      return false;

    const players: Player[] = [...this.players].sort((p1, p2) => p1.compare_points(p2));
    return pid === players[1].pid;
  }

  private _has_frame_started(): boolean {
    return this._start_timestamp != 0;
  }

  private _detect_frame_over(): boolean {
    // snookers possible!
    if (this.num_colors() > 1)
      return false;

    const players: Player[] = [...this.players].sort((p1, p2) => p1.compare_points(p2));

    return players[0].points + this.num_points() < players[1].points;
  }

  private _is_frame_over(): boolean {
    return this._frame_over;
  }

  get_frame_time(): string {
    let frame_time: number;

    if (!this._has_frame_started())
      frame_time = 0;
    else if (this._is_frame_over())
      frame_time = this._end_timestamp - this._start_timestamp;
    else
      frame_time = Date.now() - this._start_timestamp;

    return timeutil.format_ms(frame_time);
  }

  private _log_shot(value: number): void {
    const now = Date.now();
    let shot_duration: number;

    if (this._has_frame_started()) {
      shot_duration = Math.max(0, now - this._shot_timestamp);
    } else {
      // First shot, start the frame timer, use zero shot duration
      this._start_timestamp = now
      shot_duration = 0;
    }

    this._shot_timestamp = now;

    let p = this.current_player();
    p.log_shot(shot_duration, value);
  }

  private _end_turn(): void {
    let p: Player = this.current_player();
    p.end_turn();

    this.red = false;
    this.foul = false;

    this.cur_pid = this._other_player_pid();

    // end frame or respot black?
    if (this._detect_frame_over()) {
      this._end_frame();
    } else if (this.num_colors() === 0) {
      this._num_balls++;
      this.respot_black = true;
      this.awaiting_player_selection = true;
    }
  }

  private _pot_points(points: number): void {
    this.foul = false;

    let p: Player = this.current_player();
    p.pot_points(points);

    if (this.num_points() === 0)
      this._end_turn();
  }

  private _can_pot_red(): boolean {
    // Note: Can pot two reds at a time!
    return this.num_reds() > 0;
  }

  private _pot_red(free_ball: boolean = false): void {
    console.assert(this._can_pot_red());

    if (!free_ball)
      this._num_balls--;

    this.red = true;

    this._pot_points(1);
  }

  private _ball_on_value(): number {
    // This function doesn't make sense for color after a red
    if (this.red)
      return 0;

    if (this.num_reds() > 0)
      return 1;

    return 7 + 1 - this.num_colors();
  }

  private _can_pot_color(value: number): boolean {
    if (this.red)
      return true;

    if (this.num_reds() > 0)
      return false;

    return value === this._ball_on_value();
  }

  private _pot_color(value: number, free_ball: boolean = false): void {
    console.assert(this._can_pot_color(value));

    if (this.num_reds() === 0 && !this.red && !free_ball)
      this._num_balls--;

    this.red = false;

    this._pot_points(value);
  }

  can_pot_ball(value: number): boolean {
    if (!this.can_end_turn() || this._num_balls === 0)
      return false;

    if (value === 1)
      return this._can_pot_red();
    else
      return this._can_pot_color(value);
  }

  pot_ball(value: number): void {
    if (import.meta.env.DEV)
      console.log('pot ball: ' + value);

    this._log_shot(value);

    if (value === 1)
      this._pot_red();
    else
      this._pot_color(value);
  }

  free_ball_value(): number {
    if (!this.can_pot_free_ball())
      return 0;

    return this._ball_on_value();
  }

  can_pot_free_ball(): boolean {
    if (!this.can_end_turn() || this.respot_black || this._num_balls === 0)
      return false;

    return this.foul;
  }

  pot_free_ball(): void {
    let value: number = this.free_ball_value();

    if (import.meta.env.DEV)
      console.log('pot free ball: ' + value);

    this._log_shot(value);

    if (value === 1)
      this._pot_red(true);
    else
      this._pot_color(value, true);
  }

  can_commit_foul(value: number): boolean {
    if (!this.can_end_turn())
      return false;

    return this.num_colors() - (7 - value + 1) >= 0;
  }

  commit_foul(value: number): void {
    console.assert(this.can_commit_foul(value));

    this._log_shot(-value);

    let player: Player = this.current_player();
    let other: Player = this.other_player();

    player.log_foul(value);
    other.points += value;

    // foul on last black, drop ball count to zero to cause end frame
    if (this.num_colors() === 1)
      this._num_balls--;

    this._end_turn();

    this.foul = true;
  }

  can_end_turn(): boolean {
    return !this._is_frame_over() && !this.awaiting_player_selection;
  }

  end_turn(): void {
    this._log_shot(0);
    this._end_turn();
  }

  private _end_frame(): void {
    this._end_timestamp = Date.now();

    this.respot_black = false;
    this.awaiting_player_selection = false;
    this._frame_over = true;
    this.num_frames++;

    const players: Player[] = [...this.players].sort((p1, p2) => p1.compare_points(p2));
    players[1].frame_wins++;
    if (this.max_frames && players[1].frame_wins >= (this.max_frames + 1) / 2)
      this._game_over = true;
  }

  can_new_frame(): boolean {
    return this._is_frame_over() && !this._game_over;
  }

  new_frame(): void {
    // frame
    this.timestamp = Date.now();
    this._start_timestamp = 0;
    this._end_timestamp = 0;
    this._shot_timestamp = 0;
    this._num_balls = this.max_balls;

    this.red = false;
    this.foul = false;
    this.respot_black = false;
    this.awaiting_player_selection = false;
    this._frame_over = false;

    for (let p of this.players) {
      p.new_frame();
    }

    this.break_off_pid = (this.break_off_pid + 1) % 2;
    this.cur_pid = this.break_off_pid;
  }

  can_plus_balls(): boolean {
    return !this._is_frame_over() && this._num_balls < this.max_balls;
  }

  plus_balls(): void {
    if (import.meta.env.DEV)
      console.log('plus balls');
    console.assert(this.can_plus_balls());

    this._num_balls++;
  }

  can_minus_balls(): boolean {
    return !this._is_frame_over() && this._num_balls > 0;
  }

  minus_balls(): void {
    if (import.meta.env.DEV)
      console.log('minus balls');
    console.assert(this.can_minus_balls());

    this._num_balls--;
  }

  can_player_edit_points(pid: number, amount: number): boolean {
    if (this._is_frame_over())
      return false;

    let p: Player = this._get_player_by_pid(pid);

    return p.points + amount >= 0;
  }

  player_edit_points(pid: number, amount: number): void {
    console.assert(this.can_player_edit_points(pid, amount));

    let p: Player = this._get_player_by_pid(pid);

    // FIXME: maybe don't adjust player points here directly
    p.points = p.points + amount;
  }
}
