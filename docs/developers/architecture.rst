.. SPDX-License-Identifier: AGPL-3.0-or-later
.. SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

Architecture
============

The scoreboard (``src/App.svelte``) and Groovescore Live
(``src/live/Viewer.svelte``) are separate Svelte applications. They
share navigation, UI components and the live score protocol in
``src/lib/``. Only the scoreboard applies scoring rules and saves games.

Adding a scoring action
-----------------------

1. Implement the rule and its ``can_*`` predicate in ``State.ts``. Keep
   player-specific scoring and statistics in ``Player.ts``. Neither class
   needs Svelte or browser storage.
2. Add a method to ``Game.svelte.ts``. Call ``_push()`` **before** changing
   state, apply the action to the new snapshot, then call ``save()``.
3. Use the same predicate in the scoring controls and in the keyboard
   handler in ``App.svelte``. Reject invalid actions before pushing a
   snapshot: even a no-op would discard the redo branch.

The UI observes the history and its cursor through Svelte runes. Mutating a
player directly from a component bypasses undo and autosave.

Where settings belong
---------------------

* **Application preferences** such as fullscreen apply across games.
  ``Settings.ts`` stores them in ``groovescore-settings`` with its own
  ``schema_version`` (currently 1). Validate each preference independently,
  preserve unknown fields on update and never overwrite a newer schema.
  Only if the key is absent, read ``groovescore-fullscreen``. Write the new
  format on the next settings change and leave the legacy key untouched.
* **Remembered player names** are independent of saved games. When
  remembering is enabled, ``PlayerNames.ts`` reads ``groovescore-players``
  (schema 1). ``recent`` holds the last setup names in player order and
  ``players`` holds the alphabetical history, ignoring case for duplicates
  and keeping the latest spelling. Only when the key is absent, use
  ``groovescore-names`` for both lists. Starting a new game updates the
  history and removes the legacy key only after successfully writing the
  migrated names. Loading a game does not update player history.
  Disabling remembering hides the history without deleting it. **Forget all
  player names** removes both name keys, not names in saved matches.
* **Game options** such as match length are fixed at game creation. Copy
  them from the mutable setup screen into ``GameOptions``. All snapshots of
  a game share that frozen object.
* **Game state** changes during play. Anything undo must restore belongs in
  a ``State`` or ``Player`` snapshot.

For example, the setup screen can request a random first break-off. Store
its outcome in the :doc:`game-state`; never draw again on reload.

Live score sharing
------------------

The scoreboard publishes the current score, not a sequence of scoring
actions. ``App.svelte`` observes ``Game.state`` independently
of autosave, so undo, redo and corrections reach viewers even if a
save fails. Keep network activity out of the scoring and save paths.

``live_score()`` in ``live-score.ts`` selects the fields viewers can
see. Never send a saved game or the full undo history. When changing
the wire format, update the validators in both ``live-protocol.ts``
and ``relay/src/grooverelay/protocol.py``.

A sharing session can span several games. The scoreboard stores the
publishing token separately from saved games, keyed by relay URL.
Only the public viewing code goes in the viewing link.

After reconnecting, the scoreboard resends the title and latest score.
The relay forwards them to subscribers over WebSockets. Highlights are
transient: viewers that miss one don't receive it on reconnect.

The spectator display and streaming overlay use the same subscription
logic. The overlay reads its settings from the URL, not browser storage,
so a browser source doesn't depend on the viewer's local preferences.
