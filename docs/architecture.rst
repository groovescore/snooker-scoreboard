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

* **Application preferences** such as fullscreen apply across games. Store
  them separately from saves.
* **Game options** such as match length are fixed at game creation. Copy
  them from the mutable setup screen into ``GameOptions``. All snapshots of
  a game share that frozen object.
* **Game state** changes during play. Anything undo must restore belongs in
  a ``State`` or ``Player`` snapshot.

For example, the setup screen can request a random first break-off. Store
its outcome in the :doc:`game-state`; never draw again on reload.
