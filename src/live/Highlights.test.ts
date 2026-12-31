// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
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
