// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

import type { Player } from './Player.ts';
import type { State } from './State.ts';
import { speak } from './Speech.ts';

type Call = { text: string; ready: number; red: boolean };
const delay_ms: number = 1500;

export class Referee {
  private pending: Call[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;
  private playing: boolean = false;

  constructor(private voice: string, private readonly play: typeof speak = speak) {
  }

  get busy(): boolean {
    return this.playing || this.pending.length > 0;
  }

  set_voice(id: string): void {
    this.flush();
    this.voice = id;
  }

  // Never cancel speech already in progress, even on undo.
  flush(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.pending = [];
  }

  private enqueue(text: string, red: boolean = false): void {
    if (!this.voice)
      return;

    // Consecutive reds belong to one shot. Restart its undo window.
    if (red && this.pending[this.pending.length - 1]?.red) {
      this.pending.pop();
      if (!this.pending.length)
        this.flush();
    }
    this.pending.push({ text, red, ready: performance.now() + delay_ms });
    this.schedule();
  }

  private schedule(): void {
    if (this.playing || this.timer !== undefined || !this.pending.length)
      return;

    const wait: number = this.pending[0].ready - performance.now();
    this.timer = setTimeout(() => {
      this.timer = undefined;
      const call: Call = this.pending.shift();
      this.playing = true;
      this.play(this.voice, call.text, () => {
        this.playing = false;
        this.schedule();
      });
    }, Math.max(0, Math.ceil(wait)));
  }

  frame_start(state: State): void {
    this.enqueue(`Frame ${state.num_frames + 1}. ${state.current_player().name} to break.`);
  }

  pot(state: State, value: number): void {
    // Potting the last black has already ended the scoring player's turn.
    const total: number = state.current_player().cur_break;
    if (total)
      this.enqueue(`${total}.`, value === 1);
    else
      this.turn_end(state);
  }

  turn_end(state: State, penalty?: number): void {
    const player: Player = state.other_player();
    const total: string = player.last_break ? `${player.name}, ${player.last_break}.` : '';
    if (penalty !== undefined) {
      const award: string = `${state.current_player().name}, ${penalty}.`;
      this.enqueue(total ? `Foul. ${total} ${award}` : `Foul. ${award}`);
    } else if (total) {
      this.enqueue(total);
    }
    this.announce_winners(state);
  }

  concede(state: State): void {
    this.enqueue('Frame conceded.');
    this.announce_winners(state);
  }

  private announce_winners(state: State): void {
    for (const player of state.get_players()) {
      if (state.is_game_winner(player.pid))
        this.enqueue(`Frame, and match, to ${player.name}.`);
      else if (state.is_frame_winner(player.pid))
        this.enqueue(`Frame to ${player.name}.`);
    }
  }
}
