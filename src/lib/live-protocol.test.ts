// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { beforeEach, expect, it } from 'vitest';
import { normalize_code, parse_live_message, setup_message } from './live-protocol.ts';
import { live_score, type LiveScore } from './live-score.ts';
import { State } from './State.ts';
import { new_options, setup_storage } from './test-utils.ts';

beforeEach(setup_storage);

it('normalizes viewing codes like the relay', () => {
  expect(normalize_code('aBcoIl')).toBe('ABC011');
  expect(normalize_code('0pQrvz')).toBe('0PQRVZ');
  for (const invalid of ['ABC12', 'ABC1234', 'ABC12u', 'ABC12ſ', 'ABC12-', ' ABC12'])
    expect(normalize_code(invalid)).toBeUndefined();
});

it('versions each setup message', () => {
  expect(JSON.parse(setup_message({ type: 'create' }))).toEqual({ type: 'create', version: 1 });
  expect(JSON.parse(setup_message({ type: 'resume', token: 'opaque' }))).toEqual({
    type: 'resume', version: 1, token: 'opaque',
  });
  expect(JSON.parse(setup_message({ type: 'subscribe', code: 'ABC123' }))).toEqual({
    type: 'subscribe', version: 1, code: 'ABC123',
  });
});

it('accepts session acknowledgements, state changes and errors', () => {
  for (const message of [
    { type: 'created', code: 'ABC123', expires: 1786406400000, token: 'opaque' },
    { type: 'resumed', code: 'ABC123', expires: 1786406400000 },
    { type: 'error', reason: 'rate_limit', retryable: true },
    ...['waiting', 'ready', 'stopped', 'disconnected', 'expired'].map((type: string) => ({ type })),
  ])
    expect(parse_live_message(JSON.stringify(message))).toStrictEqual(message);
});

it('requires a bounded title and relay expiry in session metadata', () => {
  const info = { type: 'session_info', title: '', expires: 1786406400000 };
  for (const title of ['', '🎱'.repeat(64)]) {
    const raw: string = JSON.stringify({ ...info, title });
    expect(parse_live_message(raw)).toEqual({ ...info, title });
  }
  for (const change of [
    { title: undefined }, { title: 1 }, { title: '🎱'.repeat(65) }, { expires: undefined },
    { expires: 0 }, { expires: 1.5 }, { token: 'opaque' }, { type: 'publisher_info' },
  ])
    expect(parse_live_message(JSON.stringify({ ...info, ...change }))).toBeUndefined();
});

it('requires exactly one time placeholder for timed highlights and none for plain text', () => {
  const plain = { type: 'highlight', text: '🎱'.repeat(64) };
  const timed = { type: 'highlight', text: '{time} since last pot', seconds: 0 };
  for (const valid of [plain, timed, { ...timed, seconds: 999999 }, { ...plain, player: 0 }, { ...timed, player: 1 }])
    expect(parse_live_message(JSON.stringify(valid))).toEqual(valid);
  for (const invalid of [
    { type: 'highlight' }, { ...plain, text: ' ' }, { ...plain, text: 1 }, { ...plain, text: '🎱'.repeat(65) },
    { ...plain, text: '{time}' }, { ...plain, seconds: 1 }, { ...timed, text: '{time}{time}' }, { ...timed, extra: 1 },
    ...[null, false, true, -1, 0.5, '1', 2].map((player: unknown) => ({ ...plain, player })),
    ...[null, true, -1, 0.5, '1', 1000000].map((seconds: unknown) => ({ ...timed, seconds })),
  ])
    expect(parse_live_message(JSON.stringify(invalid))).toBeUndefined();
});

it('rejects malformed or unexpected relay messages', () => {
  for (const raw of [null, new Uint8Array(), '', '{', '[]', 'null', 'true', '"ready"'])
    expect(parse_live_message(raw)).toBeUndefined();
  const invalid: Record<string, unknown>[] = [
    { type: 'unknown' }, { type: 'create' }, { type: 'ready', score: null },
    { type: 'score' }, { type: 'score', score: null },
    { type: 'created', code: 'ABC123', expires: 1 },
    { type: 'created', code: 'ABC123', expires: 1, token: '' },
    { type: 'resumed', code: 'abc123', expires: 1 },
    { type: 'resumed', code: 'ABC123', expires: 1.5 },
    { type: 'resumed', code: 'ABC123', expires: 1, token: 'secret' },
    { type: 'error', reason: 'invalid_token', retryable: 'false' },
  ];
  for (const message of invalid)
    expect(parse_live_message(JSON.stringify(message))).toBeUndefined();
});

it('bounds messages in UTF-8 bytes and player names in Unicode code points', () => {
  const score: LiveScore = live_score(new State(new_options()));
  score.players[0].name = '😀'.repeat(64);
  score.players[0].points = 999999;
  score.break_pots = Array(64).fill(7);
  const raw: string = JSON.stringify({ type: 'score', score });
  const padded: string = raw + ' '.repeat(2048 - new TextEncoder().encode(raw).length);
  expect(parse_live_message(padded)).toStrictEqual({ type: 'score', score });
  expect(parse_live_message(padded + ' ')).toBeUndefined();
});

it('checks the complete score shape without interpreting scoring rules', () => {
  const score: LiveScore = live_score(new State(new_options()));
  const players: LiveScore['players'] = score.players;
  const changes: Record<string, unknown>[] = [
    { players: [players[0]] }, { players: [...players, players[1]] },
    { players: [players[0], { ...players[1], name: 'a'.repeat(65) }] },
    { players: [{ ...players[0], points: 1000000 }, players[1]] },
    { players: [{ ...players[0], pid: 0 }, players[1]] },
    { active: 2 }, { frame_winner: false }, { match_winner: -1 }, { best_of: 1.5 },
    { points_remaining: -1 }, { respot_black: 0 }, { break: undefined }, { extra: null },
    { break_pots: [0] }, { break_pots: [8] }, { break_pots: Array(65).fill(1) },
  ];
  for (const change of changes) {
    const raw: string = JSON.stringify({ type: 'score', score: { ...score, ...change } });
    expect(parse_live_message(raw)).toBeUndefined();
  }
});
