// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Game } from './Game.svelte.ts';
import type { Options } from './Options.svelte.ts';
import { Referee } from './Referee.ts';
import { SaveGame } from './SaveGame.svelte.ts';
import { new_options, setup_storage } from './test-utils.ts';

beforeEach(setup_storage);
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function setup(num_frames: number = 0) {
  const calls: string[] = [];
  const referee: Referee = new Referee('test', (_id: string, text: string, done: () => void) => {
    calls.push(text);
    done();
  });
  const game: Game = new Game(referee);
  new SaveGame('test');
  const options: Options = new_options();
  options.num_frames = num_frames;
  game.new_game(options, 10);
  return { calls, game, referee };
}

it('announces the frame and running break, then the break and penalty in order', () => {
  const { game, calls } = setup();
  game.edit_points(0, 10);
  game.pot_ball(1);
  game.pot_ball(4);
  game.commit_foul(4);
  game.commit_foul(5);
  game.end_turn();
  vi.advanceTimersByTime(1499);
  expect(calls).toEqual([]);
  vi.runAllTimers();
  expect(calls).toEqual(['Frame 1. Player 1 to break.', '1.', '5.',
    'Foul. Player 1, 5. Player 2, 4.', 'Foul. Player 1, 5.']);
});

it('restarts the delay for additional reds including a free ball', () => {
  const { game, calls } = setup();
  game.commit_foul(4);
  vi.runAllTimers();
  calls.length = 0;
  game.pot_free_ball();
  vi.advanceTimersByTime(1000);
  game.pot_ball(1);
  vi.advanceTimersByTime(1000);
  game.pot_ball(1);
  vi.advanceTimersByTime(1499);
  expect(calls).toEqual([]);
  vi.advanceTimersByTime(1);
  expect(calls).toEqual(['3.']);
  game.pot_ball(7);
  game.end_turn();
  vi.runAllTimers();
  expect(calls).toEqual(['3.', '10.', 'Player 2, 10.']);
});

it('keeps history navigation silent but announces a repeated pot on a new branch', () => {
  const { game, calls } = setup();
  game.pot_ball(1);
  game.undo();
  game.redo();
  vi.runAllTimers();
  expect(calls).toEqual([]);
  game.undo();
  game.pot_ball(1);
  vi.runAllTimers();
  game.undo();
  game.pot_ball(1);
  vi.runAllTimers();
  expect(calls).toEqual(['1.', '1.']);
});

it('flushes pending calls on load, replacement and disabling the voice', () => {
  const { game, calls, referee } = setup();
  expect(game.load(game.active_key)).toBe(true);
  vi.runAllTimers();
  expect(calls).toEqual([]);
  game.pot_ball(1);
  game.new_game(new_options(), 10);
  vi.runAllTimers();
  game.pot_ball(1);
  referee.set_voice('');
  game.pot_ball(7);
  vi.runAllTimers();
  expect(calls).toEqual(['Frame 1. Player 1 to break.']);
});

it('waits for playback to finish even after undo, without delaying an eligible call again', () => {
  const play = vi.fn((_id: string, _text: string, _done: () => void) => {});
  const referee: Referee = new Referee('test', play);
  const game: Game = new Game(referee);
  game.new_game(new_options(), 10);
  expect(referee.busy).toBe(true);
  vi.advanceTimersByTime(1500);
  game.pot_ball(1);
  game.undo();
  game.pot_ball(1);
  vi.advanceTimersByTime(2000);
  expect(play).toHaveBeenCalledTimes(1);
  play.mock.calls[0][2]();
  vi.advanceTimersByTime(0);
  expect(play.mock.calls[1][1]).toBe('1.');
  expect(referee.busy).toBe(true);
  play.mock.calls[1][2]();
  expect(referee.busy).toBe(false);
});

it('announces a concession, winner and next frame separately', () => {
  const { game, calls } = setup();
  game.pot_ball(1);
  game.end_frame();
  game.new_frame();
  vi.runAllTimers();
  expect(calls.slice(1)).toEqual(['1.', 'Frame conceded.', 'Frame to Player 1.', 'Frame 2. Player 2 to break.']);
});

it('combines the frame and match calls only when the match is won', () => {
  const { game, calls } = setup(3);
  for (let frame: number = 1; frame <= 2; frame++) {
    if (frame === 2)
      game.new_frame();
    game.edit_points(1, 10);
    game.end_frame();
  }
  vi.runAllTimers();
  expect(calls).toEqual([
    'Frame 1. Player 1 to break.', 'Frame conceded.', 'Frame to Player 2.',
    'Frame 2. Player 2 to break.', 'Frame conceded.', 'Frame, and match, to Player 2.',
  ]);
});

it('calls only the completed break on the final black and waits for a winner after a tie', () => {
  const { game, calls } = setup();
  while (game.state.num_balls(0) > 1)
    game.minus_balls();
  game.edit_points(1, 7);
  game.pot_ball(7);
  game.select_player(1);
  game.pot_ball(7);
  vi.runAllTimers();
  expect(calls.slice(1)).toEqual(['Player 1, 7.', 'Player 2, 7.', 'Frame to Player 2.']);
});
