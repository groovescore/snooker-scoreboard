// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { beforeEach, expect, it, vi, type Mock } from 'vitest';
import { Fullscreen } from './Fullscreen.ts';
import { setup_storage } from './test-utils.ts';

beforeEach(setup_storage);

function new_fullscreen(request: () => Promise<void>): Fullscreen {
  vi.stubGlobal('document', { fullscreenElement: null });
  return new Fullscreen({ requestFullscreen: request } as Element, 'test');
}

it('stays windowed when the fullscreen preference is inaccessible', () => {
  const request: Mock = vi.fn();
  const fullscreen: Fullscreen = new_fullscreen(request);
  vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
    throw new DOMException('Access denied', 'SecurityError');
  });
  fullscreen.load();
  expect(request).not.toHaveBeenCalled();
});

it.each(['{', '"false"', '1'])('ignores malformed fullscreen preference %s', (json: string) => {
  const request: Mock = vi.fn();
  const fullscreen: Fullscreen = new_fullscreen(request);
  localStorage.setItem('test-fullscreen', json);
  fullscreen.load();
  expect(request).not.toHaveBeenCalled();
});

it('requests fullscreen even when the preference cannot be saved', () => {
  const request: Mock = vi.fn();
  const fullscreen: Fullscreen = new_fullscreen(request);
  vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
    throw new DOMException('Storage full', 'QuotaExceededError');
  });
  fullscreen.toggle();
  expect(request).toHaveBeenCalledOnce();
});

it('handles a rejected fullscreen request when restoring the preference', () => {
  let requested: boolean = false;
  const fullscreen: Fullscreen = new_fullscreen(async (): Promise<void> => {
    requested = true;
    throw new TypeError('Fullscreen denied');
  });
  localStorage.setItem('test-fullscreen', 'true');
  fullscreen.load();
  expect(requested).toBe(true);
});

it('handles a rejected exit and remembers the requested mode', () => {
  const fullscreen: Fullscreen = new_fullscreen(vi.fn());
  vi.stubGlobal('document', {
    fullscreenElement: {},
    async exitFullscreen(): Promise<void> {
      throw new TypeError('Cannot exit fullscreen');
    },
  });
  fullscreen.toggle();
  expect(localStorage.getItem('test-fullscreen')).toBe('false');
});
