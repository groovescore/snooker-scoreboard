.. SPDX-License-Identifier: AGPL-3.0-or-later
.. SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

Developers
==========

.. _development-version:

Development version
-------------------

The development version is built from the ``main`` branch and is
intended primarily for developers. Features marked |dev| are not yet
available in the latest release.

.. warning::

   The development version shares browser storage with released
   versions of Groovescore. Using it may make your saved games and
   settings unreadable by any version.

   Saved game compatibility is only guaranteed when upgrading from
   an older release to a newer release. This guarantee does not
   extend to development versions.

   To try the development version without risking your saved games
   and settings, use a separate browser profile or a private browsing
   window.

`Open the development version of the scoreboard`_

.. _Open the development version of the scoreboard: https://groovescore.app/main/scoreboard/

Local development
-----------------

Use Node.js 24 to match CI. From the repository root, install the locked
dependencies and start the Vite development server::

   npm ci
   npm run dev

Run ``make check`` for Svelte and TypeScript diagnostics, ``make test``
for the test suite and ``make build`` for the production build in ``dist/``.

To build this documentation, install Sphinx in a Python virtual environment::

   python3 -m venv .venv
   . .venv/bin/activate
   python -m pip install -r requirements.txt
   make html

Open ``_build/html/index.html``. The Pages workflow publishes this guide
at ``/guide/`` and builds the scoreboard separately:

* ``/scoreboard/`` serves the latest release, or ``main`` if there are
  no tags.
* ``/main/scoreboard/`` serves the development version.
* ``/experimental/<branch>/scoreboard/`` serves other branch builds.

.. toctree::
   :maxdepth: 1
   :hidden:

   architecture
   game-state
   save-format
   testing
