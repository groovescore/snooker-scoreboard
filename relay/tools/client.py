# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

"""Connection handling shared by the local relay tools."""

import json
import random
import sys
import time
from collections.abc import Callable

from websockets.exceptions import ConnectionClosed, InvalidHandshake
from websockets.sync.client import ClientConnection, connect

from grooverelay.protocol import VERSION


URL = "ws://127.0.0.1:8765"


def receive(ws: ClientConnection, timeout: float | None = None) -> dict:
    message = json.loads(ws.recv(timeout=timeout))
    if message["type"] == "expired":
        print("expired")
        sys.exit(0)
    if message["type"] == "error":
        reason = message["reason"]
        if not message["retryable"]:
            sys.exit(f"Relay error: {reason}")
        raise ConnectionError(reason)
    return message


def run(setup: dict, connected: Callable[[ClientConnection, dict], None]) -> None:
    delay = 1
    while True:
        try:
            with connect(URL, proxy=None, compression=None, ping_interval=None) as ws:
                ws.send(json.dumps({"version": VERSION, **setup}))
                first = receive(ws, timeout=10)
                if first["type"] == "created":
                    # Keep the credential in memory only, out of terminal output.
                    setup = {"type": "resume", "token": first.pop("token")}
                delay = 1
                connected(ws, first)
                return
        except (OSError, ConnectionClosed, InvalidHandshake):
            pause = min(30, delay * random.uniform(0.9, 1.1))
            print(f"Disconnected. Retrying in {pause:.1f}s", file=sys.stderr)
            time.sleep(pause)
            delay = min(30, delay * 2)
