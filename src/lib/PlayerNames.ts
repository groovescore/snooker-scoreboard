// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

const schema_version: number = 1;

export type PlayerHistory = {
  recent: string[];
  players: string[];
  fields?: Record<string, unknown>;
  legacy?: boolean;
};

function unique_names(names: string[]): string[] {
  const players: Map<string, string> = new Map();
  for (const name of names)
    players.set(name.toUpperCase(), name);
  return [...players.values()].sort((a: string, b: string) => a.localeCompare(b));
}

export class PlayerNames {
  private readonly key: string;
  private readonly legacy_key: string;
  private readonly num_players: number;

  constructor(saveprefix: string, num_players: number) {
    this.key = `${saveprefix}-players`;
    this.legacy_key = `${saveprefix}-names`;
    this.num_players = num_players;
  }

  private legacy_names(data: unknown): string[] {
    if (!Array.isArray(data) || data.length !== this.num_players)
      return [];

    const recent: string[] = [];
    for (let id: number = 0; id < data.length; id++) {
      const entry: unknown = data[id];
      if (typeof entry !== 'object' || entry === null ||
          !('id' in entry) || entry.id !== id ||
          !('name' in entry) || typeof entry.name !== 'string')
        return [];
      recent.push(entry.name);
    }
    return recent;
  }

  // Undefined means storage is inaccessible or belongs to a newer schema.
  load(): PlayerHistory | undefined {
    let json: string | null;
    let legacy: boolean;
    try {
      json = localStorage.getItem(this.key);
      legacy = json === null;
      if (legacy)
        json = localStorage.getItem(this.legacy_key);
    } catch {
      return undefined;
    }

    let data: unknown;
    try {
      data = json === null ? null : JSON.parse(json);
    } catch {
      return { recent: [], players: [] };
    }

    if (legacy) {
      const recent: string[] = this.legacy_names(data);
      return { recent, players: unique_names(recent), legacy: recent.length > 0 };
    }

    if (typeof data !== 'object' || data === null || Array.isArray(data))
      return { recent: [], players: [] };
    const fields: Record<string, unknown> = data as Record<string, unknown>;
    if (typeof fields.schema_version === 'number' && fields.schema_version > schema_version)
      return undefined;
    if (fields.schema_version !== schema_version)
      return { recent: [], players: [] };

    const recent: string[] = Array.isArray(fields.recent) && fields.recent.length === this.num_players &&
      fields.recent.every((name: unknown) => typeof name === 'string') ? fields.recent : [];
    const players: string[] = Array.isArray(fields.players)
      ? fields.players.filter((name: unknown): name is string => typeof name === 'string') : [];
    return { fields, recent, players };
  }

  private write(history: PlayerHistory, recent: string[], players: string[], remove_legacy: boolean): boolean {
    try {
      localStorage.setItem(this.key, JSON.stringify({ ...history.fields, schema_version, recent, players }));
      if (remove_legacy)
        localStorage.removeItem(this.legacy_key);
      return true;
    } catch {
      return false;
    }
  }

  remember(recent: string[]): void {
    // Merge with stored history, not just the names still in the setup form.
    const history: PlayerHistory | undefined = this.load();
    if (!history)
      return;

    const players: string[] = unique_names([...history.players, ...recent]);
    this.write(history, recent, players, history.legacy === true);
  }

  forget(name: string): boolean {
    const history: PlayerHistory | undefined = this.load();
    if (!history)
      return false;

    const key: string = name.toUpperCase();
    const players: string[] = history.players.filter((player: string) => player.toUpperCase() !== key);
    const recent: string[] = history.recent.map((player: string, id: number) =>
      player.toUpperCase() === key ? `Player ${id + 1}` : player);
    return this.write(history, recent, players, true);
  }

  forget_all(): boolean {
    if (!this.load())
      return false;

    try {
      // Remove the fallback first so a partial failure cannot revive old names.
      localStorage.removeItem(this.legacy_key);
      localStorage.removeItem(this.key);
      return true;
    } catch {
      return false;
    }
  }
}
