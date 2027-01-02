.. SPDX-License-Identifier: AGPL-3.0-or-later
.. SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

Scoreboard
==========

|dev|

Groovescore follows the standard scoring rules of snooker. This guide
assumes you're familiar with the basics and focuses on what the
scoreboard does automatically, what it leaves to you, and how to
correct mistakes.

Starting a game
---------------

Player names must be distinct, ignoring differences in capitalisation.

With **Continuous play**, you can play as many frames as you like.
Groovescore keeps track of frames won and match statistics without
declaring a match winner.

Player names, the number of reds and the match length cannot be changed
once the game has started.

By default, Groovescore remembers player names so you can select them
from the dropdown list in future games. You can manage these names in
**Settings**. Turning off **Remember player names** doesn't delete
previously remembered names or affect saved games.

To continue a previous game, see `Saved games`_.

You can share the live score with spectators or display it in a video
stream. See :doc:`live/index`.

Scoring
-------

Recording a foul switches the turn to the opponent. If the player who
fouled is asked to play again, use **End turn** to switch back. This
counts as a shot for the opponent in the statistics.

If one or more reds are potted on a foul, adjust the ball count separately.

After a foul, use **Pot free ball** in the menu to record a free ball
pot. The scoreboard determines its value from the ball on. If you
record a free ball as a regular pot of the ball on, increase the ball
count by one to match the table.

You can use **End frame** in the menu whenever the scores differ. The
frame is awarded to the player in the lead.

With only the black remaining and a lead of more than seven points,
the scoreboard ends the frame automatically when the turn ends.

For a respotted black, select who plays first. This doesn't affect the
break-off order in subsequent frames.

Corrections
-----------

Undo works across frame boundaries and even after the match has ended.
Saved games retain both undo and redo history.

**Changing the game after an undo clears the entire redo history.**
For example, if you undo three shots and correct a player's score,
you can no longer redo any of those shots. You can still undo the
correction and any earlier actions.

To correct a shot and its effect on the break and pot statistics, undo
it and record the correct shot.

Use **Edit score** in the menu to adjust a player's points or the ball
count. Editing a player's points directly is intended for exceptional
situations. It changes only the score, not the break or pot statistics.

Adjusting the ball count changes the points remaining without changing
the score. Removing balls takes reds off first, then colours in clearance
order. Adding balls reverses that order.

Saved games
-----------

Groovescore automatically saves the game in your browser when you start
it and after each change, including undo and redo.

When you reopen the scoreboard, **Resume game** is available if
a game was saved in the last six hours. Older games are still available
under **Saved games**.

Lowering **Keep saved games** doesn't immediately delete games. The
limit takes effect when you start a new game. The new game counts
towards the limit, and the least recently modified games go first.

Problems saving or loading games
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

In the rare event that **Game not saved** appears, you can keep scoring.
The scoreboard tries to save again on the next change. **Resume game**
keeps your unsaved progress.

**Until the game is saved, avoid loading a saved game, starting a new
one, or closing or reloading the page. If you do, you'll lose your
unsaved progress.**

**Incomplete history** means Groovescore recovered the current position
but couldn't restore all of the undo or redo history.

**Needs newer app** means the game was saved in a newer format. Try
reloading the scoreboard to get the latest release. If you have used
the development version, see :ref:`development-version` for information
about saved game compatibility. The saved game is preserved.

Timing and statistics
---------------------

The frame clock starts with the first recorded shot. Closing the
scoreboard doesn't pause it.

Using **End turn** counts as a shot. A foul ends the turn automatically
and counts as a single shot.

Average shot time is calculated separately for each player in the
current frame. The first shot of the frame counts but takes zero seconds.
After that, the time between recorded shots is charged to the player
taking the next shot, including any delays in play. Manual corrections
don't count as shots or reset the shot timer.

**Time since last pot** carries over from one frame to the next.

Spoken referee announcements
----------------------------

You can enable spoken referee announcements in **Settings** under **Audio**.

Available voices and whether they work offline depend on your browser
and device. If the selected voice becomes unavailable, Groovescore
doesn't substitute another voice.

Groovescore delays announcements by 1.5 seconds so you can undo a
mistake before it's announced. Consecutive reds recorded within that
interval produce a single break total.
Undo and redo discard pending announcements without interrupting speech
already in progress. Neither announces the restored score.

Keyboard shortcuts
------------------

* :kbd:`1` to :kbd:`7` — Pot a ball by value.
* :kbd:`8` — Pot a free ball.
* :kbd:`f` then :kbd:`4` to :kbd:`7` within five seconds — Record a foul.
* :kbd:`Space` — End the turn.
* :kbd:`Left` or :kbd:`Right` — Choose who plays the respotted black.
* :kbd:`n` — Start the next frame.
* :kbd:`z` / :kbd:`y` — Undo / redo.
* :kbd:`+` / :kbd:`-` — Add / remove a ball.
* :kbd:`e` / :kbd:`Esc` — Edit the score / return to play.
* :kbd:`m` / :kbd:`s` — Open the menu / show statistics.
