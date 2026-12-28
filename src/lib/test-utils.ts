// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { vi } from 'vitest';
import { Options } from './Options.svelte.ts';
import { Settings } from './Settings.ts';

// Give each test its own browser storage, including the saved player names.
export function setup_storage() {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    get length(): number { return data.size; },
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });

  return () => { vi.unstubAllGlobals(); };
}

export function new_options() {
  const options = new Options('test', 2, new Settings('test'));
  options.first_to_break = 0;
  return options;
}
