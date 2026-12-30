// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import type { LiveStatus } from './LiveConnection.ts';
import { LivePublisher } from './LivePublisher.ts';

// Keep the publisher alive across games and expose its changes to Svelte.
export class LiveSharing {
  readonly publisher: LivePublisher;
  status: LiveStatus = $state.raw({ type: 'idle' });
  enabled: boolean = $state(false);
  code: string | undefined = $state();
  expires: number | undefined = $state();

  constructor(url: string, saveprefix: string) {
    this.publisher = new LivePublisher(url, saveprefix, () => this.sync());
  }

  restore(): void {
    this.publisher.restore();
    // Restoring a stopped session doesn't open a connection.
    this.sync();
  }

  private sync(): void {
    const status: LiveStatus = this.publisher.status;
    // A code expiring while sharing is off needs no notification.
    this.status = status.type === 'expired' && !this.enabled ? { type: 'idle' } : status;
    this.enabled = this.publisher.enabled;
    this.code = this.publisher.code;
    this.expires = this.publisher.expires;
  }

  get label(): string {
    switch (this.status.type) {
      case 'idle': return '';
      case 'connecting': return 'Connecting…';
      case 'connected': return 'Sharing';
      case 'reconnecting': return 'Reconnecting…';
      case 'expired': return 'Code expired';
      case 'error': return 'Sharing failed';
    }
  }
}
