// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { LiveHighlight } from '../lib/live-protocol.ts';
import type { LiveScore } from '../lib/live-score.ts';
import { Highlights } from './Highlights.svelte.ts';

function score(left: number, right: number): LiveScore {
  return {
    players: [{ name: 'A', points: left, frames: 0 }, { name: 'B', points: right, frames: 0 }],
    best_of: 7, active: 0, frame_winner: null, match_winner: null,
    points_remaining: 83, respot_black: false, break: 0, break_pots: [],
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('ticks from receipt and shares the cooldown with local highlights', () => {
  const highlights: Highlights = new Highlights();
  const timed: LiveHighlight = { type: 'highlight', text: '{time} since last pot', seconds: 59 };
  highlights.update(score(0, 0));
  highlights.from_scoreboard(timed, () => true);
  expect(highlights.message).toBe('00:59 since last pot');
  vi.advanceTimersByTime(1000);
  highlights.update(score(30, 0));
  expect(highlights.message).toBe('01:00 since last pot');
  vi.advanceTimersByTime(8999);
  expect(highlights.message).toBe('01:08 since last pot');
  vi.advanceTimersByTime(1);
  highlights.from_scoreboard(timed, () => true);
  expect(highlights.message).toBe('');
  vi.advanceTimersByTime(30000);
  highlights.from_scoreboard(timed, () => true);
  highlights.update({ ...score(30, 30), respot_black: true });
  vi.advanceTimersByTime(1000);
  expect(highlights.message).toBe('');
  expect(vi.getTimerCount()).toBe(0);
});

it('looks up each player in the current score and keeps their name separate from the caption', () => {
  const highlights: Highlights = new Highlights();
  const fits = vi.fn(() => true);
  highlights.update(score(0, 0));
  highlights.from_scoreboard({ type: 'highlight', player: 1, text: 'High break 75' }, fits);
  expect(highlights.player_name).toBe('B');
  vi.advanceTimersByTime(40000);
  const current: LiveScore = score(0, 0);
  current.players[0].name = 'Juuso Ruotoistenmäki';
  highlights.update(current);
  highlights.from_scoreboard({ type: 'highlight', player: 0, text: '{time} since last pot', seconds: 600 }, fits);
  expect(fits).toHaveBeenLastCalledWith('10:09 since last pot', true);
  vi.advanceTimersByTime(1000);
  expect(highlights.player_name).toBe('Juuso Ruotoistenmäki');
  expect(highlights.message).toBe('10:01 since last pot');
  highlights.clear();
});

it('skips unavailable and oversized highlights without starting the cooldown', () => {
  const highlights: Highlights = new Highlights();
  const plain: LiveHighlight = { type: 'highlight', text: 'Frame high break 62' };
  for (const state of [undefined, { ...score(0, 0), respot_black: true }, { ...score(62, 0), frame_winner: 0 }] as const) {
    highlights.update(state);
    highlights.from_scoreboard(plain, () => true);
    expect(highlights.message).toBe('');
  }
  highlights.update(score(0, 0));
  highlights.from_scoreboard({ type: 'highlight', text: '{time}', seconds: 5999 },
    (text: string) => text.length <= 5);
  expect(highlights.message).toBe('');
  highlights.from_scoreboard(plain, () => true);
  expect(highlights.message).toBe(plain.text);
  highlights.clear();
});

it('reports the incoming player’s position only on tight, non-level turn changes', () => {
  const highlights: Highlights = new Highlights();
  const tight: LiveScore = { ...score(62, 30), points_remaining: 27 };
  highlights.update(tight);
  highlights.update({ ...tight, points_remaining: 26 });
  expect(highlights.message).toBe('');
  highlights.update({ ...tight, active: 1 });
  expect(highlights.player_name).toBe('B');
  expect(highlights.message).toBe('32 behind, 27 available');
  highlights.update({ ...tight, active: 1, points_remaining: 22 });
  vi.advanceTimersByTime(9999);
  expect(highlights.message).toBe('32 behind, 27 available');
  vi.advanceTimersByTime(1);
  expect(highlights.message).toBe('');
  highlights.update({ ...tight, points_remaining: 22 });
  expect(highlights.message).toBe('');
  vi.advanceTimersByTime(30000);
  highlights.update({ ...tight, active: 1, points_remaining: 48 });
  highlights.update({ ...tight, points_remaining: 16 });
  highlights.update({ ...score(62, 62), active: 1, points_remaining: 13 });
  expect(highlights.message).toBe('');
  highlights.update({ ...tight, points_remaining: 17 });
  expect(highlights.player_name).toBe('A');
  expect(highlights.message).toBe('32 ahead, 17 available');
});

it('deduplicates safety exchanges but not changed positions or a new frame', () => {
  const highlights: Highlights = new Highlights();
  const tight: LiveScore = { ...score(54, 30), points_remaining: 27 };
  highlights.update(tight);
  highlights.update({ ...tight, active: 1 });
  expect(highlights.message).toBe('24 behind, 27 available');
  vi.advanceTimersByTime(40000);
  highlights.update(tight);
  expect(highlights.message).toBe('');
  highlights.update({ ...tight, active: 1, points_remaining: 25 });
  expect(highlights.message).toBe('24 behind, 25 available');
  vi.advanceTimersByTime(40000);
  const changed: LiveScore = { ...score(55, 31), points_remaining: 25 };
  highlights.update(changed);
  expect(highlights.message).toBe('24 ahead, 25 available');
  vi.advanceTimersByTime(40000);
  highlights.update(score(0, 0));
  highlights.update(changed);
  vi.advanceTimersByTime(40000);
  highlights.update({ ...changed, active: 1 });
  expect(highlights.message).toBe('24 behind, 25 available');
});

it('prioritizes scoring over promotion, without turning off promotions', () => {
  const before: LiveScore = score(28, 5);
  const after: LiveScore = { ...score(32, 5), active: 1, points_remaining: 27 };
  const highlights: Highlights = new Highlights();
  highlights.update(before);
  highlights.update(after);
  expect(highlights.message).toBe('27 behind, 27 available');
  const disabled: Highlights = new Highlights();
  disabled.update(before, false);
  disabled.update(after, false);
  expect(disabled.message).toContain('groovescore.app');
  vi.advanceTimersByTime(40000);
  disabled.update({ ...after, active: 0 }, false);
  expect(disabled.message).toBe('');
});

it('picks a promotion when the leading score crosses 30 and leaves a 30-second gap', () => {
  const highlights: Highlights = new Highlights();
  vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.99);
  highlights.update(score(29, 15));
  highlights.update(score(30, 15));
  expect(highlights.message).toBe('Snooker scoring by groovescore.app');
  highlights.update(score(37, 15));
  vi.advanceTimersByTime(9999);
  expect(highlights.message).toBe('Snooker scoring by groovescore.app');
  vi.advanceTimersByTime(1);
  expect(highlights.message).toBe('');
  highlights.update(score(29, 15));
  vi.advanceTimersByTime(29999);
  highlights.update(score(30, 15));
  expect(highlights.message).toBe('');
  vi.advanceTimersByTime(1);
  highlights.update(score(30, 31));
  expect(highlights.message).toBe('');
  highlights.update(score(15, 29));
  highlights.update(score(15, 36));
  expect(highlights.message).toBe('Score your match at groovescore.app');
  highlights.clear();
});

it('skips promotions on join, reconnect, results and respotted black', () => {
  const highlights: Highlights = new Highlights();
  highlights.update(score(42, 18));
  expect(highlights.message).toBe('');
  highlights.update(score(29, 18));
  highlights.update(undefined);
  highlights.update(score(36, 18));
  expect(highlights.message).toBe('');
  highlights.update(score(29, 18));
  highlights.update({ ...score(36, 18), frame_winner: 0, active: null });
  expect(highlights.message).toBe('');
  highlights.update(score(29, 29));
  highlights.update({ ...score(30, 30), respot_black: true, active: null });
  expect(highlights.message).toBe('');
  highlights.update(score(29, 29));
  highlights.update(score(30, 29));
  expect(highlights.message).not.toBe('');
  highlights.update({ ...score(30, 30), respot_black: true, active: null });
  expect(highlights.message).toBe('');
});
