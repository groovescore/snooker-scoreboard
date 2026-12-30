<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->

# grooverelay

Standalone Python package for the Groovescore live score relay. The module
currently prints its installed version; it does not yet open a socket.

## Development

From this directory, using Python 3.13 or newer:

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -e .
python -m grooverelay
python -m unittest discover -s tests
```

The package lives in `src/grooverelay/`. The protocol and session tests
in `tests/` run without a WebSocket server.

## Sessions

`SessionStore` requires a private signing secret of at least 32 random
bytes. Keep it stable across restarts so publishers can resume with their
original tokens. The relay authenticates tokens with HMAC-SHA256. A public
viewing code alone never authorizes publishing.

Reservations last 24 hours from creation. The store checks expiry on
lookup and resume; the server must also schedule expiry for idle sessions.
