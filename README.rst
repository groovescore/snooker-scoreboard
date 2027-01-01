.. SPDX-License-Identifier: AGPL-3.0-or-later
.. SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

Groovescore Snooker Scoreboard
==============================

Groovescore is a free and open source snooker scoreboard that runs in
your browser. Keep score, track breaks and review match statistics.
No installation or account required. Once loaded, the scoreboard works
offline.

`Open the scoreboard`_ (latest release) or browse the `documentation`_.

The development version adds optional `live score sharing`_. Spectators
can follow a match in Groovescore Live, and broadcasters can add a
transparent score overlay to a video stream. Sharing requires an internet
connection.

.. _Open the scoreboard: https://groovescore.app/scoreboard/
.. _documentation: https://groovescore.app/guide/
.. _live score sharing: https://groovescore.app/guide/live/

Development
-----------

The scoreboard and Groovescore Live use TypeScript and `Svelte 5`_.
Groovescore Relay is a Python WebSocket server for live score sharing.
See the `developer documentation`_ for local setup, architecture,
testing and self-hosting.

The `development version`_ is built from ``main`` and shares browser
storage with released versions. To protect your saved games and settings,
try it in a separate browser profile or a private window.

.. _Svelte 5: https://svelte.dev/
.. _developer documentation: https://groovescore.app/guide/developers/
.. _development version: https://groovescore.app/guide/developers/#development-version

License
-------

Groovescore is free software, released under the `GNU Affero General
Public License v3.0 or later`_ (AGPL-3.0-or-later).

See the `license overview`_ for what this means in practice,
including commercial use and broadcasting.

.. _license overview: https://groovescore.app/guide/license.html
.. _GNU Affero General Public License v3.0 or later:
  https://spdx.org/licenses/AGPL-3.0-or-later.html

Contact
-------

Use `GitHub Issues`_ for questions, feedback, feature requests and bug
reports. For security or privacy concerns, please `contact us by email`_.

.. _GitHub Issues: https://github.com/groovescore/snooker-scoreboard/issues
.. _contact us by email: mailto:groovescore@groovescore.app

Related projects
----------------

Groovescore grew out of `Piste on Piste`_, a scoreboard for
three-player snooker.

.. _Piste on Piste: https://github.com/groovescore/piste-on-piste
