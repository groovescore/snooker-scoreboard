// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { LiveConnection, type LiveStatus } from './LiveConnection.ts';
import type { Game } from './Game.svelte.ts';
import type { Player } from './Player.ts';
import { shot_highlight, time_highlight, type Counts } from './live-highlights.ts';
import { is_live_session, valid_message, valid_title, type LiveHighlight, type LiveMessage,
         type LiveSession, type LiveSetup } from './live-protocol.ts';
import { live_score } from './live-score.ts';
import type { State } from './State.ts';

export class LivePublisher extends LiveConnection {
  private readonly key: string;
  private session: LiveSession | undefined;
  private expiry_timer: ReturnType<typeof setTimeout> | undefined;
  private latest: string | undefined;
  private title: string = '';
  private counts: Counts[] | undefined;
  private last_tick: number = 0;

  constructor(url: string, saveprefix: string, changed: (status: LiveStatus) => void) {
    super(url, changed);
    // Never present a publishing credential to a different relay.
    this.key = `${saveprefix}-live-v1:${url}`;
  }

  get enabled(): boolean {
    return this.status.type === 'connecting' || this.status.type === 'connected' ||
      this.status.type === 'reconnecting';
  }

  get code(): string | undefined {
    return this.session?.code;
  }

  get expires(): number | undefined {
    return this.session?.expires;
  }

  // Call once on startup. A reload must never create a new session or
  // restore a score from storage. Wait for the application to supply it.
  restore(): void {
    let saved: unknown;
    try {
      saved = JSON.parse(localStorage.getItem(this.key) ?? 'null');
    } catch {
      return;
    }
    if (typeof saved !== 'object' || saved === null ||
        !('enabled' in saved) || typeof saved.enabled !== 'boolean' ||
        !('session' in saved) || !is_live_session(saved.session) || saved.session.expires <= Date.now())
      return;

    this.session = saved.session;
    this.schedule_expiry();
    if (this.session && saved.enabled)
      this.start();
  }

  private save(enabled: boolean): void {
    try {
      if (this.session)
        localStorage.setItem(this.key, JSON.stringify({ enabled, session: this.session }));
      else
        localStorage.removeItem(this.key);
    } catch {
      // Storage may be unavailable. Keep the session in memory for reconnects.
    }
  }

  private forget_session(): void {
    clearTimeout(this.expiry_timer);
    this.session = undefined;
  }

  enable(new_code: boolean = false): void {
    if (this.enabled && !new_code)
      return;
    if (new_code || (this.session && this.session.expires <= Date.now())) {
      this.stop();
      this.forget_session();
    }
    this.save(true);
    this.start();
  }

  private stop(): void {
    if (this.status.type === 'connected')
      this.send(JSON.stringify({ type: 'stop' }));
  }

  disable(): void {
    this.stop();
    this.save(false);
    super.close();
  }

  // Release resources on teardown without changing the saved sharing intent.
  override close(): void {
    clearTimeout(this.expiry_timer);
    super.close();
  }

  private schedule_expiry(): void {
    clearTimeout(this.expiry_timer);
    if (!this.session)
      return;
    const remaining: number = this.session.expires - Date.now();
    if (remaining <= 0)
      this.expire();
    else
      this.expiry_timer = setTimeout(() => this.schedule_expiry(), Math.min(remaining, 86400000));
  }

  protected override expire(): void {
    this.forget_session();
    this.save(false);
    super.expire();
  }

  protected override fail(reason: string): void {
    if (reason === 'invalid_token' || reason === 'code_collision')
      this.forget_session();
    this.save(false);
    super.fail(reason);
  }

  protected setup(): LiveSetup {
    return this.session ? { type: 'resume', token: this.session.token } : { type: 'create' };
  }

  protected receive(message: LiveMessage): void {
    if (this.status.type === 'connected') {
      this.fail('invalid_message');
      return;
    }
    if (message.type === 'created' && !this.session) {
      this.session = { code: message.code, expires: message.expires, token: message.token };
    } else if (message.type === 'resumed' && this.session) {
      this.session = { code: message.code, expires: message.expires, token: this.session.token };
    } else {
      this.fail('invalid_message');
      return;
    }
    this.schedule_expiry();
    if (!this.session)
      return;
    this.save(true);
    // A resumed relay may have lost the title or still have an older one.
    this.send_info();
    if (this.latest)
      this.send(this.latest);
    this.last_tick = Date.now();
    this.connected();
  }

  private send_info(): void {
    this.send(JSON.stringify({ type: 'publisher_info', title: this.title }));
  }

  set_title(title: string): boolean {
    if (!valid_title(title))
      return false;
    if (title !== this.title) {
      this.title = title;
      if (this.status.type === 'connected')
        this.send_info();
    }
    return true;
  }

  // Unlike scores, highlights are never saved for a reconnect.
  private highlight(message: LiveHighlight | undefined): void {
    if (message && valid_message(message))
      this.send(JSON.stringify(message));
  }

  tick(game: Game): void {
    if (this.status.type !== 'connected')
      return;
    const now: number = Date.now();
    this.highlight(time_highlight(game, this.last_tick, now));
    this.last_tick = now;
  }

  // Force a snapshot on start, load or resume even if the score is unchanged.
  update(state: State, force: boolean = false): void {
    const message: string = JSON.stringify({ type: 'score', score: live_score(state) });
    if (force || message !== this.latest) {
      this.latest = message;
      if (this.status.type === 'connected')
        this.send(message);
    }

    const players: Player[] = state.get_players();
    if (force || !this.counts)
      this.last_tick = Date.now();
    else if (this.status.type === 'connected' && state.can_end_turn() && !state.respot_black)
      this.highlight(shot_highlight(players, this.counts));
    this.counts = players.map((player: Player) => ({ balls: player.game_balls, shots: player.frame_shots }));
  }
}
