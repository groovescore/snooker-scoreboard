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

Open the development version of the `scoreboard`_ or `Groovescore Live`_.

.. _scoreboard: https://groovescore.app/main/scoreboard/
.. _Groovescore Live: https://groovescore.app/main/live/

Local development
-----------------

Use Node.js 24 to match CI. From the repository root, install the locked
dependencies and start the Vite development server::

   npm ci
   npm run dev

Vite serves the scoreboard at ``/`` and Groovescore Live at ``/live/``.
The scoreboard works without a relay.

Run ``make check`` for Svelte and TypeScript diagnostics, ``make test``
for the frontend tests and ``make build`` for the production build in
``dist/``.

.. _local-sharing:

Live score sharing
~~~~~~~~~~~~~~~~~~

To try sharing on one computer, start the relay in a second terminal
from the repository root using Python 3.13 or newer::

   cd relay
   python3 -m venv .venv
   . .venv/bin/activate
   python -m pip install -e .
   GROOVERELAY_PUBLISHER_ORIGINS=http://localhost:5173 python -m grooverelay

Use the exact origin you open in the browser, including the port.
For example, ``http://127.0.0.1:5173`` and ``http://localhost:5173``
are different origins. Without an explicit origin the local relay
accepts publishers such as the Python test client, but not browsers.

Turn on sharing in the scoreboard and open the viewing link in another
tab. Both applications connect to ``ws://127.0.0.1:8765`` in development.
Production builds use the hosted relay, even under ``vite preview``.
See :doc:`relay` to run your own service or write a custom viewer.

Documentation
~~~~~~~~~~~~~

To build this documentation, install Sphinx in a Python virtual environment
from the repository root::

   python3 -m venv .venv
   . .venv/bin/activate
   python -m pip install -r requirements.txt
   make html

Open ``_build/html/index.html``. The Pages workflow publishes this guide
at ``/guide/`` and builds the applications separately:

* ``/scoreboard/`` serves the latest release, or ``main`` if there are
  no tags.
* ``/main/scoreboard/`` serves the development version.
* ``/experimental/<branch>/scoreboard/`` serves other branch builds.

Builds that include Groovescore Live serve it at ``live/`` alongside
``scoreboard/``.

.. toctree::
   :maxdepth: 1
   :hidden:

   architecture
   game-state
   save-format
   relay
   testing
