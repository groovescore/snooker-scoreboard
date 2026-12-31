// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import type { LiveScore } from './live-score.ts';

const version: number = 1;
const max_bytes: number = 2048;
export const max_title_length: number = 64;

export type LiveSession = { code: string, expires: number, token: string };

export type LiveSetup =
  | { type: 'create' }
  | { type: 'resume', token: string }
  | { type: 'subscribe', code: string };

export type LiveUpdate =
  | { type: 'session_info', title: string, expires: number }
  | { type: 'waiting' | 'ready' | 'stopped' | 'disconnected' }
  | { type: 'score', score: LiveScore };

export type LiveHighlight = { type: 'highlight', text: string, seconds?: number, player?: 0 | 1 };

export type LiveMessage = LiveUpdate | LiveHighlight
  | ({ type: 'created' } & LiveSession)
  | { type: 'resumed', code: string, expires: number }
  | { type: 'expired' }
  | { type: 'error', reason: string, retryable: boolean };

export function normalize_code(input: string): string | undefined {
  // Reject non-ASCII input before folding case (e.g. ſ becomes S).
  if (!/^[0-9A-Za-z]{6}$/.test(input))
    return undefined;
  const code: string = input.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1');
  return code.includes('U') ? undefined : code;
}

export function setup_message(setup: LiveSetup): string {
  return JSON.stringify({ ...setup, version });
}

function fields<K extends string>(value: unknown, ...keys: K[]): value is Record<K, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return false;
  const actual: string[] = Object.keys(value);
  return actual.length === keys.length && keys.every((key: string) => actual.includes(key));
}

function total(value: unknown): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 999999;
}

function index(value: unknown): boolean {
  return value === null || value === 0 || value === 1;
}

function player(value: unknown): boolean {
  return fields(value, 'name', 'points', 'frames') &&
    typeof value.name === 'string' && [...value.name].length <= 64 &&
    total(value.points) && total(value.frames);
}

function valid_score(value: unknown): value is LiveScore {
  return fields(value, 'players', 'best_of', 'active', 'frame_winner', 'match_winner',
    'points_remaining', 'respot_black', 'break', 'break_pots') &&
    Array.isArray(value.players) && value.players.length === 2 && value.players.every(player) &&
    total(value.best_of) && total(value.points_remaining) && total(value.break) &&
    index(value.active) && index(value.frame_winner) && index(value.match_winner) &&
    typeof value.respot_black === 'boolean' &&
    Array.isArray(value.break_pots) && value.break_pots.length <= 64 &&
    value.break_pots.every((pot: unknown) =>
      typeof pot === 'number' && Number.isInteger(pot) && pot >= 1 && pot <= 7);
}

export function valid_title(title: unknown): title is string {
  return typeof title === 'string' && [...title].length <= max_title_length;
}

function valid_expiry(expires: unknown): boolean {
  return typeof expires === 'number' && Number.isSafeInteger(expires) && expires > 0;
}

function valid_details(code: unknown, expires: unknown): boolean {
  return typeof code === 'string' && normalize_code(code) === code && valid_expiry(expires);
}

function valid_credentials(value: Record<'code' | 'expires' | 'token', unknown>): boolean {
  return valid_details(value.code, value.expires) && typeof value.token === 'string' &&
    value.token.length > 0 && value.token.length <= max_bytes;
}

export function is_live_session(value: unknown): value is LiveSession {
  return fields(value, 'code', 'expires', 'token') && valid_credentials(value);
}

export function valid_message(value: unknown): value is LiveMessage {
  if (typeof value !== 'object' || value === null || !('type' in value))
    return false;

  switch (value.type) {
    case 'created':
      return fields(value, 'type', 'code', 'expires', 'token') && valid_credentials(value);
    case 'resumed':
      return fields(value, 'type', 'code', 'expires') && valid_details(value.code, value.expires);
    case 'error':
      return fields(value, 'type', 'reason', 'retryable') &&
        typeof value.reason === 'string' && typeof value.retryable === 'boolean';
    case 'highlight': {
      if (!('text' in value) || typeof value.text !== 'string' || !value.text.trim() || [...value.text].length > 64)
        return false;
      const keys: string[] = ['type', 'text'];
      if ('player' in value) {
        if (value.player !== 0 && value.player !== 1)
          return false;
        keys.push('player');
      }
      if ('seconds' in value)
        return fields(value, ...keys, 'seconds') && total(value.seconds) && value.text.split('{time}').length === 2;
      return fields(value, ...keys) && !value.text.includes('{time}');
    }
    case 'session_info':
      return fields(value, 'type', 'title', 'expires') && valid_title(value.title) && valid_expiry(value.expires);
    case 'score':
      return fields(value, 'type', 'score') && valid_score(value.score);
    case 'waiting':
    case 'ready':
    case 'stopped':
    case 'disconnected':
    case 'expired':
      return fields(value, 'type');
    default:
      return false;
  }
}

export function parse_live_message(raw: unknown): LiveMessage | undefined {
  if (typeof raw !== 'string' || raw.length > max_bytes || new TextEncoder().encode(raw).length > max_bytes)
    return undefined;

  try {
    const value: unknown = JSON.parse(raw);
    return valid_message(value) ? value : undefined;
  } catch {
    return undefined;
  }
}
