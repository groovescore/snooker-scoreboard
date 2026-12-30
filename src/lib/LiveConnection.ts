// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { parse_live_message, setup_message, type LiveMessage, type LiveSetup } from './live-protocol.ts';

// Connection status is separate from the state of the subscribed session.
export type LiveStatus =
  | { type: 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'expired' }
  | { type: 'error', reason: string };

export abstract class LiveConnection {
  private socket: WebSocket | undefined;
  private retry_timer: ReturnType<typeof setTimeout> | undefined;
  private delay: number = 1000;
  private current: LiveStatus = { type: 'idle' };

  constructor(private readonly url: string, private readonly changed: (status: LiveStatus) => void) {}

  get status(): LiveStatus {
    return this.current;
  }

  protected abstract setup(): LiveSetup;
  protected abstract receive(message: LiveMessage): void;

  private set_status(status: LiveStatus): void {
    this.current = status;
    this.changed(status);
  }

  protected start(): void {
    this.disconnect();
    this.delay = 1000;
    this.open();
    if (this.socket)
      this.set_status({ type: 'connecting' });
  }

  private open(): void {
    let socket: WebSocket;
    try {
      socket = new WebSocket(this.url);
    } catch {
      this.fail('invalid_endpoint');
      return;
    }
    this.socket = socket;
    socket.onopen = () => {
      if (socket === this.socket)
        this.send(setup_message(this.setup()));
    };
    socket.onmessage = (event: MessageEvent<unknown>) => {
      if (socket !== this.socket)
        return;
      const message: LiveMessage | undefined = parse_live_message(event.data);
      if (!message) {
        this.fail('invalid_message');
      } else if (message.type === 'expired') {
        this.expire();
      } else if (message.type === 'error') {
        if (message.retryable)
          this.retry();
        else
          this.fail(message.reason);
      } else {
        this.receive(message);
      }
    };
    // WebSocket errors also result in a close event. Retry only once.
    socket.onclose = () => {
      if (socket === this.socket)
        this.retry();
    };
  }

  // Only an acknowledgement or a subscriber's first state completes setup.
  protected connected(): void {
    this.delay = 1000;
    this.set_status({ type: 'connected' });
  }

  protected send(raw: string): void {
    if (this.socket?.readyState === WebSocket.OPEN)
      this.socket.send(raw);
  }

  private retry(): void {
    this.disconnect();
    const pause: number = Math.min(30000, this.delay * (0.9 + Math.random() * 0.2));
    this.delay = Math.min(30000, this.delay * 2);
    this.retry_timer = setTimeout(() => this.open(), pause);
    this.set_status({ type: 'reconnecting' });
  }

  private disconnect(): void {
    clearTimeout(this.retry_timer);
    this.retry_timer = undefined;
    // Invalidate event handlers before closing a superseded connection.
    const socket: WebSocket | undefined = this.socket;
    this.socket = undefined;
    socket?.close();
  }

  protected fail(reason: string): void {
    this.disconnect();
    this.set_status({ type: 'error', reason });
  }

  protected expire(): void {
    this.disconnect();
    this.set_status({ type: 'expired' });
  }

  close(): void {
    this.disconnect();
    this.set_status({ type: 'idle' });
  }
}
