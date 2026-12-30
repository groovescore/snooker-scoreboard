# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

"""Connection handling shared by the relay tools."""

import argparse
import json
import random
import sys
import time
from collections.abc import Callable

from websockets.exceptions import ConnectionClosed, InvalidHandshake, InvalidURI
from websockets.sync.client import ClientConnection, connect

from grooverelay.protocol import VERSION


def client_parser(description: str | None) -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument("--url", default="ws://127.0.0.1:8765",
                        help="relay WebSocket URL (default: %(default)s)")
    return parser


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


def run(
    setup: dict,
    connected: Callable[[ClientConnection, dict], None],
    *,
    url: str,
    origin: str | None = None,
) -> None:
    delay = 1
    while True:
        try:
            with connect(url, origin=origin, proxy=None, compression=None, ping_interval=None) as ws:
                ws.send(json.dumps({"version": VERSION, **setup}))
                first = receive(ws, timeout=10)
                if first["type"] == "created":
                    # Keep the credential in memory only, out of terminal output.
                    setup = {"type": "resume", "token": first.pop("token")}
                delay = 1
                connected(ws, first)
                return
        except InvalidURI:
            sys.exit("Invalid relay URL: expected ws:// or wss://")
        except (OSError, ConnectionClosed, InvalidHandshake):
            pause = min(30, delay * random.uniform(0.9, 1.1))
            print(f"Disconnected. Retrying in {pause:.1f}s", file=sys.stderr)
            time.sleep(pause)
            delay = min(30, delay * 2)
