// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2024 Jani Nikula <jani@nikula.org>

import { PlayerNames, type PlayerHistory } from './PlayerNames.ts';
import type { Settings } from './Settings.ts';

export type SavedName = {
  id: number;
  name: string;
};

// How many red balls to start with? Only three options, not arbitrary.
const modes: number[] = [6, 10, 15];

export class Options {
  names: SavedName[] = $state([]);
  remembered_names: string[] = $state([]);
  private readonly player_names: PlayerNames;
  private _num_players: number;
  private readonly settings: Settings;

  readonly red_counts: readonly number[] = modes;
  mode: number = $state(modes.length - 1);

  num_reds: number = $derived(modes[this.mode]);
  num_frames: number = $state(-1);

  readonly RANDOM_FIRST_TO_BREAK: number;
  first_to_break: number = $state(0);

  constructor(saveprefix: string, num_players: number, settings: Settings) {
    this.settings = settings;
    this.player_names = new PlayerNames(saveprefix, num_players);
    this._num_players = num_players;

    if (num_players == 2)
      this.RANDOM_FIRST_TO_BREAK = num_players; // 0, 1, or random
    else
      this.RANDOM_FIRST_TO_BREAK = 1; // current or random order
    this.first_to_break = this.RANDOM_FIRST_TO_BREAK;

    this.reload();
  }

  reload(): void {
    const history: PlayerHistory | undefined = this.settings.remember_names ? this.player_names.load() : undefined;
    this.remembered_names = history?.players ?? [];
    this.names = Array.from({ length: this._num_players }, (_, id: number) => ({
      id, name: history?.recent[id] ?? `Player ${id + 1}`,
    }));
  }

  save(): void {
    if (this.settings.remember_names)
      this.player_names.remember(this.names.map((player: SavedName) => player.name));
  }

  forget_name(name: string): boolean {
    if (!this.player_names.forget(name))
      return false;

    const key: string = name.toUpperCase();
    this.remembered_names = this.remembered_names.filter((player: string) => player.toUpperCase() !== key);
    for (const player of this.names) {
      if (player.name.toUpperCase() === key)
        player.name = `Player ${player.id + 1}`;
    }
    return true;
  }

  forget_all_names(): boolean {
    if (!this.player_names.forget_all())
      return false;

    this.reload();
    return true;
  }

  get randomize(): boolean {
    return this.first_to_break == this.RANDOM_FIRST_TO_BREAK;
  }

  valid_name(sn: SavedName): boolean {
    const key: string = sn.name.trim().toUpperCase();
    if (!key)
      return false;

    const dupes: SavedName[] = this.names.filter((player: SavedName) => player.name.trim().toUpperCase() === key);

    return dupes.length === 1;
  }

  private _all_valid(): boolean {
    return this.names.filter((x) => !this.valid_name(x)).length === 0;
  }

  can_new_game(): boolean {
    return this._all_valid();
  }
}
