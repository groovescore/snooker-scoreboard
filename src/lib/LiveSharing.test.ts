// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LiveSharing } from './LiveSharing.svelte.ts';
import { mock_sockets, type TestSocket } from './live-test-utils.ts';
import { setup_storage } from './test-utils.ts';

const url: string = 'wss://relay.example.org';
const expires: number = 86400000;
let sharing: LiveSharing;
let sockets: TestSocket[];

beforeEach(setup_storage);
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  sockets = mock_sockets();
  sharing = new LiveSharing(url, 'test');
  sharing.publisher.enable();
  sockets[0].open();
  sockets[0].receive({ type: 'created', code: 'ABC123', expires, token: 'opaque' });
});

afterEach(() => {
  sharing.publisher.close();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('keeps the sharing indicator visible during retries and reports expiry', () => {
  expect(sharing.label).toBe('Sharing');
  sockets[0].close();
  expect(sharing.enabled).toBe(true);
  expect(sharing.label).toBe('Reconnecting…');
  expect(sharing.code).toBe('ABC123');
  vi.advanceTimersByTime(expires);
  expect(sharing.enabled).toBe(false);
  expect(sharing.label).toBe('Code expired');
  expect(sharing.code).toBeUndefined();
});

it('restores a stopped session without showing an indicator even when it expires', () => {
  sharing.publisher.disable();
  sharing.publisher.close();
  sharing = new LiveSharing(url, 'test');
  sharing.restore();
  expect(sharing.code).toBe('ABC123');
  expect(sharing.expires).toBe(expires);
  expect(sharing.enabled).toBe(false);
  expect(sharing.label).toBe('');
  vi.advanceTimersByTime(expires);
  expect(sharing.code).toBeUndefined();
  expect(sharing.label).toBe('');
  expect(sockets).toHaveLength(1);
});
