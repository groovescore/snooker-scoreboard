# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import asyncio
import logging
import os
import signal

from .config import load_config
from .server import run_server


async def main() -> None:
    logging.basicConfig(format="%(levelname)s %(name)s: %(message)s")
    logger = logging.getLogger("grooverelay")
    logger.setLevel(logging.INFO)
    try:
        config = load_config(os.environ)
    except ValueError as error:
        raise SystemExit(str(error)) from None

    logger.info("%s", config.limits)
    stop = asyncio.Event()
    if os.name == "posix":
        asyncio.get_running_loop().add_signal_handler(signal.SIGTERM, stop.set)

    async with run_server(config):
        logger.info("Listening on %s port %d", config.host, config.port)
        try:
            await stop.wait()
        finally:
            logger.info("Shutting down")


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
