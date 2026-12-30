# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import asyncio
import os
import secrets

from .server import run_server


async def main() -> None:
    secret = os.environ.get("GROOVERELAY_SECRET")
    if secret is None:
        print("Using a temporary signing secret. Sessions won't survive a restart.")
        key = secrets.token_bytes(32)
    else:
        key = secret.encode("utf-8")
        if len(key) < 32:
            raise SystemExit("GROOVERELAY_SECRET must be at least 32 bytes")

    async with run_server(key) as server:
        print("Listening on ws://127.0.0.1:8765")
        await server.serve_forever()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
