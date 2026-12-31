// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import type { LiveScore } from '../lib/live-score.ts';

const duration: number = 10000;
const cooldown: number = 30000;
const tight_margin: number = 16;
const promotion_points: number = 30;
const promotions: string[] = [
  'Snooker scoring by groovescore.app',
  'Score your match at groovescore.app',
];

export class Highlights {
  message: string = $state('');
  player_name: string = $state('');
  private previous: LiveScore | undefined;
  private last_points: LiveScore | undefined;
  private next: number = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  update(score: LiveScore | undefined, enabled: boolean = true): void {
    const before: LiveScore | undefined = this.previous;
    this.previous = score;
    if (!score)
      return;

    const [left, right]: LiveScore['players'] = score.players;
    const last: LiveScore | undefined = this.last_points;
    if ((left.points === 0 && right.points === 0) ||
        (last && (left.frames !== last.players[0].frames || right.frames !== last.players[1].frames)))
      this.last_points = undefined;
    if (score.respot_black) {
      this.clear();
      return;
    }
    // Joining or reconnecting establishes a baseline, not a scoring event.
    if (!before || score.frame_winner !== null || score.match_winner !== null || performance.now() < this.next)
      return;

    if (enabled && before.active !== null && before.active !== score.active && this.show_points(score))
      return;

    // Promotions are independent of the scoring highlight preference.
    if (Math.max(before.players[0].points, before.players[1].points) < promotion_points &&
        Math.max(left.points, right.points) >= promotion_points)
      this.show(promotions[Math.floor(Math.random() * promotions.length)]);
  }

  private show_points(score: LiveScore): boolean {
    if (score.active === null)
      return false;
    const player: LiveScore['players'][number] = score.players[score.active];
    const lead: number = player.points - score.players[1 - score.active].points;
    const difference: number = Math.abs(lead);
    if (!difference || Math.abs(difference - score.points_remaining) >= tight_margin)
      return false;

    // Safety exchanges can change the striker without changing the arithmetic.
    const last: LiveScore | undefined = this.last_points;
    if (last && last.players[0].points === score.players[0].points &&
        last.players[1].points === score.players[1].points && last.points_remaining === score.points_remaining)
      return false;

    this.last_points = score;
    this.show(`${difference} ${lead > 0 ? 'ahead' : 'behind'}, ${score.points_remaining} available`, player.name);
    return true;
  }

  private show(message: string, player_name: string = ''): void {
    this.player_name = player_name;
    this.message = message;
    this.next = performance.now() + duration + cooldown;
    this.timer = setTimeout(() => this.clear(), duration);
  }

  clear(): void {
    clearTimeout(this.timer);
    this.player_name = '';
    this.message = '';
  }
}
