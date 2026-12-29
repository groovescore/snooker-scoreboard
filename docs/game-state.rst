.. SPDX-License-Identifier: AGPL-3.0-or-later
.. SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

Game state
==========

One action, one snapshot
------------------------

``Game.state`` selects a complete ``State`` from the undo stack. A single
pot can end a turn, frame and match. Undo must reverse all of those effects
together. Copy mutable data, including each player's break arrays, rather
than sharing it across snapshots.

**Start game** saves the initial position before the first shot. Scoring,
editing, frame changes, undo and redo save the full history and cursor.
If a write fails, play continues and
the scoreboard shows **Game not saved**. The next successful write includes
the missed actions. See :doc:`save-format`.

Balls and breaks
----------------

``_num_balls`` counts reds and colors. Above six, the excess is the number
of reds. At six or fewer, the count identifies the remaining colors in
clearance order.

The count alone cannot distinguish the two positions with six colors left:

* After the last red, ``red`` is true. Any color is on and will be
  re-spotted. Up to 34 points remain.
* Once that opportunity ends, yellow is on. The clearance is worth 27.

A free ball scores the value of the ball on without reducing the count.
Break arrays record pots as positive values and fouls as negative values.
Only pots count towards a break; penalty points go to the opponent.

Frame boundaries
----------------

A tied final black puts one black back on the table. While
``awaiting_player_selection`` is true, neither player is active. Selecting
who plays first is an undoable action, not a shot. ``respot_black`` stays
true through turn changes until the frame ends.

Starting another frame
alternates the break-off independently of who played last. Reset frame
scores, breaks and timers, but retain match statistics and frame wins.

``GameOptions.num_frames`` is the match length; ``State.num_frames`` counts
completed frames. In continuous play the former is zero.
