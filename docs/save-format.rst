.. SPDX-License-Identifier: AGPL-3.0-or-later
.. SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

Save format
===========

Each game occupies one JSON value in ``localStorage``, keyed by
``groovescore-game-<uuid>``. Enumerate storage keys to discover games;
there is no separate index. Builds served from different paths on the
same origin share these saves.

Stable header
-------------

Keep these fields at the top level across schema changes. An older build must
be able to list and protect a newer save without interpreting ``game``.

``schema_version``
   Positive integer identifying the payload format. Increment it for
   incompatible changes between tagged releases and retain readers for
   released formats. Intermediate development commits do not establish
   compatibility requirements.
``app_version``
   Package version of the writer, for display only.
``created_at``
   Game creation time in milliseconds since the Unix epoch. Never replace it
   with the last save time or the start of a later frame.
``modified_at``
   Last successful write in milliseconds since the Unix epoch, including
   corrections, undo and redo. Loading does not update it. Use ``created_at``
   when the modification time is missing or invalid, including for legacy
   saves. A clock adjustment can make it earlier than ``created_at``.

Schema 1
--------

The ``game`` object contains:

* ``options``: initial ``num_reds`` (6, 10 or 15) and ``num_frames``
  (zero for continuous play, otherwise an odd number from 1 to 35).
* ``undo_stack``: a nonempty array of complete snapshots, oldest first.
* ``undo_index``: zero-based index of the selected snapshot. Later entries
  are redo history, so the last snapshot need not be the current score.

When a snapshot lacks ``awaiting_player_selection``, default to awaiting
selection only for a respotted black in an unfinished frame. This does not
insert a snapshot or move the cursor.

The field definitions live in ``src/lib/save-format.ts``, ``State.ts`` and
``Player.ts``. When changing a snapshot, update its type, ``snapshot()``,
restoration code and runtime validator together.

Loading and recovery
--------------------

Also list ``groovescore-save-N`` for N from 0 to 2. This legacy array
has no cursor: select the last snapshot. On the next autosave, write the
new format under a fresh UUID. Remove the legacy entry only after a
successful write and only if the original entry is unchanged.

Validate snapshots independently. A later manual correction can change the
red count without recording a pot. Do not validate transitions by replaying
shots.

Reject an invalid current snapshot. Otherwise stop at the first damaged
snapshot in each direction and mark the save **Incomplete history**. For
example, ``A X C D* E X G`` retains ``C D* E`` where ``*`` marks the cursor
and ``X`` marks corruption. Loading alone never rewrites the save.

List saves by ``modified_at``, most recent first. Never overwrite newer
formats or inaccessible saves.

Retention
---------

After a new game's first successful write, keep that game and the most
recently modified readable games up to the ``game_retention`` limit
(3, 10 by default, 25 or ``all``). Remove excess games by deleting their
storage keys, oldest first. Count legacy games like any other readable
save. Exclude newer, corrupt and inaccessible entries from pruning.
Loading, migration and subsequent autosaves do not trigger pruning.
