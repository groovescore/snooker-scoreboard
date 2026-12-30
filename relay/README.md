<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->

# grooverelay

Prototype of the Groovescore live score relay. It listens on
`ws://127.0.0.1:8765` by default. Keep access restricted until connection,
rate and bandwidth limits are in place.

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
Stop the standalone relay with Ctrl-C or SIGTERM on Unix.

## Try the relay

By default the Python tools connect to loopback without an `Origin` header.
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

### Hosted relay

Use `--url` in both terminals. Use `wss://` outside loopback to protect
publishing credentials. Supply the configured origin on the publisher
only. For example, replacing the host and viewing code as appropriate:

```sh
python tools/publisher.py --url wss://relay.example.org --origin https://groovescore.app
python tools/subscriber.py --url wss://relay.example.org ABC123
```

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

## Service configuration

The relay reads these environment variables at startup:

| Variable | Loopback default | Example for a hosted service |
| --- | --- | --- |
| `GROOVERELAY_HOST` | `127.0.0.1` | `0.0.0.0` |
| `PORT` | `8765` | Supplied by the host |
| `GROOVERELAY_SECRET` | Random per process | Persistent runtime secret |
| `GROOVERELAY_PUBLISHER_ORIGINS` | Only clients without `Origin` | `https://groovescore.app` |

Outside loopback, both the secret and publisher origins are mandatory.
Generate the secret once from at least 32 random bytes and store it in
the host's secret manager. Do not regenerate it on startup or deploy.

Set publisher origins to a comma-separated list of exact HTTP(S) origins,
e.g. `https://groovescore.app,http://localhost:5173`. Do not include paths,
trailing slashes or wildcards. When configured, `create` and `resume`
require a matching `Origin` header, including on loopback. `subscribe`
is independent of this list. Non-browser clients can supply their own
origin, so this check does not authenticate the publisher.

Run a single process behind a TLS-terminating WebSocket proxy. With
`relay/` as the working directory, install with `python -m pip install .`
and start with `python -m grooverelay`. Use a TCP health check; the relay
does not serve an HTTP health endpoint. On SIGTERM it stops accepting
connections and closes existing WebSockets.

Lifecycle logs include relay-wide totals after each change. For example:

```text
Publisher stopped (sessions=2, publishers=1, subscribers=3)
```

Sessions count unexpired reservations held by this process, including
stopped and disconnected sessions. Publishers and subscribers count active
connections, not unique users. Subscribers waiting for a code count even
before a publisher connects. Score updates do not generate log entries.
The relay does not log viewing codes, tokens or scores.
