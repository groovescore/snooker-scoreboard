# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

"""WebSocket relay for Live score publishers and subscribers."""

import asyncio
import json
import logging
import time
from collections import deque
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from http import HTTPStatus
from time import monotonic

from websockets.asyncio.server import Server, ServerConnection, serve
from websockets.exceptions import ConnectionClosed
from websockets.http11 import Request, Response

from . import protocol
from .config import Config
from .session import (
    CodeCollision, InvalidToken, ReservationUnavailable, Session, SessionExpired, SessionStore,
)


logger = logging.getLogger(__name__)


def _message(kind: str, **fields: object) -> str:
    return json.dumps({"type": kind, **fields})


EXPIRED = _message("expired")


class LimitReached(Exception):
    """Temporary capacity or rate limit, with a protocol error reason."""


def _check_rate(events: deque[float], limit: int, seconds: int) -> None:
    now = monotonic()
    while events and events[0] <= now - seconds:
        events.popleft()
    if len(events) >= limit:
        raise LimitReached("rate_limit")
    events.append(now)


@dataclass
class Channel:
    """A code can have waiting subscribers before it has a session."""

    session: Session | None = None
    publisher: ServerConnection | None = None
    # One pending highlight per connected sender, never part of the session cache.
    subscribers: dict[asyncio.Event, str | None] = field(default_factory=dict)
    info: str | None = None
    message: str = _message("waiting")
    revision: int = 0
    timer: asyncio.TimerHandle | None = None
    score_times: deque[float] = field(default_factory=deque)
    info_times: deque[float] = field(default_factory=deque)
    highlight_times: deque[float] = field(default_factory=deque)

    def update_info(self, title: str) -> None:
        assert self.session is not None
        info = _message("session_info", title=title, expires=self.session.expires)
        if info != self.info:
            self.info = info
            self.notify()

    def update(self, message: str) -> None:
        self.message = message
        # A forced score refresh can have identical contents.
        self.revision += 1
        self.notify()

    def notify(self) -> None:
        # Never wait for a subscriber. A slow sender picks up the latest
        # metadata and state instead of accumulating obsolete snapshots.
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
        self.limits = config.limits
        self.creation_times: deque[float] = deque()
        self.pending_count = 0
        self.session_count = 0
        self.publisher_count = 0
        self.subscriber_count = 0

    def check_capacity(self, ws: ServerConnection, request: Request) -> Response | None:
        # Reject before the upgrade. The opening connection isn't in this
        # set until its handshake succeeds.
        if len(ws.server.connections) >= self.limits.max_connections:
            return ws.respond(HTTPStatus.SERVICE_UNAVAILABLE, "Connection limit reached\n")
        return None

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
            channel.update_info("")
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
                update = protocol.parse_update(raw)
                if update["type"] == "publisher_info":
                    _check_rate(channel.info_times, self.limits.max_scores_per_second, 1)
                    title = update["title"]
                    assert isinstance(title, str)
                    channel.update_info(title)
                    continue
                if update["type"] == "highlight":
                    _check_rate(channel.highlight_times, self.limits.max_scores_per_second, 1)
                    for changed in channel.subscribers:
                        channel.subscribers[changed] = raw
                        changed.set()
                    continue
                if update["type"] == "stop":
                    channel.publisher = None
                    self.publisher_count -= 1
                    self._log_activity("Publisher stopped")
                    channel.update(_message("stopped"))
                    return
                _check_rate(channel.score_times, self.limits.max_scores_per_second, 1)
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
        if len(channel.subscribers) >= self.limits.max_subscribers_per_session:
            raise LimitReached("subscriber_limit")
        changed = asyncio.Event()
        channel.subscribers[changed] = None
        self.subscriber_count += 1
        self._log_activity("Subscriber connected")
        # No client messages are valid after subscribe. Wake the sender
        # both on unsolicited input and when a quiet subscriber goes away.
        incoming = asyncio.create_task(ws.recv())
        incoming.add_done_callback(lambda _: changed.set())
        last_info = None
        last_revision = -1
        try:
            while True:
                changed.clear()
                if incoming.done():
                    incoming.result()  # Raises ConnectionClosed on disconnect.
                    raise protocol.InvalidMessage
                async with asyncio.timeout(10):
                    if channel.info is not None and channel.info != last_info and channel.message != EXPIRED:
                        last_info = channel.info
                        await ws.send(last_info)
                    if channel.revision != last_revision:
                        last_revision = channel.revision
                        message = channel.message
                        await ws.send(message)
                        if message == EXPIRED:
                            return
                    highlight = channel.subscribers[changed]
                    if highlight is not None:
                        channel.subscribers[changed] = None
                        await ws.send(highlight)
                await changed.wait()
        finally:
            incoming.cancel()
            await asyncio.gather(incoming, return_exceptions=True)
            del channel.subscribers[changed]
            self.subscriber_count -= 1
            self._log_activity("Subscriber disconnected")
            if not channel.subscribers and channel.session is None:
                del self.channels[code]

    async def _dispatch(self, ws: ServerConnection) -> None:
        if self.pending_count >= self.limits.max_pending:
            raise LimitReached("pending_limit")
        self.pending_count += 1
        try:
            async with asyncio.timeout(10):
                setup = protocol.parse_setup(await ws.recv())
        finally:
            self.pending_count -= 1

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

        session_full = self.session_count >= self.limits.max_sessions
        publisher_full = self.publisher_count >= self.limits.max_publishers
        if setup["type"] == "create":
            if session_full:
                raise LimitReached("session_limit")
            if publisher_full:
                raise LimitReached("publisher_limit")
            _check_rate(self.creation_times, self.limits.max_creations_per_minute, 60)
            session, token = self.sessions.create()
            ack = _message("created", code=session.code, expires=session.expires, token=token)
            await self._publish(ws, session, ack, "Session created")
        else:
            token = setup["token"]
            assert isinstance(token, str)
            # A replacement needs neither a new reservation nor another
            # publisher slot. Don't reserve a code if admission will fail.
            try:
                session = self.sessions.resume(
                    token, allow_restore=not (session_full or publisher_full)
                )
            except ReservationUnavailable:
                raise LimitReached("session_limit" if session_full else "publisher_limit") from None
            if publisher_full and self.channels[session.code].publisher is None:
                raise LimitReached("publisher_limit")
            ack = _message("resumed", code=session.code, expires=session.expires)
            await self._publish(ws, session, ack, "Session resumed")

    async def handle(self, ws: ServerConnection) -> None:
        try:
            await self._dispatch(ws)
            return
        except (ConnectionClosed, TimeoutError):
            return
        except LimitReached as error:
            await self._reject(ws, str(error), retryable=True)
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

    async def _reject(
        self, ws: ServerConnection, reason: str, *, retryable: bool = False
    ) -> None:
        logger.info("Rejected client: %s", reason)
        await _finish(ws, _message("error", reason=reason, retryable=retryable))


@asynccontextmanager
async def run_server(config: Config) -> AsyncIterator[Server]:
    async with asyncio.TaskGroup() as tasks:
        relay = Relay(config, tasks)
        try:
            async with serve(
                relay.handle, config.host, config.port, compression=None,
                process_request=relay.check_capacity,
                max_size=protocol.MAX_MESSAGE_BYTES, ping_interval=20, ping_timeout=20,
            ) as server:
                yield server
        finally:
            for channel in relay.channels.values():
                if channel.timer is not None:
                    channel.timer.cancel()
