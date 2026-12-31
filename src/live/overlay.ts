// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import type { LiveScore } from '../lib/live-score.ts';

export type BreakBall = { value: number, count?: number };

const show_balls_from: number = 14; // Points, not pots.

export function break_balls(score: LiveScore): BreakBall[] {
  if (score.break < show_balls_from)
    return [];
  if (score.break_pots.length <= 10)
    return score.break_pots.map((value: number) => ({ value }));

  const counts: number[] = Array(8).fill(0);
  for (const value of score.break_pots)
    counts[value]++;
  const balls: BreakBall[] = [];
  for (let value: number = 1; value <= 7; value++)
    if (counts[value])
      balls.push({ value, count: counts[value] });
  return balls;
}
