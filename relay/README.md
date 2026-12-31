<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->

# grooverelay

Prototype of the Groovescore live score relay. It listens on
`ws://127.0.0.1:8765` by default. Review the [resource limits](#resource-limits)
before exposing it publicly.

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

The subscriber prints the current session information and state, then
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

### Session metadata

After `created` or `resumed`, publishers may send a title and update it
without sending a score. The title is at most 64 Unicode code points.
Omitting the message retains the last title; an empty string clears it.

```json
{"type":"publisher_info","title":"Table 3"}
```

Publishers can send transient highlights to connected subscribers. They
are not replayed on subscription and never replace the cached score. Slow
subscribers may miss highlights. `text` must contain non-whitespace text
and fit in 64 Unicode code points. The literal `{time}` must occur exactly
once with `seconds` (integer 0–999999), and never without it. Viewers count
up locally from receipt. Optional `player` (0 or 1) indexes `players` in
the current score so viewers can display the name separately from `text`.
Invalid highlights follow the usual invalid-message handling.

```json
{"type":"highlight","text":"Frame time {time}","seconds":1800}
{"type":"highlight","player":0,"text":"{time} since last pot","seconds":600}
```

For a known session, subscribers receive `session_info` before the current
state and again when the title changes. `expires` is the original session
expiry in Unix milliseconds. An unknown code gets only `waiting` until a
session is established.

```json
{"type":"session_info","title":"Table 3","expires":1798735320000}
```

The relay retains the title across stops and disconnects until expiry,
but not across restarts. Publishers should resend it after setup.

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

## Resource limits

All limits are optional environment variables. Values must be positive
integers. Invalid values prevent startup; unset variables use the defaults.
The relay logs the effective limits at startup.

| Variable | Default | What counts |
| --- | ---: | --- |
| `GROOVERELAY_MAX_CONNECTIONS` | 200 | All open WebSockets, including publishers, subscribers and connections awaiting setup |
| `GROOVERELAY_MAX_PENDING` | 20 | WebSockets awaiting their first protocol message (10-second timeout) |
| `GROOVERELAY_MAX_SESSIONS` | 500 | Unexpired viewing code reservations, including stopped and disconnected sessions |
| `GROOVERELAY_MAX_PUBLISHERS` | 50 | Concurrent publishers across all sessions |
| `GROOVERELAY_MAX_SUBSCRIBERS_PER_SESSION` | 20 | Subscribers per viewing code, including those waiting for a publisher |
| `GROOVERELAY_MAX_CREATIONS_PER_MINUTE` | 30 | Successful `create` requests across the relay in the last 60 seconds |
| `GROOVERELAY_MAX_SCORES_PER_SECOND` | 10 | Accepted `score`, `publisher_info` and `highlight` messages per session in the last second, counted separately |

Limits apply together. For example, 20 publishers with five subscribers
each use 120 of the 200 connection slots. A waiting subscriber consumes a
connection slot but does not reserve a session. A publisher that sends
`stop` frees its publisher slot, not its 24-hour reservation.

The rate limits use sliding windows. Reconnecting does not reset a
session's score or metadata counters or count as a new creation. `stop`
uses neither counter.
An authenticated replacement can reuse the existing publisher slot, but
still needs room to open a new connection. After a restart, counters and
rate windows start empty. Resuming a session the relay no longer knows
requires a free reservation as well as a publisher slot.

At the connection limit, the relay rejects WebSocket upgrades with HTTP
503. Other limits return `error` with `retryable: true` and close the
requesting connection. Exceeding either update rate disconnects that
publisher; it does not silently drop individual updates. Clients should
retry with backoff and resend the latest snapshot after resuming.

These limits do not enforce a per-IP quota or cap outbound bandwidth.
In particular, each score can be forwarded to multiple subscribers.

### Changing limits on Render

In the service's **Environment** settings, add only the overrides you
need. For example:

```text
GROOVERELAY_MAX_CONNECTIONS=100
GROOVERELAY_MAX_PUBLISHERS=25
GROOVERELAY_MAX_SESSIONS=200
```

Choose **Save and deploy** to run the existing build with the new settings.
Check the startup log for the effective values. To restore a default, remove
that variable and deploy again. Keep `GROOVERELAY_SECRET` unchanged so
publishers can resume. No source changes are necessary.

## Activity logs

Lifecycle logs include relay-wide totals after each change. For example:

```text
Publisher stopped (sessions=2, publishers=1, subscribers=3)
```

Sessions count unexpired reservations held by this process, including
stopped and disconnected sessions. Publishers and subscribers count active
connections, not unique users. Subscribers waiting for a code count even
before a publisher connects. Score updates do not generate log entries.
The relay does not log viewing codes, tokens or scores.
