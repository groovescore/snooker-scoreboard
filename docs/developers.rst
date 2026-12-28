.. SPDX-License-Identifier: AGPL-3.0-or-later
.. SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

Developers
==========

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

Open ``_build/html/index.html``. The Pages workflow adds the application
builds and the ``latest.html`` redirect separately.

.. toctree::
   :maxdepth: 1

   architecture
   game-state
   save-format
   testing
