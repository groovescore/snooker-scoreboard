# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

"""WebSocket relay for Live score publishers and subscribers."""

import asyncio
import json
import logging
import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass, field

from websockets.asyncio.server import Server, ServerConnection, serve
from websockets.exceptions import ConnectionClosed

from . import protocol
from .config import Config
from .session import CodeCollision, InvalidToken, Session, SessionExpired, SessionStore


logger = logging.getLogger(__name__)


def _message(kind: str, **fields: object) -> str:
    return json.dumps({"type": kind, **fields})


EXPIRED = _message("expired")


@dataclass
class Channel:
    """A code can have waiting subscribers before it has a session."""

    session: Session | None = None
    publisher: ServerConnection | None = None
    subscribers: set[asyncio.Event] = field(default_factory=set)
    message: str = _message("waiting")
    timer: asyncio.TimerHandle | None = None

    def update(self, message: str) -> None:
        # Never wait for a subscriber. A slow sender picks up the latest
        # state instead of accumulating a queue of obsolete snapshots.
        self.message = message
        for event in self.subscribers:
            event.set()


async def _finish(ws: ServerConnection, message: str) -> None:
    try:
        async with asyncio.timeout(10):
            await ws.send(message)
    except (ConnectionClosed, TimeoutError):
        pass
    finally:
        await ws.close()


class Relay:
    def __init__(self, config: Config, tasks: asyncio.TaskGroup) -> None:
        self.sessions = SessionStore(config.secret)
        self.publisher_origins = config.publisher_origins
        self.channels: dict[str, Channel] = {}
        self.tasks = tasks
        self.session_count = 0
        self.publisher_count = 0
        self.subscriber_count = 0

    def _log_activity(self, event: str) -> None:
        logger.info(
            "%s (sessions=%d, publishers=%d, subscribers=%d)",
            event, self.session_count, self.publisher_count, self.subscriber_count,
        )

    def _check_expiry(self, code: str, channel: Channel) -> None:
        session = channel.session
        if session is None or self.channels.get(code) is not channel:
            return
        if self.sessions.get(code) is session:
            return

        del self.channels[code]
        if channel.timer is not None:
            channel.timer.cancel()
        self.session_count -= 1
        channel.update(EXPIRED)
        if channel.publisher is not None:
            self.tasks.create_task(_finish(channel.publisher, EXPIRED))
            channel.publisher = None
            self.publisher_count -= 1
        self._log_activity("Session expired")

    def _schedule_expiry(self, session: Session, channel: Channel) -> None:
        # Recheck wall time when the monotonic timer fires, including if
        # it fires early. Active connections also check before using a code.
        self._check_expiry(session.code, channel)
        if self.channels.get(session.code) is channel:
            delay = session.expires / 1000 - time.time()
            channel.timer = asyncio.get_running_loop().call_later(
                max(0.001, delay), self._schedule_expiry, session, channel
            )

    def _channel(self, code: str) -> Channel:
        current = self.channels.get(code)
        if current is not None:
            self._check_expiry(code, current)
        if code not in self.channels:
            self.channels[code] = Channel()
        return self.channels[code]

    async def _publish(
        self, ws: ServerConnection, session: Session, ack: str, event: str
    ) -> None:
        channel = self._channel(session.code)
        if channel.session is None:
            channel.session = session
            self.session_count += 1
            self._schedule_expiry(session, channel)
            if channel.message == EXPIRED:
                raise SessionExpired

        previous = channel.publisher
        channel.publisher = ws
        if previous is None:
            self.publisher_count += 1
        else:
            self.tasks.create_task(previous.close())
            event += "; publisher replaced"
        self._log_activity(event)
        channel.update(_message("ready"))
        try:
            await ws.send(ack)
            async for raw in ws:
                self._check_expiry(session.code, channel)
                if channel.publisher is not ws:
                    # Expiry or replacement owns the close handshake. Don't
                    # let handler return close the socket before `expired`.
                    await ws.wait_closed()
                    return
                if not isinstance(raw, str):
                    raise protocol.InvalidMessage
                if protocol.parse_update(raw) == "stop":
                    channel.publisher = None
                    self.publisher_count -= 1
                    self._log_activity("Publisher stopped")
                    channel.update(_message("stopped"))
                    return
                channel.update(raw)
        finally:
            # A replaced connection must not disconnect its successor.
            if channel.publisher is ws:
                channel.publisher = None
                self.publisher_count -= 1
                self._log_activity("Publisher disconnected")
                channel.update(_message("disconnected"))

    async def _subscribe(self, ws: ServerConnection, code: str) -> None:
        channel = self._channel(code)
        changed = asyncio.Event()
        channel.subscribers.add(changed)
        self.subscriber_count += 1
        self._log_activity("Subscriber connected")
        # No client messages are valid after subscribe. Wake the sender
        # both on unsolicited input and when a quiet subscriber goes away.
        incoming = asyncio.create_task(ws.recv())
        incoming.add_done_callback(lambda _: changed.set())
        try:
            while True:
                changed.clear()
                if incoming.done():
                    incoming.result()  # Raises ConnectionClosed on disconnect.
                    raise protocol.InvalidMessage
                message = channel.message
                async with asyncio.timeout(10):
                    await ws.send(message)
                if message == EXPIRED:
                    return
                await changed.wait()
        finally:
            incoming.cancel()
            await asyncio.gather(incoming, return_exceptions=True)
            channel.subscribers.remove(changed)
            self.subscriber_count -= 1
            self._log_activity("Subscriber disconnected")
            if not channel.subscribers and channel.session is None:
                del self.channels[code]

    async def _dispatch(self, ws: ServerConnection) -> None:
        async with asyncio.timeout(10):
            setup = protocol.parse_setup(await ws.recv())
        if setup["type"] == "subscribe":
            code = setup["code"]
            assert isinstance(code, str)
            await self._subscribe(ws, code)
            return

        # Check only after role selection: third-party subscribers are welcome.
        assert ws.request is not None
        origins = ws.request.headers.get_all("Origin")
        origin = origins[0] if origins else None
        if len(origins) > 1 or origin not in self.publisher_origins:
            await self._reject(ws, "invalid_origin")
            return
        if setup["type"] == "create":
            session, token = self.sessions.create()
            ack = _message("created", code=session.code, expires=session.expires, token=token)
            await self._publish(ws, session, ack, "Session created")
        else:
            token = setup["token"]
            assert isinstance(token, str)
            session = self.sessions.resume(token)
            ack = _message("resumed", code=session.code, expires=session.expires)
            await self._publish(ws, session, ack, "Session resumed")

    async def handle(self, ws: ServerConnection) -> None:
        try:
            await self._dispatch(ws)
            return
        except (ConnectionClosed, TimeoutError):
            return
        except SessionExpired:
            await _finish(ws, EXPIRED)
            return
        except protocol.UnsupportedVersion:
            reason = "unsupported_version"
        except protocol.InvalidMessage:
            reason = "invalid_message"
        except InvalidToken:
            reason = "invalid_token"
        except CodeCollision:
            reason = "code_collision"
        await self._reject(ws, reason)

    async def _reject(self, ws: ServerConnection, reason: str) -> None:
        logger.info("Rejected client: %s", reason)
        await _finish(ws, _message("error", reason=reason, retryable=False))


@asynccontextmanager
async def run_server(config: Config) -> AsyncIterator[Server]:
    async with asyncio.TaskGroup() as tasks:
        relay = Relay(config, tasks)
        try:
            async with serve(
                relay.handle, config.host, config.port, compression=None,
                max_size=protocol.MAX_MESSAGE_BYTES, ping_interval=20, ping_timeout=20,
            ) as server:
                yield server
        finally:
            for channel in relay.channels.values():
                if channel.timer is not None:
                    channel.timer.cancel()
