# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

"""Read and validate the relay environment before opening a socket."""

import logging
import secrets
from collections.abc import Mapping
from dataclasses import dataclass, field
from ipaddress import ip_address
from urllib.parse import urlsplit


@dataclass(frozen=True)
class Config:
    host: str
    port: int
    secret: bytes = field(repr=False)
    publisher_origins: frozenset[str | None]


def _valid_origin(origin: str) -> bool:
    try:
        url = urlsplit(origin)
        return (
            url.scheme in ("http", "https")
            and bool(url.hostname)
            and url.username is None
            and url.port != 0
            and origin == f"{url.scheme}://{url.netloc}"
            and not any(c in origin for c in "* \\")
        )
    except ValueError:
        return False


def load_config(env: Mapping[str, str]) -> Config:
    host = env.get("GROOVERELAY_HOST", "127.0.0.1")
    try:
        local = ip_address(host).is_loopback
    except ValueError:
        raise ValueError("GROOVERELAY_HOST must be an IP address") from None

    try:
        port = int(env.get("PORT", "8765"))
    except ValueError:
        raise ValueError("PORT must be an integer") from None
    if not 1 <= port <= 65535:
        raise ValueError("PORT must be between 1 and 65535")

    if local and "GROOVERELAY_SECRET" not in env:
        logging.getLogger(__name__).warning(
            "Using a temporary signing secret. Sessions won't survive a restart."
        )
        secret = secrets.token_bytes(32)
    else:
        secret = env.get("GROOVERELAY_SECRET", "").encode("utf-8")
        if len(secret) < 32:
            raise ValueError("GROOVERELAY_SECRET must be at least 32 bytes")

    # The local Python tools send no Origin. Once an allowlist is configured,
    # require a single matching header even on loopback.
    raw = env.get("GROOVERELAY_PUBLISHER_ORIGINS")
    if raw is None and local:
        return Config(host, port, secret, frozenset({None}))
    if raw is None:
        raise ValueError("GROOVERELAY_PUBLISHER_ORIGINS is required outside loopback")
    origins = frozenset(item.strip() for item in raw.split(","))
    if not all(_valid_origin(origin) for origin in origins):
        raise ValueError("GROOVERELAY_PUBLISHER_ORIGINS must list exact HTTP(S) origins")
    return Config(host, port, secret, origins)
