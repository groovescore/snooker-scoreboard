// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

import { valid_title } from './live-protocol.ts';

export type GameRetention = 3 | 10 | 25 | 'all';

const schema_version: number = 1;

function parse(json: string | null): unknown {
  try {
    return json === null ? undefined : JSON.parse(json);
  } catch {
    return undefined;
  }
}

export class Settings {
  private readonly key: string;
  private readonly legacy_fullscreen: string;
  private unsaved: {
    fullscreen?: boolean;
    remember_names?: boolean;
    game_retention?: GameRetention;
    live_title?: string;
    referee_voice?: string;
  } = {};

  constructor(saveprefix: string) {
    this.key = `${saveprefix}-settings`;
    this.legacy_fullscreen = `${saveprefix}-fullscreen`;
  }

  // Return undefined when it is unsafe to write, not just when a field is missing.
  private read(): Record<string, unknown> | undefined {
    try {
      const json: string | null = localStorage.getItem(this.key);
      if (json === null) {
        const fullscreen: unknown = parse(localStorage.getItem(this.legacy_fullscreen));
        return typeof fullscreen === 'boolean' ? { fullscreen } : {};
      }

      const data: unknown = parse(json);
      if (typeof data !== 'object' || data === null || Array.isArray(data))
        return {};

      const fields: Record<string, unknown> = data as Record<string, unknown>;
      if (typeof fields.schema_version === 'number' && fields.schema_version > schema_version)
        return undefined;
      return fields.schema_version === schema_version ? fields : {};
    } catch {
      return undefined;
    }
  }

  private save(): void {
    // Recheck the schema and preserve fields added by other builds.
    const fields: Record<string, unknown> | undefined = this.read();
    if (!fields)
      return;

    try {
      localStorage.setItem(this.key, JSON.stringify({ ...fields, schema_version, ...this.unsaved }));
      this.unsaved = {};
    } catch {
      // Keep using the requested settings for this session.
    }
  }

  get referee_voice(): string {
    const value: unknown = this.unsaved.referee_voice ?? this.read()?.referee_voice;
    return typeof value === 'string' ? value : '';
  }

  set referee_voice(id: string) {
    this.unsaved.referee_voice = id;
    this.save();
  }

  get live_title(): string {
    const value: unknown = this.unsaved.live_title ?? this.read()?.live_title;
    return valid_title(value) ? value : '';
  }

  set live_title(title: string) {
    if (!valid_title(title))
      return;
    this.unsaved.live_title = title;
    this.save();
  }

  get game_retention(): GameRetention {
    const value: unknown = this.unsaved.game_retention ?? this.read()?.game_retention;
    return value === 3 || value === 25 || value === 'all' ? value : 10;
  }

  set game_retention(limit: GameRetention) {
    this.unsaved.game_retention = limit;
    this.save();
  }

  get remember_names(): boolean {
    const value: unknown = this.unsaved.remember_names ?? this.read()?.remember_names;
    return typeof value === 'boolean' ? value : true;
  }

  set remember_names(enable: boolean) {
    this.unsaved.remember_names = enable;
    this.save();
  }

  get fullscreen(): boolean | undefined {
    const value: unknown = this.unsaved.fullscreen ?? this.read()?.fullscreen;
    return typeof value === 'boolean' ? value : undefined;
  }

  set fullscreen(enable: boolean) {
    this.unsaved.fullscreen = enable;
    this.save();
  }
}
