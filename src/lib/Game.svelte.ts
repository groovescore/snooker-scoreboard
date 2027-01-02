// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

import { Options } from './Options.svelte.ts';
import { SaveGame, type LoadedGame, type SaveTarget } from './SaveGame.svelte.ts';
import type { GameRetention } from './Settings.ts';
import { State } from './State.ts';
import type { Referee } from './Referee.ts';

export class Game {
  private undo_stack: State[] = $state([]);
  private undo_index: number = $state(-1);
  private save_target: SaveTarget = $state.raw();
  private created_at: number;
  save_failed: boolean = $state(false);

  constructor(private readonly referee?: Referee) {
  }

  save(): void {
    const saved: SaveTarget | undefined = SaveGame.save({
      created_at: this.created_at,
      undo_stack: this.undo_stack,
      undo_index: this.undo_index,
    }, this.save_target);
    this.save_failed = saved === undefined;
    if (saved)
      this.save_target = saved;
  }

  load(key: string): boolean {
    const saved: LoadedGame | null = SaveGame.load(key);
    if (!saved)
      return false;

    this.referee?.flush();
    this.created_at = saved.created_at;
    this.undo_stack = saved.undo_stack;
    this.undo_index = saved.undo_index;

    this.save_target = saved.target;
    this.save_failed = false;
    return true;
  }

  // A finished match is still active: the operator can undo its last shot.
  get active(): boolean {
    return this.undo_stack.length > 0;
  }

  get active_key(): string | undefined {
    return this.active && 'key' in this.save_target ? this.save_target.key : undefined;
  }

  get state(): State {
    return this.undo_stack[this.undo_index];
  }

  match_time_ms(now: number): number {
    return now - this.created_at;
  }

  get can_undo(): boolean {
    return this.undo_index > 0;
  }

  undo(): void {
    console.assert(this.can_undo);

    this.referee?.flush();
    this.undo_index--;
    this.save();
  }

  get can_redo(): boolean {
    return this.undo_index + 1 < this.undo_stack.length;
  }

  redo(): void {
    console.assert(this.can_redo);

    this.referee?.flush();
    this.undo_index++;
    this.save();
  }

  private _push(): void {
    let state: State = this.state.deepcopy();

    this.undo_stack.splice(++this.undo_index, this.undo_stack.length, state);
  }

  select_player(pid: number): void {
    if (!this.state.can_select_player(pid))
      return;

    this._push();
    this.state.select_player(pid);
    this.save();
  }

  pot_ball(value: number): void {
    if (!this.state.can_pot_ball(value))
      return;

    this._push();
    this.state.pot_ball(value);
    this.save();
    this.referee?.pot(this.state, value);
  }

  pot_free_ball(): void {
    if (!this.state.can_pot_free_ball())
      return;

    const value: number = this.state.free_ball_value();
    this._push();
    this.state.pot_free_ball();
    this.save();
    this.referee?.pot(this.state, value);
  }

  plus_balls(): void {
    this._push();
    this.state.plus_balls();
    this.save();
  }

  minus_balls(): void {
    this._push();
    this.state.minus_balls();
    this.save();
  }

  commit_foul(value: number): void {
    if (!this.state.can_commit_foul(value))
      return;

    this._push();
    this.state.commit_foul(value);
    this.save();
    this.referee?.turn_end(this.state, value);
  }

  end_turn(): void {
    if (!this.state.can_end_turn())
      return;

    this._push();
    this.state.end_turn();
    this.save();
    this.referee?.turn_end(this.state);
  }

  end_frame(): void {
    this._push();
    this.state.end_frame();
    this.save();
    this.referee?.concede(this.state);
  }

  edit_points(pid: number, amount: number): void {
    this._push();
    this.state.player_edit_points(pid, amount);
    this.save();
  }

  new_frame(): void {
    this._push();
    this.state.new_frame();
    this.save();
    this.referee?.frame_start(this.state);
  }

  new_game(options: Options, retention: GameRetention): void {
    this.undo_stack = [new State(options)];
    this.undo_index = 0;
    this.created_at = this.state.timestamp;
    this.save_target = { retention };
    this.save();
    this.referee?.flush();
    this.referee?.frame_start(this.state);
  }
};
