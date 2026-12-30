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

The package lives in `src/grooverelay/`. The protocol tests in `tests/`
run without a WebSocket server.
