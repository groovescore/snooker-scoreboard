// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { overlay_options, viewer_url } from '../lib/live-url.ts';
import { mock_sockets, type TestSocket } from '../lib/live-test-utils.ts';
import { live_score, type LiveScore } from '../lib/live-score.ts';
import { State } from '../lib/State.ts';
import { new_options, setup_storage } from '../lib/test-utils.ts';
import { break_balls } from './overlay.ts';
import type { LiveHighlight } from '../lib/live-protocol.ts';
import { RecentSessions, type RecentSession } from './RecentSessions.svelte.ts';
import { ViewerSettings } from './ViewerSettings.svelte.ts';
import { Viewing } from './Viewing.svelte.ts';

const relay: string = 'wss://relay.example.org';
const day: number = 86400000;

beforeEach(setup_storage);
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  vi.stubGlobal('location', { origin: 'http://localhost:5173' });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it('links to the branch viewer for branch builds and the stable viewer for tags', () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_BRANCH', 'relay');
  expect(viewer_url('ABC123')).toBe('https://groovescore.app/relay/live/#ABC123');
  const overlay: URL = new URL(viewer_url('ABC123', new ViewerSettings().overlay));
  expect(overlay.pathname).toBe('/relay/live/');
  vi.stubEnv('VITE_BRANCH', 'test#1');
  expect(viewer_url('ABC123')).toBe('https://groovescore.app/test%231/live/#ABC123');
  vi.stubEnv('VITE_BRANCH', '');
  expect(viewer_url('ABC123')).toBe('https://groovescore.app/live/#ABC123');
});

it('keeps OBS configuration in the URL, independent of later preferences', () => {
  const settings: ViewerSettings = new ViewerSettings();
  settings.title = false;
  settings.wordmark = false;
  settings.highlights = false;
  settings.scoreboard_highlights = false;
  expect(settings.auto_hide).toBe(false);
  settings.auto_hide = true;
  settings.fullscreen = true;
  settings.save();
  const restored: ViewerSettings = new ViewerSettings();
  expect(restored.fullscreen).toBe(true);
  expect(restored.auto_hide).toBe(true);
  const url: URL = new URL(viewer_url('ABC123', restored.overlay));
  expect(url.href).toBe('http://localhost:5173/live/?mode=overlay&title=0&wordmark=0&highlights=0&scoreboard_highlights=0#ABC123');
  restored.title = true;
  restored.wordmark = true;
  restored.highlights = true;
  restored.scoreboard_highlights = true;
  restored.save();
  expect(overlay_options(url.search)).toEqual({
    title: false, wordmark: false, highlights: false, scoreboard_highlights: false,
  });
  expect(overlay_options('?mode=overlay&title=0')).toEqual({
    title: false, wordmark: true, highlights: true, scoreboard_highlights: true,
  });
  expect(overlay_options('?mode=overlay&scoreboard_highlights=0')).toEqual({
    title: true, wordmark: true, highlights: true, scoreboard_highlights: false,
  });
  expect(viewer_url('ABC123')).toBe('http://localhost:5173/live/#ABC123');
  expect(overlay_options('?title=0')).toBeUndefined();
  expect(overlay_options('?mode=overlay')).toEqual({
    title: true, wordmark: true, highlights: true, scoreboard_highlights: true,
  });
});

it('shows overlay balls from 14 points and groups by value only after ten pots', () => {
  const score: LiveScore = live_score(new State(new_options()));
  expect(break_balls({ ...score, break: 13, break_pots: [1, 5, 1, 6] })).toEqual([]);
  expect(break_balls({ ...score, break: 14, break_pots: [1, 7, 1, 5] })).toEqual([
    { value: 1 }, { value: 7 }, { value: 1 }, { value: 5 },
  ]);
  const pots: number[] = [1, 7, 1, 6, 1, 5, 1, 6, 1, 5];
  expect(break_balls({ ...score, break: 34, break_pots: pots })).toHaveLength(10);
  expect(break_balls({ ...score, break: 35, break_pots: [...pots, 1] })).toEqual([
    { value: 1, count: 6 }, { value: 5, count: 2 }, { value: 6, count: 2 }, { value: 7, count: 1 },
  ]);
});

it('retains copied codes for one day without manufacturing session metadata', () => {
  const recent: RecentSessions = new RecentSessions(relay);
  recent.remember('ABC123');
  expect(new RecentSessions('wss://other.example.org').entries).toEqual([]);
  vi.setSystemTime(day - 1);
  expect(new RecentSessions(relay).entries).toEqual([{ code: 'ABC123', viewed: 0 }]);
  vi.setSystemTime(day);
  expect(new RecentSessions(relay).entries).toEqual([]);
});

it('replaces unverified history with metadata and keeps expired sessions for another day', () => {
  const recent: RecentSessions = new RecentSessions(relay);
  recent.remember('ABC123');
  recent.remember('ABC123', { title: 'Club', expires: day });
  recent.remember('XYZ789');
  vi.setSystemTime(123);
  recent.remember('ABC123');
  expect(recent.entries).toEqual([
    { code: 'ABC123', title: 'Club', expires: day, viewed: 123 }, { code: 'XYZ789', viewed: 0 },
  ]);
  vi.setSystemTime(day);
  recent.remember('ABC123', { title: 'Another table', expires: 2 * day });
  expect(recent.entries.map((item: RecentSession) => item.title)).toEqual(['Another table', 'Club']);
  vi.setSystemTime(2 * day);
  expect(new RecentSessions(relay).entries.map((item: RecentSession) => item.title)).toEqual(['Another table']);
});

it('removes just one use of a code and clears all remaining history', () => {
  const recent: RecentSessions = new RecentSessions(relay);
  recent.remember('ABC123', { title: 'Club', expires: day });
  vi.setSystemTime(day);
  recent.remember('ABC123');
  recent.remember('XYZ789');
  recent.remove(recent.entries[2]);
  expect(new RecentSessions(relay).entries).toEqual([
    { code: 'XYZ789', viewed: day }, { code: 'ABC123', viewed: day },
  ]);
  recent.clear();
  expect(new RecentSessions(relay).entries).toEqual([]);
});

it('keeps watching without restoring removed history on metadata updates', () => {
  const sockets: TestSocket[] = mock_sockets();
  const recent: RecentSessions = new RecentSessions(relay);
  const viewing: Viewing = new Viewing(relay, recent);
  viewing.show('ABC123');
  sockets[0].open();
  sockets[0].receive({ type: 'session_info', title: 'Club', expires: day });
  expect(recent.entries).toHaveLength(1);
  recent.remove(recent.entries[0]);
  sockets[0].receive({ type: 'session_info', title: 'Table 3', expires: day });
  expect(viewing.info?.title).toBe('Table 3');
  expect(recent.entries).toEqual([]);
  viewing.show('ABC123');
  expect(recent.entries[0].title).toBe('Table 3');
  expect(sockets).toHaveLength(1);
  viewing.close();
});

it('ignores malformed local history and invalid preferences', () => {
  const settings: ViewerSettings = new ViewerSettings();
  settings.save();
  localStorage.setItem(localStorage.key(0), JSON.stringify({ title: 0, fullscreen: true }));
  expect(new ViewerSettings().overlay).toEqual({
    title: true, wordmark: true, highlights: true, scoreboard_highlights: true,
  });
  expect(new ViewerSettings().fullscreen).toBe(true);
  new RecentSessions(relay).remember('ABC123');
  localStorage.setItem(localStorage.key(1), JSON.stringify([
    null, { code: 'abc123', viewed: 0 }, { code: 'ABC123', expires: 1, title: 2, viewed: 0 },
    { code: 'ABC123', viewed: 0 },
  ]));
  expect(new RecentSessions(relay).entries).toEqual([{ code: 'ABC123', viewed: 0 }]);
});

it('reuses the current subscription and keeps session metadata separate from state', () => {
  const sockets: TestSocket[] = mock_sockets();
  const recent: RecentSessions = new RecentSessions(relay);
  const viewing: Viewing = new Viewing(relay, recent);
  recent.remember('ABC123');
  expect(sockets).toHaveLength(0);
  viewing.show('ABC123');
  sockets[0].open();
  sockets[0].receive({ type: 'waiting' });
  expect(recent.entries[0].expires).toBeUndefined();
  sockets[0].receive({ type: 'session_info', title: 'Club', expires: day });
  sockets[0].receive({ type: 'ready' });
  sockets[0].receive({ type: 'session_info', title: 'Table 3', expires: day });
  expect(viewing.state).toEqual({ type: 'ready' });
  expect(recent.entries).toEqual([{ code: 'ABC123', title: 'Table 3', expires: day, viewed: 0 }]);
  viewing.show('ABC123');
  expect(sockets).toHaveLength(1);
  viewing.show('XYZ789');
  expect(sockets[0].readyState).toBe(3);
  expect(viewing.info).toBeUndefined();
  expect(viewing.state).toBeUndefined();
  sockets[1].open();
  sockets[1].receive({ type: 'waiting' });
  expect(recent.entries).toHaveLength(1);
  viewing.close();
  expect(viewing.active).toBe(false);
});

it('delivers transient highlights without changing the subscription or retained board', () => {
  const sockets: TestSocket[] = mock_sockets();
  const highlight = vi.fn();
  const viewing: Viewing = new Viewing(relay, undefined, highlight);
  const score: LiveScore = live_score(new State(new_options()));
  const message: LiveHighlight = { type: 'highlight', text: 'Frame time {time}', seconds: 123 };
  viewing.show('ABC123');
  sockets[0].open();
  sockets[0].receive({ type: 'session_info', title: 'Table 3', expires: day });
  sockets[0].receive({ type: 'score', score });
  const last: Viewing['last'] = viewing.last;
  sockets[0].receive(message);
  expect(highlight).toHaveBeenCalledExactlyOnceWith(message);
  expect(viewing.last).toBe(last);
  expect(viewing.info?.title).toBe('Table 3');
  expect(viewing.state).toEqual({ type: 'score', score });
  expect(viewing.status.type).toBe('connected');
  viewing.close();
});

it('retains the last board through interruptions but never across viewing codes', () => {
  const sockets: TestSocket[] = mock_sockets();
  const viewing: Viewing = new Viewing(relay);
  const score: LiveScore = live_score(new State(new_options()));
  viewing.show('ABC123');
  expect(viewing.notice).toBe('Connecting…');
  sockets[0].open();
  sockets[0].receive({ type: 'waiting' });
  expect(viewing.notice).toBe('Waiting for scoreboard…');
  expect(viewing.last).toBeUndefined();
  sockets[0].receive({ type: 'score', score });
  sockets[0].receive({ type: 'session_info', title: 'Table 3', expires: day });
  expect(viewing.notice).toBe('');
  for (const [type, message] of Object.entries({
    disconnected: 'Scoreboard disconnected', stopped: 'Sharing stopped', ready: 'Waiting for a game…',
  })) {
    sockets[0].receive({ type });
    expect(viewing.notice).toBe(message);
    expect(viewing.last).toEqual({ score, title: 'Table 3' });
  }
  sockets[0].close();
  expect(viewing.notice).toBe('Reconnecting…');
  expect(viewing.state).toBeUndefined();
  expect(viewing.last).toEqual({ score, title: 'Table 3' });
  vi.advanceTimersByTime(1100);
  sockets[1].open();
  sockets[1].receive({ type: 'session_info', title: '', expires: day });
  sockets[1].receive({ type: 'score', score: { ...score, best_of: 7 } });
  expect(viewing.notice).toBe('');
  expect(viewing.last?.title).toBe('');
  sockets[1].receive({ type: 'expired' });
  expect(viewing.notice).toBe('Viewing code expired');
  expect(viewing.last?.score.best_of).toBe(7);
  viewing.show('XYZ789');
  expect(viewing.last).toBeUndefined();
  sockets[2].open();
  sockets[2].receive({ type: 'score', score });
  sockets[2].receive({ type: 'error', reason: 'invalid_message', retryable: false });
  expect(viewing.notice).toBe('Unable to show score');
  expect(viewing.last?.score).toEqual(score);
  viewing.close();
  expect(viewing.last).toBeUndefined();
});

it('receives metadata without writing browser history in overlay mode', () => {
  const sockets: TestSocket[] = mock_sockets();
  const viewing: Viewing = new Viewing(relay);
  viewing.show('ABC123');
  sockets[0].open();
  sockets[0].receive({ type: 'session_info', title: 'Club', expires: day });
  expect(viewing.info?.title).toBe('Club');
  expect(localStorage.length).toBe(0);
  viewing.close();
});

it('works when browser storage is unavailable', () => {
  vi.stubGlobal('localStorage', undefined);
  const settings: ViewerSettings = new ViewerSettings();
  settings.title = false;
  settings.save();
  expect(settings.overlay.title).toBe(false);
  const recent: RecentSessions = new RecentSessions(relay);
  recent.remember('ABC123');
  expect(recent.entries).toHaveLength(1);
});
