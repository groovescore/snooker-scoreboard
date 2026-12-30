# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

"""Publish a repeating sequence of sample scores to the local relay."""

import argparse
import json
from contextlib import suppress
from itertools import cycle

from websockets.exceptions import ConnectionClosed
from websockets.sync.client import ClientConnection

from client import receive, run


def snapshot(alice: int, bob: int, active: int, pots: list[int]) -> str:
    return json.dumps({
        "type": "score",
        "score": {
            "players": [
                {"name": "Alice", "points": alice, "frames": 0},
                {"name": "Bob", "points": bob, "frames": 0},
            ],
            "best_of": 3,
            "active": active,
            "frame_winner": None,
            "match_winner": None,
            "points_remaining": 147 - alice - bob,
            "respot_black": False,
            "break": sum(pots),
            "break_pots": pots,
        },
    })


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--interval", type=int, default=5, help="seconds between scores (default: 5)")
    args = parser.parse_args()
    if args.interval < 1:
        parser.error("--interval must be at least one second")

    scores = cycle([
        snapshot(0, 0, 0, []),
        snapshot(1, 0, 0, [1]),
        snapshot(8, 0, 0, [1, 7]),
        snapshot(8, 0, 1, []),
        snapshot(8, 1, 1, [1]),
        snapshot(8, 8, 1, [1, 7]),
    ])
    current = next(scores)

    def publish(ws: ClientConnection, ack: dict) -> None:
        nonlocal current
        print(f"{ack['type']}: {ack['code']}", flush=True)
        try:
            while True:
                ws.send(current)
                print(current, flush=True)
                # Wait for errors, expiry or disconnect even between scores.
                try:
                    receive(ws, timeout=args.interval)
                except TimeoutError:
                    current = next(scores)
                else:
                    raise SystemExit("Unexpected publisher message")
        except KeyboardInterrupt:
            with suppress(ConnectionClosed):
                ws.send('{"type":"stop"}')

    run({"type": "create"}, publish)


if __name__ == "__main__":
    with suppress(KeyboardInterrupt):
        main()
