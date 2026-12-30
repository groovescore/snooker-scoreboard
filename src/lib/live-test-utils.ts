// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { vi } from 'vitest';

// Keep closed sockets available so tests can deliver late events.
export class TestSocket {
  static readonly OPEN: number = 1;
  readonly sent: string[] = [];
  readyState: number = 0;
  onopen: () => void;
  onclose: () => void;
  onmessage: (event: { data: unknown }) => void;

  constructor(readonly url: string) {}

  open(): void {
    this.readyState = TestSocket.OPEN;
    this.onopen();
  }

  send(raw: string): void {
    if (this.readyState !== TestSocket.OPEN)
      throw new Error('Socket not open');
    this.sent.push(raw);
  }

  receive(message: unknown): void {
    this.onmessage({ data: JSON.stringify(message) });
  }

  close(): void {
    this.readyState = 3;
    this.onclose();
  }
}

export function mock_sockets(): TestSocket[] {
  const sockets: TestSocket[] = [];
  vi.stubGlobal('WebSocket', class extends TestSocket {
    constructor(url: string) {
      super(url);
      sockets.push(this);
    }
  });
  return sockets;
}
