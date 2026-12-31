// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { LiveConnection, type LiveStatus } from './LiveConnection.ts';
import { normalize_code, type LiveHighlight, type LiveMessage, type LiveSetup, type LiveUpdate } from './live-protocol.ts';

export class LiveSubscriber extends LiveConnection {
  private code: string;

  constructor(url: string, private readonly update: (message: LiveUpdate) => void,
              changed: (status: LiveStatus) => void, private readonly highlight?: (message: LiveHighlight) => void) {
    super(url, changed);
  }

  subscribe(input: string): void {
    const code: string | undefined = normalize_code(input);
    if (!code) {
      this.fail('invalid_code');
      return;
    }
    this.code = code;
    this.start();
  }

  protected setup(): LiveSetup {
    return { type: 'subscribe', code: this.code };
  }

  protected receive(message: LiveMessage): void {
    switch (message.type) {
      case 'highlight':
        if (this.status.type === 'connected')
          this.highlight?.(message);
        break;
      case 'session_info':
      case 'waiting':
      case 'ready':
      case 'score':
      case 'stopped':
      case 'disconnected':
        if (this.status.type !== 'connected')
          this.connected();
        if (this.status.type === 'connected')
          this.update(message);
        break;
      default:
        this.fail('invalid_message');
    }
  }
}
