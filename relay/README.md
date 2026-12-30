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

## Try the relay

With the relay running, open two more terminals in `relay/` and activate
`.venv` in each. Start the publisher in one:

```sh
python tools/publisher.py
```

It prints a viewing code and cycles through sample scores every five
seconds. Use `--interval 1` for faster updates. In the other terminal,
subscribe using the printed code in place of `ABC123`:

```sh
python tools/subscriber.py ABC123
```

The subscriber prints the current state immediately and subsequent
updates as they arrive. Press Ctrl-C in the publisher to send `stop`.
The subscriber should print `stopped` and remain connected. Press Ctrl-C
in the subscriber to exit.

To test recovery, start the relay with a stable signing secret as described
below. Restart just the relay while both tools are running. Both retry
automatically. A subscriber that reconnects first sees `waiting` until the
publisher resumes and resends its latest score. The publisher keeps its
token in memory only, so restarting the publisher creates a new session.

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
