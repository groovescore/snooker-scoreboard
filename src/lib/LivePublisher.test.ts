// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LivePublisher } from './LivePublisher.ts';
import { live_score } from './live-score.ts';
import { mock_sockets, type TestSocket } from './live-test-utils.ts';
import { State } from './State.ts';
import { new_options, setup_storage } from './test-utils.ts';

const url: string = 'wss://relay.example.org';
const created = { type: 'created', code: 'ABC123', expires: 86400000, token: 'opaque' };
const resumed = { type: 'resumed', code: created.code, expires: created.expires };
const create = { type: 'create', version: 1 };
const info = { type: 'publisher_info', title: '' };
const resume = { type: 'resume', version: 1, token: created.token };
let sockets: TestSocket[];
let state: State;
let publisher: LivePublisher;

function messages(socket: TestSocket): unknown[] {
  return socket.sent.map((raw: string) => JSON.parse(raw));
}

beforeEach(setup_storage);
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  sockets = mock_sockets();
  state = new State(new_options());
  publisher = new LivePublisher(url, 'test', () => {});
});

afterEach(() => {
  publisher.close();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('waits for authentication, then sends only changes or explicit refreshes', () => {
  publisher.restore();
  publisher.update(state);
  expect(sockets).toHaveLength(0);
  publisher.enable();
  const socket: TestSocket = sockets[0];
  socket.open();
  state.pot_ball(1);
  publisher.update(state);
  expect(messages(socket)).toEqual([create]);
  socket.receive(created);
  const score = { type: 'score', score: live_score(state) };
  expect(messages(socket)).toEqual([create, info, score]);
  state.timestamp++;
  publisher.update(state);
  expect(messages(socket)).toEqual([create, info, score]);
  publisher.update(state, true);
  expect(messages(socket)).toEqual([create, info, score, score]);
  state.pot_ball(7);
  publisher.update(state);
  expect(messages(socket)[4]).toEqual({ type: 'score', score: live_score(state) });
});

it('sends the latest title after setup and title changes without repeating the score', () => {
  const title: string = '🎱'.repeat(64);
  const score = { type: 'score', score: live_score(state) };
  publisher.set_title('Table 1');
  publisher.update(state);
  publisher.enable();
  sockets[0].open();
  expect(publisher.set_title(title)).toBe(true);
  expect(publisher.set_title(title + '!')).toBe(false);
  expect(messages(sockets[0])).toEqual([create]);
  sockets[0].receive(created);
  publisher.set_title(title);
  publisher.set_title('');
  expect(messages(sockets[0])).toEqual([create, { ...info, title }, score, info]);
  sockets[0].close();
  publisher.set_title('Table 2');
  publisher.set_title('Table 3');
  vi.advanceTimersByTime(1200);
  sockets[1].open();
  sockets[1].receive(resumed);
  expect(messages(sockets[1])).toEqual([resume, { ...info, title: 'Table 3' }, score]);
});

it('retries interrupted creation, then resumes with only the latest score', () => {
  publisher.enable();
  sockets[0].open();
  sockets[0].close();
  vi.advanceTimersByTime(1200);
  sockets[1].open();
  expect(messages(sockets[1])).toEqual([create]);
  sockets[1].receive(created);
  publisher.update(state);
  sockets[1].close();
  state.pot_ball(1);
  publisher.update(state);
  state.pot_ball(7);
  publisher.update(state);
  vi.advanceTimersByTime(1200);
  sockets[2].open();
  expect(messages(sockets[2])).toEqual([resume]);
  sockets[2].receive(resumed);
  expect(messages(sockets[2])).toEqual([resume, info, { type: 'score', score: live_score(state) }]);
  sockets[2].close();
  vi.advanceTimersByTime(1200);
  sockets[3].open();
  sockets[3].receive(resumed);
  expect(sockets[3].sent).toEqual(sockets[2].sent);
});

it('restores sharing across reloads without restoring a score or changing the token', () => {
  publisher.enable();
  sockets[0].open();
  sockets[0].receive(created);
  publisher.update(state);
  publisher.close();
  const key: string = localStorage.key(0);
  expect(localStorage.length).toBe(1);
  expect(JSON.parse(localStorage.getItem(key))).toEqual({
    enabled: true, session: { code: created.code, expires: created.expires, token: created.token },
  });
  publisher = new LivePublisher(url, 'test', () => {});
  publisher.restore();
  expect(publisher.code).toBe(created.code);
  expect(publisher.expires).toBe(created.expires);
  sockets[1].open();
  sockets[1].receive(resumed);
  expect(messages(sockets[1])).toEqual([resume, info]);
  publisher.update(state);
  publisher.disable();
  expect(messages(sockets[1])).toEqual([resume, info, { type: 'score', score: live_score(state) }, { type: 'stop' }]);
  publisher.close();
  publisher = new LivePublisher(url, 'test', () => {});
  publisher.restore();
  expect(publisher.enabled).toBe(false);
  expect(publisher.code).toBe(created.code);
  expect(sockets).toHaveLength(2);
  publisher.enable();
  sockets[2].open();
  expect(messages(sockets[2])).toEqual([resume]);
});

it('does not send credentials to a different relay or restore malformed data', () => {
  publisher.enable();
  sockets[0].open();
  sockets[0].receive(created);
  publisher.close();
  const other: LivePublisher = new LivePublisher('wss://other.example.org', 'test', () => {});
  other.restore();
  expect(other.code).toBeUndefined();
  const key: string = localStorage.key(0);
  for (const raw of ['{', 'null', '{"enabled":true}', '{"enabled":true,"session":{"code":"ABC123"}}']) {
    localStorage.setItem(key, raw);
    publisher = new LivePublisher(url, 'test', () => {});
    publisher.restore();
    expect(publisher.code).toBeUndefined();
  }
  expect(sockets).toHaveLength(1);
});

it('retains the credential in memory when storage is unavailable', () => {
  vi.stubGlobal('localStorage', undefined);
  publisher.restore();
  publisher.enable();
  sockets[0].open();
  sockets[0].receive(created);
  publisher.disable();
  publisher.enable();
  sockets[1].open();
  expect(messages(sockets[1])).toEqual([resume]);
});

it('stops the old session when requesting a new code and ignores its late events', () => {
  publisher.enable();
  sockets[0].open();
  sockets[0].receive(created);
  publisher.enable(true);
  expect(messages(sockets[0])).toEqual([create, info, { type: 'stop' }]);
  sockets[0].receive({ type: 'expired' });
  sockets[1].open();
  expect(messages(sockets[1])).toEqual([create]);
  sockets[1].receive({ ...created, code: 'XYZ123', expires: created.expires + 1000 });
  vi.advanceTimersByTime(created.expires);
  expect(publisher.code).toBe('XYZ123');
});

it('expires during a connection outage without automatically creating a session', () => {
  publisher.enable();
  sockets[0].open();
  sockets[0].receive({ ...created, expires: 500 });
  sockets[0].close();
  vi.advanceTimersByTime(5000);
  expect(publisher.status.type).toBe('expired');
  expect(publisher.enabled).toBe(false);
  expect(publisher.code).toBeUndefined();
  expect(sockets).toHaveLength(1);
  publisher.enable();
  sockets[1].open();
  expect(messages(sockets[1])).toEqual([create]);
});

it('forgets the credential when the relay reports expiry before the local clock', () => {
  publisher.enable();
  sockets[0].open();
  sockets[0].receive(created);
  sockets[0].receive({ type: 'expired' });
  expect(publisher.status.type).toBe('expired');
  expect(localStorage.length).toBe(0);
  expect(publisher.code).toBeUndefined();
  expect(publisher.expires).toBeUndefined();
  vi.advanceTimersByTime(60000);
  expect(sockets).toHaveLength(1);
});

it('does not auto-renew an expired session on reload', () => {
  publisher.enable();
  sockets[0].open();
  sockets[0].receive(created);
  publisher.close();
  vi.setSystemTime(created.expires);
  publisher = new LivePublisher(url, 'test', () => {});
  publisher.restore();
  expect(publisher.enabled).toBe(false);
  expect(publisher.code).toBeUndefined();
  expect(sockets).toHaveLength(1);
});

it('disables sharing after a rejected token until explicitly enabled again', () => {
  publisher.enable();
  sockets[0].open();
  sockets[0].receive(created);
  sockets[0].close();
  vi.advanceTimersByTime(1200);
  sockets[1].open();
  sockets[1].receive({ type: 'error', reason: 'invalid_token', retryable: false });
  vi.advanceTimersByTime(60000);
  expect(publisher.status).toEqual({ type: 'error', reason: 'invalid_token' });
  expect(publisher.enabled).toBe(false);
  expect(publisher.code).toBeUndefined();
  expect(sockets).toHaveLength(2);
});
