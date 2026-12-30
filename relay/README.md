<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->

# grooverelay

Local prototype of the Groovescore live score relay. It accepts WebSocket
connections on `ws://127.0.0.1:8765` only. Do not expose it publicly.

## Development

From this directory, using Python 3.13 or newer:

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -e .
python -m unittest discover -s tests
python -m grooverelay
```

The server tests start their own relay on an ephemeral loopback port.
Stop the standalone relay with Ctrl-C.

Use a non-browser client for publishing. The prototype rejects `create`
and `resume` on connections with an `Origin` header. Subscribers can
connect from any origin. This is not a substitute for authentication.

## Sessions

By default the local relay generates a temporary signing secret. To test
recovery across restarts, set `GROOVERELAY_SECRET` once and restart the
relay in the same shell without regenerating the secret:

```sh
export GROOVERELAY_SECRET="$(python -c 'import secrets; print(secrets.token_hex(32))')"
python -m grooverelay
```

The relay authenticates tokens with HMAC-SHA256. Keep the secret private.
A public viewing code alone never authorizes publishing. Sessions expire
24 hours after creation, even when idle or resumed after a restart. Scores
are held in memory only while the publisher is connected.
