// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import type { LiveHighlight } from '../lib/live-protocol.ts';
import type { LiveScore } from '../lib/live-score.ts';
import { format_ms } from '../lib/time-util.ts';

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
  private tick_timer: ReturnType<typeof setTimeout> | undefined;

  private available(score: LiveScore | undefined): score is LiveScore {
    return !!score && !score.respot_black && score.frame_winner === null && score.match_winner === null &&
      performance.now() >= this.next;
  }

  from_scoreboard({ text, seconds, player }: LiveHighlight, fits: (message: string, named: boolean) => boolean): void {
    if (!this.available(this.previous))
      return;

    const received: number = performance.now();
    const render = (elapsed: number): string => seconds === undefined ? text :
      text.replace('{time}', format_ms(seconds * 1000 + elapsed));
    // Tabular digits: allow for a wider minute count before going on air.
    const name: string = player === undefined ? '' : this.previous.players[player].name;
    if (!fits(render(duration - 1), name !== ''))
      return;
    this.show(render(0), name);
    if (seconds !== undefined) {
      const tick = (): void => {
        const elapsed: number = performance.now() - received;
        if (elapsed >= duration)
          return;
        this.message = render(elapsed);
        this.tick_timer = setTimeout(tick, 1000 - elapsed % 1000);
      };
      this.tick_timer = setTimeout(tick, 1000 - (performance.now() - received));
    }
  }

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
    if (!before || !this.available(score))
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
    clearTimeout(this.tick_timer);
    this.player_name = '';
    this.message = '';
  }
}
