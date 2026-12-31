// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import type { LiveScore } from '../lib/live-score.ts';

const duration: number = 10000;
const cooldown: number = 30000;
const promotion_points: number = 30;
const promotions: string[] = [
  'Snooker scoring by groovescore.app',
  'Score your match at groovescore.app',
];

export class Highlights {
  message: string = $state('');
  private previous: number | undefined;
  private next: number = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  update(score: LiveScore | undefined): void {
    // Joining or reconnecting establishes a baseline, not a scoring event.
    const before: number | undefined = this.previous;
    if (!score) {
      this.previous = undefined;
      return;
    }
    this.previous = Math.max(score.players[0].points, score.players[1].points);
    if (score.respot_black) {
      this.clear();
      return;
    }
    if (score.frame_winner !== null || score.match_winner !== null || performance.now() < this.next)
      return;
    if (before !== undefined && before < promotion_points && this.previous >= promotion_points)
      this.show(promotions[Math.floor(Math.random() * promotions.length)]);
  }

  private show(message: string): void {
    this.message = message;
    this.next = performance.now() + duration + cooldown;
    this.timer = setTimeout(() => this.clear(), duration);
  }

  clear(): void {
    clearTimeout(this.timer);
    this.message = '';
  }
}
