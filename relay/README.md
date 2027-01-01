<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org> -->

# Groovescore Relay

Groovescore Relay is a WebSocket server that forwards live snooker scores
from a Groovescore scoreboard to spectators and streaming overlays.

## Run locally

From `relay/`, using Python 3.13 or newer:

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -e .
python -m unittest discover -s tests
python -m grooverelay
```

The relay listens on `ws://127.0.0.1:8765`. By default it accepts
publishers without an `Origin` header, such as the Python test client.
To publish from a browser instead, start it with the scoreboard's origin:

```sh
GROOVERELAY_PUBLISHER_ORIGINS=http://localhost:5173 python -m grooverelay
```

See [local development](https://groovescore.app/guide/developers/#local-sharing)
for running the scoreboard and viewer together.

## Try the test clients

With the default relay running, open two more terminals in `relay/`
and activate `.venv` in each. Run `python tools/publisher.py` in one,
then `python tools/subscriber.py ABC123` in the other, replacing `ABC123`
with the code printed by the publisher. Press Ctrl-C in the publisher
to stop sharing. The subscriber should report `stopped` and keep listening.

See the [relay guide](https://groovescore.app/guide/developers/relay.html)
for self-hosting, resource limits and the subscriber protocol.
