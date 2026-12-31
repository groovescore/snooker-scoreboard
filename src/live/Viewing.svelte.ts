// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import type { LiveStatus } from '../lib/LiveConnection.ts';
import { LiveSubscriber } from '../lib/LiveSubscriber.ts';
import type { LiveScore } from '../lib/live-score.ts';
import type { LiveHighlight, LiveUpdate } from '../lib/live-protocol.ts';
import type { RecentSessions } from './RecentSessions.svelte.ts';

type SessionInfo = Extract<LiveUpdate, { type: 'session_info' }>;
type SessionState = Exclude<LiveUpdate, SessionInfo>;

// Subscription lifetime is independent of navigation within the viewer.
export class Viewing {
  private readonly subscriber: LiveSubscriber;
  private add_to_history: boolean = false;
  code: string | undefined = $state();
  status: LiveStatus = $state.raw({ type: 'idle' });
  info: SessionInfo | undefined = $state.raw();
  state: SessionState | undefined = $state.raw();
  // Retain the last displayed board, not the live status, across interruptions.
  last: { score: LiveScore, title: string } | undefined = $state.raw();

  constructor(relay: string, private readonly recent?: RecentSessions, highlight?: (message: LiveHighlight) => void) {
    this.subscriber = new LiveSubscriber(relay, (update: LiveUpdate) => {
      if (update.type === 'session_info') {
        this.info = update;
        // A title change or reconnect must not restore a removed entry.
        if (this.add_to_history || this.recent?.has_current(this.code))
          this.recent?.remember(this.code, update);
        this.add_to_history = false;
      } else {
        this.state = update;
      }
      if (this.state?.type === 'score')
        this.last = { score: this.state.score, title: this.info?.title ?? '' };
    }, (status: LiveStatus) => {
      this.status = status;
      if (status.type !== 'connected') {
        this.state = undefined;
        this.info = undefined;
      }
    }, highlight);
  }

  get notice(): string {
    switch (this.status.type) {
      case 'idle': return '';
      case 'connecting': return 'Connecting…';
      case 'reconnecting': return 'Reconnecting…';
      case 'expired': return 'Viewing code expired';
      case 'error': return 'Unable to show score';
      case 'connected':
        switch (this.state?.type) {
          case 'score': return '';
          case 'ready': return 'Waiting for a game…';
          case 'stopped': return 'Sharing stopped';
          case 'disconnected': return 'Scoreboard disconnected';
          default: return 'Waiting for scoreboard…';
        }
    }
  }

  get active(): boolean {
    return this.status.type === 'connecting' || this.status.type === 'connected' ||
      this.status.type === 'reconnecting';
  }

  show(code: string): void {
    if (this.active && this.code === code && this.info) {
      this.recent?.remember(code, this.info);
      return;
    }
    this.add_to_history = !this.recent?.has_current(code);
    if (this.active && this.code === code) {
      return;
    }
    if (this.code !== code)
      this.last = undefined;
    this.code = code;
    this.subscriber.subscribe(code);
  }

  close(): void {
    this.subscriber.close();
    this.code = undefined;
    this.last = undefined;
  }
}
