# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

"""Print state and score updates for a viewing code."""

import json
from contextlib import suppress

from websockets.sync.client import ClientConnection

from grooverelay.protocol import normalize_code

from client import client_parser, receive, run


def subscribe(ws: ClientConnection, message: dict) -> None:
    while True:
        print(json.dumps(message, ensure_ascii=False), flush=True)
        message = receive(ws)


def main() -> None:
    parser = client_parser(__doc__)
    parser.add_argument("code", type=normalize_code, help="six-character viewing code")
    args = parser.parse_args()
    run({"type": "subscribe", "code": args.code}, subscribe, url=args.url)


if __name__ == "__main__":
    with suppress(KeyboardInterrupt):
        main()
