// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { beforeEach, expect, it, vi } from 'vitest';
import { Options, type SavedName } from './Options.svelte.ts';
import { Settings } from './Settings.ts';
import { new_options, setup_storage } from './test-utils.ts';

beforeEach(setup_storage);

const defaults: SavedName[] = [{ id: 0, name: 'Player 1' }, { id: 1, name: 'Player 2' }];

it.each([' Foo', 'Foo ', '  fOo  '])('rejects %s as a duplicate of Foo', (name: string) => {
  const options: Options = new_options();
  options.names[0].name = name;
  options.names[1].name = 'Foo';
  expect(options.valid_name(options.names[0])).toBe(false);
  expect(options.valid_name(options.names[1])).toBe(false);
  expect(options.can_new_game()).toBe(false);
});

it('rejects a whitespace-only player name', () => {
  const options: Options = new_options();
  options.names[0].name = '  \t ';
  expect(options.valid_name(options.names[0])).toBe(false);
  expect(options.valid_name(options.names[1])).toBe(true);
  expect(options.can_new_game()).toBe(false);
});

it('skips name storage while remembering is off and restores previous names when enabled', () => {
  const settings: Settings = new Settings('test');
  const saved: SavedName[] = [{ id: 0, name: 'Alice' }, { id: 1, name: 'Bob' }];
  localStorage.setItem('test-names', JSON.stringify(saved));
  settings.remember_names = false;
  const read = vi.spyOn(localStorage, 'getItem');
  const options: Options = new Options('test', 2, settings);
  expect(options.names).toEqual(defaults);
  options.names[0].name = 'Charlie';
  options.save();
  expect(options.names[0].name).toBe('Charlie');
  options.reload();
  expect(options.names).toEqual(defaults);
  expect(read).not.toHaveBeenCalledWith('test-names');
  expect(read).not.toHaveBeenCalledWith('test-players');
  expect(localStorage.getItem('test-players')).toBeNull();

  settings.remember_names = true;
  options.reload();
  expect(options.names).toEqual(saved);
});

it('migrates both legacy names on the next save even if neither player returns', () => {
  const legacy: string = JSON.stringify([{ id: 0, name: 'Bob' }, { id: 1, name: 'Alice' }]);
  localStorage.setItem('test-names', legacy);
  const options: Options = new_options();
  expect(options.names[0].name).toBe('Bob');
  expect(localStorage.getItem('test-players')).toBeNull();

  options.names[0].name = 'Dave';
  options.names[1].name = 'Charlie';
  options.save();
  expect(JSON.parse(localStorage.getItem('test-players'))).toEqual({
    schema_version: 1, recent: ['Dave', 'Charlie'], players: ['Alice', 'Bob', 'Charlie', 'Dave'],
  });
  expect(localStorage.getItem('test-names')).toBeNull();
  expect(new_options().names).toEqual(options.names);
});

it('keeps the legacy names if writing the migrated history fails', () => {
  const legacy: string = JSON.stringify([{ id: 0, name: 'Bob' }, { id: 1, name: 'Alice' }]);
  localStorage.setItem('test-names', legacy);
  const options: Options = new_options();
  vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw new Error('Storage full'); });
  options.save();
  expect(localStorage.getItem('test-names')).toBe(legacy);
  expect(localStorage.getItem('test-players')).toBeNull();
});

it('keeps earlier players and uses the latest spelling of each name', () => {
  const options: Options = new_options();
  options.names[0].name = 'ALICE';
  options.names[1].name = 'Bob';
  options.save();
  options.names[0].name = 'Charlie';
  options.names[1].name = 'Alice';
  options.save();
  expect(JSON.parse(localStorage.getItem('test-players'))).toEqual({
    schema_version: 1, recent: ['Charlie', 'Alice'], players: ['Alice', 'Bob', 'Charlie'],
  });
});

it('never falls back to legacy names or overwrites newer player data', () => {
  const options: Options = new_options();
  const newer: string = JSON.stringify({ schema_version: 2, recent: ['Alice', 'Bob'] });
  localStorage.setItem('test-names', JSON.stringify([{ id: 0, name: 'Alice' }, { id: 1, name: 'Bob' }]));
  localStorage.setItem('test-players', newer);
  options.save();
  expect(localStorage.getItem('test-players')).toBe(newer);
  options.reload();
  expect(options.names).toEqual(defaults);
});

it('keeps player history and unknown fields when recent names are malformed', () => {
  localStorage.setItem('test-players', JSON.stringify({
    schema_version: 1, recent: [null, 'Bob'], players: ['Alice'], extra: 42,
  }));
  const options: Options = new_options();
  expect(options.names).toEqual(defaults);
  options.names[0].name = 'Bob';
  options.names[1].name = 'Charlie';
  options.save();
  expect(JSON.parse(localStorage.getItem('test-players'))).toMatchObject({
    players: ['Alice', 'Bob', 'Charlie'], extra: 42,
  });
});

it('forgets a player from history, recent names and setup without discarding other edits', () => {
  const options: Options = new_options();
  options.names[0].name = 'Alice';
  options.names[1].name = 'Bob';
  options.save();
  options.reload();
  options.names[0].name = 'ALICE';
  options.names[1].name = 'Charlie';
  expect(options.forget_name('Alice')).toBe(true);
  expect(options.remembered_names).toEqual(['Bob']);
  expect(options.names).toEqual([defaults[0], { id: 1, name: 'Charlie' }]);
  expect(new_options().names).toEqual([defaults[0], { id: 1, name: 'Bob' }]);
});

it('forgets a legacy name before migration without losing the other player', () => {
  localStorage.setItem('test-names', JSON.stringify([{ id: 0, name: 'Alice' }, { id: 1, name: 'Bob' }]));
  const options: Options = new_options();
  expect(options.forget_name('Bob')).toBe(true);
  expect(localStorage.getItem('test-names')).toBeNull();
  expect(new_options().remembered_names).toEqual(['Alice']);
});

it('clears both name keys and the setup form without changing settings or matches', () => {
  const settings: Settings = new Settings('test');
  const options: Options = new Options('test', 2, settings);
  options.names[0].name = 'Alice';
  options.save();
  localStorage.setItem('test-names', JSON.stringify(options.names));
  localStorage.setItem('test-game-0', 'current match');
  localStorage.setItem('test-save-0', 'legacy match');
  settings.remember_names = false;
  options.reload();
  expect(options.remembered_names).toEqual([]);
  options.names[1].name = 'Bob';
  expect(options.forget_all_names()).toBe(true);
  expect(options.names).toEqual(defaults);
  expect(localStorage.getItem('test-players')).toBeNull();
  expect(localStorage.getItem('test-names')).toBeNull();
  expect(localStorage.getItem('test-game-0')).toBe('current match');
  expect(localStorage.getItem('test-save-0')).toBe('legacy match');
  expect(settings.remember_names).toBe(false);
  settings.remember_names = true;
  expect(new_options().remembered_names).toEqual([]);
});

it('reports failed name removal and protects newer player data', () => {
  const options: Options = new_options();
  options.save();
  vi.spyOn(localStorage, 'removeItem').mockImplementationOnce(() => { throw new Error('Denied'); });
  expect(options.forget_all_names()).toBe(false);
  const newer: string = JSON.stringify({ schema_version: 2 });
  localStorage.setItem('test-players', newer);
  expect(options.forget_name('Alice')).toBe(false);
  expect(options.forget_all_names()).toBe(false);
  expect(localStorage.getItem('test-players')).toBe(newer);
});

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
