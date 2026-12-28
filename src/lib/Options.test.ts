// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { beforeEach, expect, it, vi } from 'vitest';
import type { Options, SavedName } from './Options.svelte.ts';
import { new_options, setup_storage } from './test-utils.ts';

beforeEach(setup_storage);

const defaults: SavedName[] = [{ id: 0, name: 'Player 1' }, { id: 1, name: 'Player 2' }];

it('uses default names when storage access is denied', () => {
  vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
    throw new DOMException('Access denied', 'SecurityError');
  });
  const options: Options = new_options();
  expect(options.names).toEqual(defaults);
  expect(options.can_new_game()).toBe(true);
});

it.each([
  '{',
  '[null,null]',
  '[{"id":0,"name":"Alice"},{"id":0,"name":"Bob"}]',
  '[{"id":0,"name":"Alice"},{"id":1,"name":42}]',
])('falls back to default names for malformed preferences: %s', (json: string) => {
  localStorage.setItem('test-names', json);
  expect(new_options().names).toEqual(defaults);
});

it('keeps edited names usable after a failed write and saves them on retry', () => {
  const options: Options = new_options();
  options.names[0].name = 'Alice';
  vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => {
    throw new DOMException('Storage full', 'QuotaExceededError');
  });
  options.save();
  expect(options.names[0].name).toBe('Alice');
  expect(options.can_new_game()).toBe(true);

  options.save();
  expect(new_options().names[0].name).toBe('Alice');
});
