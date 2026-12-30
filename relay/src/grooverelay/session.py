# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

"""In-memory viewing code reservations and publisher authentication."""

import hmac
import secrets
import time
from dataclasses import dataclass, field

from .protocol import CODE_ALPHABET, CODE_LENGTH

LIFETIME_MS = 24 * 60 * 60 * 1000


class InvalidToken(ValueError):
    """The publishing credential could not be authenticated."""


class SessionExpired(ValueError):
    """The credential is authentic but its session has expired."""


class ReservationUnavailable(Exception):
    """The relay has no capacity to restore a missing reservation."""


class CodeCollision(ValueError):
    """Another valid session reserved this code after a restart."""


def _now_ms() -> int:
    return time.time_ns() // 1_000_000


def _new_code() -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(CODE_LENGTH))


@dataclass(frozen=True)
class Session:
    code: str
    expires: int
    # Distinguish sessions even if code and creation millisecond coincide.
    nonce: str = field(repr=False)


class SessionStore:
    def __init__(self, secret: bytes) -> None:
        if len(secret) < 32:
            raise ValueError("Use a signing secret of at least 32 bytes")
        self._secret = secret
        self._sessions: dict[str, Session] = {}

    def _sign(self, payload: str) -> str:
        return hmac.digest(self._secret, payload.encode("ascii"), "sha256").hex()

    def _verify(self, token: str) -> Session:
        payload, _, signature = token.rpartition(".")
        if not token.isascii() or not hmac.compare_digest(self._sign(payload), signature):
            raise InvalidToken

        # Only interpret fields after authenticating the entire payload.
        try:
            code, expires, nonce = payload.split(".")
            return Session(code, int(expires), nonce)
        except ValueError:
            raise InvalidToken from None

    def get(self, code: str) -> Session | None:
        """Look up a normalized code without authenticating a publisher."""
        return self._lookup(code, _now_ms())

    def _lookup(self, code: str, now: int) -> Session | None:
        session = self._sessions.get(code)
        if session is not None and session.expires <= now:
            del self._sessions[code]
            return None
        return session

    def create(self) -> tuple[Session, str]:
        code = _new_code()
        while self.get(code) is not None:
            code = _new_code()

        session = Session(code, _now_ms() + LIFETIME_MS, secrets.token_hex(16))
        self._sessions[code] = session
        payload = f"{code}.{session.expires}.{session.nonce}"
        return session, f"{payload}.{self._sign(payload)}"

    def resume(self, token: str, *, allow_restore: bool = True) -> Session:
        session = self._verify(token)
        now = _now_ms()
        if session.expires <= now:
            raise SessionExpired

        # After a restart the first authenticated publisher reserves the code.
        current = self._lookup(session.code, now)
        if current is None:
            if not allow_restore:
                raise ReservationUnavailable
            self._sessions[session.code] = session
            return session
        if current != session:
            raise CodeCollision
        return current
