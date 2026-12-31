// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import type { LiveStatus } from '../lib/LiveConnection.ts';
import { LiveSubscriber } from '../lib/LiveSubscriber.ts';
import type { LiveUpdate } from '../lib/live-protocol.ts';
import type { RecentSessions } from './RecentSessions.svelte.ts';

type SessionInfo = Extract<LiveUpdate, { type: 'session_info' }>;
type SessionState = Exclude<LiveUpdate, SessionInfo>;

// Subscription lifetime is independent of navigation within the viewer.
export class Viewing {
  private readonly subscriber: LiveSubscriber;
  code: string | undefined = $state();
  status: LiveStatus = $state.raw({ type: 'idle' });
  info: SessionInfo | undefined = $state.raw();
  state: SessionState | undefined = $state.raw();

  constructor(relay: string, private readonly recent?: RecentSessions) {
    this.subscriber = new LiveSubscriber(relay, (update: LiveUpdate) => {
      if (update.type === 'session_info') {
        this.info = update;
        this.recent?.remember(this.code, update);
      } else {
        this.state = update;
      }
    }, (status: LiveStatus) => {
      this.status = status;
      if (status.type !== 'connected') {
        this.state = undefined;
        this.info = undefined;
      }
    });
  }

  get active(): boolean {
    return this.status.type === 'connecting' || this.status.type === 'connected' ||
      this.status.type === 'reconnecting';
  }

  show(code: string): void {
    if (this.active && this.code === code) {
      if (this.info)
        this.recent?.remember(code, this.info);
      return;
    }
    this.code = code;
    this.subscriber.subscribe(code);
  }

  close(): void {
    this.subscriber.close();
    this.code = undefined;
  }
}
