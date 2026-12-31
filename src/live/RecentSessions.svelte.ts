// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { normalize_code, valid_title } from '../lib/live-protocol.ts';

const day: number = 24 * 60 * 60 * 1000;

export interface RecentSession {
  code: string;
  viewed: number;
  title?: string;
  expires?: number;
}

function valid_session(value: unknown): value is RecentSession {
  if (typeof value !== 'object' || value === null ||
      !('code' in value) || typeof value.code !== 'string' || normalize_code(value.code) !== value.code ||
      !('viewed' in value) || typeof value.viewed !== 'number' || !Number.isSafeInteger(value.viewed) || value.viewed < 0)
    return false;
  if (!('expires' in value))
    return !('title' in value);
  return typeof value.expires === 'number' && Number.isSafeInteger(value.expires) && value.expires > 0 &&
    'title' in value && valid_title(value.title);
}

export class RecentSessions {
  private readonly key: string;
  entries: RecentSession[] = $state.raw([]);

  constructor(relay: string) {
    this.key = `groovescore-recent-v1:${relay}`;
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(this.key) ?? 'null');
      if (Array.isArray(stored))
        this.entries = stored.filter(valid_session);
    } catch {
      // History is optional, including when browser storage is unavailable.
    }
    this.prune();
  }

  private save(entries: RecentSession[]): void {
    this.entries = entries;
    try {
      localStorage.setItem(this.key, JSON.stringify(entries));
    } catch {
      // Keep history in memory for the rest of this visit.
    }
  }

  remove(session: RecentSession): void {
    this.save(this.entries.filter((item: RecentSession) => item !== session));
  }

  clear(): void {
    this.save([]);
  }

  has_current(code: string): boolean {
    return this.entries.some((item: RecentSession) => item.code === code &&
      (item.expires === undefined || item.expires > Date.now()));
  }

  prune(now: number = Date.now()): void {
    const retained: RecentSession[] = this.entries.filter((item: RecentSession) =>
      (item.expires ?? item.viewed) + day > now);
    if (retained.length !== this.entries.length)
      this.save(retained);
  }

  // Copying an OBS URL does not subscribe. Do not invent an expiry or
  // overwrite metadata for a known session. Codes can be reused after expiry.
  remember(code: string, info?: { title: string, expires: number }): void {
    const viewed: number = Date.now();
    this.prune(viewed);
    const others: RecentSession[] = this.entries.filter((item: RecentSession) =>
      item.code !== code || (item.expires !== undefined && item.expires <= viewed && item.expires !== info?.expires));
    const current: RecentSession | undefined = this.entries.find((item: RecentSession) =>
      item.code === code && item.expires > viewed);
    const session: RecentSession = { code, viewed };
    const details: { title?: string, expires?: number } | undefined = info ?? current;
    if (details) {
      session.title = details.title;
      session.expires = details.expires;
    }
    this.save([session, ...others]);
  }
}
