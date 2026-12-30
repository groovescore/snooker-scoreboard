// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { LiveStatus } from './LiveConnection.ts';
import { LiveSubscriber } from './LiveSubscriber.ts';
import type { LiveUpdate } from './live-protocol.ts';
import { live_score } from './live-score.ts';
import { mock_sockets, type TestSocket } from './live-test-utils.ts';
import { State } from './State.ts';
import { new_options, setup_storage } from './test-utils.ts';

const url: string = 'wss://relay.example.org';
let sockets: TestSocket[];
let updates: LiveUpdate[];
let statuses: LiveStatus[];
let subscriber: LiveSubscriber;

beforeEach(setup_storage);
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  sockets = mock_sockets();
  updates = [];
  statuses = [];
  subscriber = new LiveSubscriber(url, (update: LiveUpdate) => updates.push(update),
    (status: LiveStatus) => statuses.push(status));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('does not open a connection until given a valid code', () => {
  expect(subscriber.status.type).toBe('idle');
  subscriber.subscribe('invalid');
  expect(subscriber.status).toEqual({ type: 'error', reason: 'invalid_code' });
  expect(sockets).toHaveLength(0);
  subscriber.subscribe('abcoiL');
  expect(sockets[0].url).toBe(url);
  sockets[0].open();
  expect(sockets[0].sent.map((raw: string) => JSON.parse(raw))).toEqual([
    { type: 'subscribe', version: 1, code: 'ABC011' },
  ]);
  expect(subscriber.status.type).toBe('connecting');
});

it('accepts session metadata before the first state and independently of scores', () => {
  const info: LiveUpdate = { type: 'session_info', title: '', expires: 86400000 };
  const score: LiveUpdate = { type: 'score', score: live_score(new State(new_options())) };
  const renamed: LiveUpdate = { ...info, title: 'Table 3' };
  subscriber.subscribe('ABC123');
  sockets[0].open();
  sockets[0].receive(info);
  expect(subscriber.status.type).toBe('connected');
  sockets[0].receive(score);
  sockets[0].receive(renamed);
  expect(updates).toEqual([info, score, renamed]);
  expect(statuses).toEqual([{ type: 'connecting' }, { type: 'connected' }]);
});

it('distinguishes publisher state changes from loss of the subscriber connection', () => {
  const messages: LiveUpdate[] = [
    { type: 'waiting' }, { type: 'ready' },
    { type: 'score', score: live_score(new State(new_options())) },
    { type: 'disconnected' }, { type: 'ready' }, { type: 'stopped' },
  ];
  subscriber.subscribe('ABC123');
  sockets[0].open();
  for (const message of messages)
    sockets[0].receive(message);
  expect(updates).toEqual(messages);
  expect(statuses).toEqual([{ type: 'connecting' }, { type: 'connected' }]);
  sockets[0].close();
  expect(subscriber.status.type).toBe('reconnecting');
  expect(updates).toEqual(messages);
});

it('caps retry delays and resets them only after a successful subscription', () => {
  subscriber.subscribe('ABC123');
  for (const seconds of [1, 2, 4, 8, 16, 30, 30]) {
    const count: number = sockets.length;
    const socket: TestSocket = sockets[count - 1];
    socket.open();
    socket.receive({ type: 'error', reason: 'subscriber_limit', retryable: true });
    vi.advanceTimersByTime(seconds * 1000 - 1);
    expect(sockets).toHaveLength(count);
    vi.advanceTimersByTime(1);
    expect(sockets).toHaveLength(count + 1);
  }
  const last: TestSocket = sockets[sockets.length - 1];
  last.open();
  expect(last.sent).toEqual(sockets[0].sent);
  last.receive({ type: 'waiting' });
  last.close();
  vi.advanceTimersByTime(1000);
  expect(sockets).toHaveLength(9);
});

it('ignores stale callbacks when switching codes and cancels pending retries on close', () => {
  subscriber.subscribe('ABC123');
  subscriber.subscribe('XYZ123');
  sockets[0].open();
  sockets[0].receive({ type: 'expired' });
  sockets[0].close();
  expect(sockets[0].sent).toEqual([]);
  sockets[1].open();
  expect(JSON.parse(sockets[1].sent[0]).code).toBe('XYZ123');
  sockets[1].close();
  subscriber.close();
  vi.advanceTimersByTime(60000);
  expect(sockets).toHaveLength(2);
  expect(subscriber.status.type).toBe('idle');
});

it('does not retry expiry, terminal errors or unexpected messages', () => {
  for (const message of [
    { type: 'expired' },
    { type: 'error', reason: 'unsupported_version', retryable: false },
    { type: 'resumed', code: 'ABC123', expires: 100 },
    { type: 'score', score: {} },
  ]) {
    subscriber.subscribe('ABC123');
    const count: number = sockets.length;
    const socket: TestSocket = sockets[count - 1];
    socket.open();
    socket.receive(message);
    expect(subscriber.status.type).toBe(message.type === 'expired' ? 'expired' : 'error');
    expect(socket.readyState).toBe(3);
    vi.advanceTimersByTime(60000);
    expect(sockets).toHaveLength(count);
  }
  expect(updates).toEqual([]);
});
