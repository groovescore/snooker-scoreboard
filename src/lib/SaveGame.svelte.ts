// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2024 Jani Nikula <jani@nikula.org>

import { State, type GameOptions, type SavedState } from './State.ts';

export type SaveGameId = {
  slot: number;
  timestamp: number;
  version: string;
};

export class SaveGame {
  saved_games: SaveGameId[] = $state();
  private static _savename: string;

  // Note: saveprefix is stored in a static class variable!
  constructor(saveprefix: string) {
    SaveGame._savename = `${saveprefix}-save`;
    this.reload();
  }

  private _read_saved_games(): SaveGameId[] {
    let saved: SaveGameId[] = [];

    for (let slot of [0,1,2]) {
      let timestamp: number = 0;
      let version: string = "";
      let json: string = localStorage.getItem(SaveGame.save_game_name(slot));

      if (json) {
	let source = JSON.parse(json);
	timestamp = source[0].timestamp; // first frame start time
	version = source[0].version;
      }

      saved.push({ slot: slot, timestamp: timestamp, version: version });
    }

    // newest to oldest, with unused (timestamp 0) being oldest
    saved.sort((s1: SaveGameId, s2: SaveGameId) => s2.timestamp - s1.timestamp);

    return saved;
  }

  reload(): void {
    this.saved_games = this._read_saved_games();
  }

  new_game_slot(): number {
    // save new game in the oldest slot
    return this.saved_games[this.saved_games.length - 1].slot;
  }

  private static save_game_name(slot: number): string {
    return `${SaveGame._savename}-${slot}`;
  }

  static save(undo_stack: State[], slot: number): void {
    localStorage.setItem(this.save_game_name(slot), JSON.stringify(undo_stack));
  }

  static load(slot: number): State[] {
    const json: string | null = localStorage.getItem(this.save_game_name(slot));
    if (!json)
      return null;

    const snapshots: unknown = JSON.parse(json);
    if (!Array.isArray(snapshots) || !snapshots.length)
      return null;

    // The save repeats the same game configuration in every snapshot.
    const options: GameOptions = Object.freeze({
      num_reds: snapshots[0].max_balls - 6,
      num_frames: snapshots[0].max_frames,
    });
    return snapshots.map((snapshot: SavedState) => State.from_snapshot(options, snapshot));
  }
}
