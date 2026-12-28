.. SPDX-License-Identifier: AGPL-3.0-or-later
.. SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

Testing
========

Vitest runs in Node using the project's Vite and Svelte configuration.
Run the suite, a single file or watch mode respectively::

   npm test
   npm test -- src/lib/State.test.ts
   npm run test:watch

For a bug fix, first reproduce the failure in the nearest ``*.test.ts``
file. Test the scoring rule through ``State`` and the user-visible sequence
through ``Game`` when history or persistence matters.

For example, to test undo persistence, pot a red and a black, undo, then
load the save into a fresh ``Game``. Expect one point and an available redo.
Playing another shot before reloading would mask a missing save on undo.

Save compatibility
------------------

* ``beforeEach(setup_storage)`` gives each test isolated in-memory storage.
  ``new_options()`` fixes the first player to break. Both helpers live in
  ``src/lib/test-utils.ts``.
* Keep released saves in ``tests/fixtures/``. Generate fixtures with the
  release's own writer, not the current one: a round trip through today's
  writer and reader can hide a compatibility break.
* Test malformed data at the :doc:`save-format` boundary and exercise save
  discovery, retention and recovery through ``SaveGame``.

``npm run check`` catches type errors that Vitest does not. Neither command
renders the UI. Check touch, keyboard and layout changes in a browser.
