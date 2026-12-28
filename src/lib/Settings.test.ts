// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { beforeEach, expect, it, vi } from 'vitest';
import { Settings } from './Settings.ts';
import { setup_storage } from './test-utils.ts';

beforeEach(setup_storage);

it.each([true, false])('reads legacy fullscreen %s without writing until a change', (enable: boolean) => {
  localStorage.setItem('test-fullscreen', JSON.stringify(enable));
  const settings: Settings = new Settings('test');
  expect(settings.fullscreen).toBe(enable);
  expect(localStorage.getItem('test-settings')).toBeNull();

  settings.fullscreen = !enable;
  expect(JSON.parse(localStorage.getItem('test-settings'))).toEqual({ schema_version: 1, fullscreen: !enable });
  expect(localStorage.getItem('test-fullscreen')).toBe(JSON.stringify(enable));
  expect(new Settings('test').fullscreen).toBe(!enable);
});

it('remembers names by default and validates the setting independently of fullscreen', () => {
  const settings: Settings = new Settings('test');
  expect(settings.remember_names).toBe(true);
  localStorage.setItem('test-settings', JSON.stringify({ schema_version: 1, fullscreen: true, remember_names: 'false' }));
  expect(settings.remember_names).toBe(true);
  settings.remember_names = false;
  expect(settings.fullscreen).toBe(true);
  settings.fullscreen = false;
  expect(new Settings('test').remember_names).toBe(false);
});

it('ignores a malformed field and preserves other fields on update', () => {
  localStorage.setItem('test-settings', JSON.stringify({ schema_version: 1, fullscreen: 'false', other: { value: 42 } }));
  const settings: Settings = new Settings('test');
  expect(settings.fullscreen).toBeUndefined();
  settings.fullscreen = false;
  expect(JSON.parse(localStorage.getItem('test-settings'))).toEqual({
    schema_version: 1, fullscreen: false, other: { value: 42 },
  });
});

it.each(['{', 'null', '[]', '{"fullscreen":true}', '{"schema_version":1}'])(
  'does not fall back to stale legacy settings for %s', (json: string) => {
    localStorage.setItem('test-fullscreen', 'true');
    localStorage.setItem('test-settings', json);
    expect(new Settings('test').fullscreen).toBeUndefined();
    expect(localStorage.getItem('test-settings')).toBe(json);
  });

it('protects a newer schema even when it appears after the initial read', () => {
  const settings: Settings = new Settings('test');
  settings.fullscreen = false;
  const newer: string = JSON.stringify({ schema_version: 2, fullscreen: true });
  localStorage.setItem('test-settings', newer);
  expect(settings.fullscreen).toBeUndefined();
  settings.fullscreen = true;
  expect(settings.fullscreen).toBe(true);
  expect(localStorage.getItem('test-settings')).toBe(newer);
});

it('keeps preferences in memory without overwriting unreadable storage', () => {
  const settings: Settings = new Settings('test');
  vi.spyOn(localStorage, 'getItem').mockImplementation(() => { throw new Error('Access denied'); });
  const write = vi.spyOn(localStorage, 'setItem');
  settings.fullscreen = true;
  expect(settings.fullscreen).toBe(true);
  expect(write).not.toHaveBeenCalled();
});
