.. SPDX-License-Identifier: AGPL-3.0-or-later
.. SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

Architecture
============

``src/main.ts`` mounts ``App.svelte``. The scoreboard runs entirely in the
browser. The modules below live in ``src/lib/``.

Adding a scoring action
-----------------------

1. Implement the rule and its ``can_*`` predicate in ``State.ts``. Keep
   player-specific scoring and statistics in ``Player.ts``. Neither class
   needs Svelte or browser storage.
2. Add a method to ``Game.svelte.ts``. Call ``_push()`` **before** changing
   state, apply the action to the new snapshot, then call ``save()``.
3. In ``App.svelte``, use the same predicate for buttons and keyboard
   shortcuts. Reject invalid actions before calling ``Game``: pushing a
   snapshot discards the redo branch.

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
