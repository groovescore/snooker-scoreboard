.. SPDX-License-Identifier: AGPL-3.0-or-later
.. SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

Testing
=======

The **Checks** workflow runs application, relay, documentation and
REUSE checks independently on pushes and pull requests.

Application
-----------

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

``npm run check`` catches type errors that Vitest does not. Neither command
renders the UI. Check touch, keyboard and layout changes in a browser.

Save compatibility
~~~~~~~~~~~~~~~~~~

* ``beforeEach(setup_storage)`` gives each test isolated in-memory storage.
  ``new_options()`` fixes the first player to break. Both helpers live in
  ``src/lib/test-utils.ts``.
* Keep released saves in ``tests/fixtures/``. Generate fixtures with the
  release's own writer, not the current one: a round trip through today's
  writer and reader can hide a compatibility break.
* Test malformed data at the :doc:`save-format` boundary and exercise save
  discovery, retention and recovery through ``SaveGame``.

Live score sharing
------------------

Vitest uses mock WebSockets and fake timers to exercise reconnects and
expiry. The Python server tests start their own relay on an ephemeral
loopback port. Neither suite needs a running relay.

From ``relay/``, with the :ref:`relay environment <local-sharing>`
activated, run the tests against the checked-out source::

   python -m pip install -e .
   python -m unittest discover -s tests

For protocol changes, run both suites and try the scoreboard and viewer
together with the :ref:`local relay <local-sharing>`. For example, stop
the relay, change the score and restart it. Check that the viewer catches
up without a new code. Use the same ``GROOVERELAY_SECRET`` for both
runs: the default temporary secret changes on restart.

Documentation and licensing
---------------------------

From the repository root, with the documentation environment activated,
rebuild all pages and treat warnings as errors::

   make html SPHINXOPTS='-E -a -W'

Run ``make reuse`` with the ``reuse`` command on your path (CI installs
``reuse>=5``). REUSE also checks untracked files that Git doesn't ignore.
