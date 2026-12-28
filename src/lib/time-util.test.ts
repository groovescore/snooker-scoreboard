// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import { describe, expect, it } from 'vitest';
import { format_date, format_ms, format_time } from './time-util.ts';

describe('saved game timestamps', () => {
  it('numbers months from January through December', () => {
    expect(format_date(new Date(2026, 0, 9).getTime())).toBe('2026-01-09');
    expect(format_date(new Date(2026, 11, 31).getTime())).toBe('2026-12-31');
  });

  it('pads local hours, minutes and seconds', () => {
    expect(format_time(new Date(2026, 0, 9, 8, 5, 3).getTime())).toBe('08:05:03');
  });

  it('leaves unused slots blank', () => {
    expect(format_date(0)).toBe('');
    expect(format_time(0)).toBe('');
  });
});

it('displays elapsed minutes and whole seconds across minute boundaries', () => {
  expect(format_ms(59999)).toBe('00:59');
  expect(format_ms(60000)).toBe('01:00');
  expect(format_ms(3601000)).toBe('60:01');
});
