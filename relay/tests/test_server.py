# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import asyncio
import json
import unittest
from unittest.mock import patch

from websockets.asyncio.client import ClientConnection, connect
from websockets.exceptions import ConnectionClosedOK, InvalidStatus

from grooverelay.config import Config, Limits
from grooverelay.server import run_server


SCORE = json.dumps({
    "type": "score",
    "score": {
        "players": [
            {"name": "Alice", "points": 1, "frames": 0},
            {"name": "Bob", "points": 0, "frames": 0},
        ],
        "best_of": 3,
        "active": 0,
        "frame_winner": None,
        "match_winner": None,
        "points_remaining": 146,
        "respot_black": False,
        "break": 1,
        "break_pots": [1],
    },
}, indent=2)


class ServerCase(unittest.IsolatedAsyncioTestCase):
    async def start_server(self, origins=frozenset({None}), **limits):
        config = Config("127.0.0.1", 0, b"a" * 32, origins, Limits(**limits))
        self.server = await self.enterAsyncContext(run_server(config))
        port = self.server.sockets[0].getsockname()[1]
        self.uri = f"ws://127.0.0.1:{port}"

    async def client(self, **options) -> ClientConnection:
        return await self.enterAsyncContext(connect(self.uri, proxy=None, **options))

    async def receive(self, ws: ClientConnection, kind: str) -> dict:
        raw = await asyncio.wait_for(ws.recv(), 3)
        message = json.loads(raw)
        self.assertEqual(message["type"], kind)
        return message

    async def create(self):
        publisher = await self.client()
        await publisher.send('{"type":"create","version":1}')
        return publisher, await self.receive(publisher, "created")

    async def resume(self, created):
        publisher = await self.client()
        await publisher.send(json.dumps({
            "type": "resume", "version": 1, "token": created["token"],
        }))
        ack = await self.receive(publisher, "resumed")
        self.assertEqual(ack, {
            "type": "resumed", "code": created["code"], "expires": created["expires"],
        })
        return publisher

    async def subscribe_code(self, code, **options):
        subscriber = await self.client(**options)
        await subscriber.send(json.dumps({"type": "subscribe", "version": 1, "code": code}))
        return subscriber

    async def subscribe(self, code, title="", **options):
        subscriber = await self.subscribe_code(code, **options)
        info = await self.receive(subscriber, "session_info")
        self.assertEqual(info["title"], title)
        return subscriber


class LimitsTest(ServerCase):
    async def rejected(self, ws, reason):
        error = await self.receive(ws, "error")
        self.assertEqual(error["reason"], reason)
        self.assertIs(error["retryable"], True)
        with self.assertRaises(ConnectionClosedOK):
            await asyncio.wait_for(ws.recv(), 3)

    async def test_connection_limit_includes_pending(self):
        await self.start_server(max_connections=3)
        _, session = await self.create()
        subscriber = await self.subscribe(session["code"])
        await self.receive(subscriber, "ready")
        pending = await self.client()
        with self.assertRaises(InvalidStatus) as rejected:
            await self.client()
        self.assertEqual(rejected.exception.response.status_code, 503)
        await pending.close()
        await self.create()

    async def test_pending_slot_released_after_setup(self):
        await self.start_server(max_pending=1)
        pending = await self.client()
        await self.rejected(await self.client(), "pending_limit")
        await pending.send('{"type":"create","version":1}')
        await self.receive(pending, "created")
        await self.create()

    async def test_subscriber_limit_applies_to_waiting_codes(self):
        await self.start_server(max_subscribers_per_session=1)
        first = await self.subscribe_code("ABC123")
        await self.receive(first, "waiting")
        await self.rejected(await self.subscribe_code("abc123"), "subscriber_limit")
        other = await self.subscribe_code("XYZ123")
        await self.receive(other, "waiting")

    async def test_session_limit_and_restart(self):
        await self.start_server(max_sessions=1)
        with patch("grooverelay.session._new_code", return_value="ABC123"):
            publisher, session = await self.create()
        await publisher.close()
        rejected = await self.client()
        await rejected.send('{"type":"create","version":1}')
        await self.rejected(rejected, "session_limit")
        await self.resume(session)
        self.server.close()
        await self.server.wait_closed()
        await self.start_server(max_sessions=1)
        with patch("grooverelay.session._new_code", return_value="XYZ123"):
            _, restored = await self.create()
        rejected = await self.client()
        await rejected.send(json.dumps({
            "type": "resume", "version": 1, "token": session["token"],
        }))
        await self.rejected(rejected, "session_limit")
        await self.resume(restored)

    async def test_publisher_capacity_allows_replacement(self):
        await self.start_server(max_publishers=1)
        publisher, first = await self.create()
        rejected = await self.client()
        await rejected.send('{"type":"create","version":1}')
        await self.rejected(rejected, "publisher_limit")
        await publisher.send('{"type":"stop"}')
        await asyncio.wait_for(publisher.wait_closed(), 3)
        _, second = await self.create()
        rejected = await self.client()
        await rejected.send(json.dumps({
            "type": "resume", "version": 1, "token": first["token"],
        }))
        await self.rejected(rejected, "publisher_limit")
        await self.resume(second)

    async def test_creation_rate(self):
        await self.start_server(max_creations_per_minute=1)
        with patch("grooverelay.server.monotonic", return_value=0) as now:
            _, session = await self.create()
            now.return_value = 59.9
            rejected = await self.client()
            await rejected.send('{"type":"create","version":1}')
            await self.rejected(rejected, "rate_limit")
            await self.resume(session)
            now.return_value = 60
            await self.create()

    async def test_publisher_info_has_a_separate_session_rate_limit(self):
        await self.start_server(max_scores_per_second=1)
        publisher, session = await self.create()
        subscriber = await self.subscribe(session["code"])
        await self.receive(subscriber, "ready")
        with patch("grooverelay.server.monotonic", return_value=0):
            await publisher.send('{"type":"publisher_info","title":"Table 1"}')
            await publisher.send(SCORE)
            await self.receive(subscriber, "session_info")
            await self.receive(subscriber, "score")
            replacement = await self.resume(session)
            await replacement.send('{"type":"publisher_info","title":"Table 2"}')
            await self.rejected(replacement, "rate_limit")

    async def test_score_rate_follows_session_across_reconnect(self):
        await self.start_server(max_scores_per_second=1)
        publisher, session = await self.create()
        subscriber = await self.subscribe(session["code"])
        await self.receive(subscriber, "ready")
        with patch("grooverelay.server.monotonic", return_value=0) as now:
            await publisher.send(SCORE)
            await self.receive(subscriber, "score")
            replacement = await self.resume(session)
            await self.receive(subscriber, "ready")
            await replacement.send(SCORE)
            await self.rejected(replacement, "rate_limit")
            await self.receive(subscriber, "disconnected")
            now.return_value = 1
            resumed = await self.resume(session)
            await self.receive(subscriber, "ready")
            await resumed.send(SCORE)
            await self.receive(subscriber, "score")
            await resumed.send('{"type":"stop"}')
            await self.receive(subscriber, "stopped")


class ServerTest(ServerCase):
    async def asyncSetUp(self):
        await self.start_server()

    async def test_highlights_only_reach_current_subscribers(self):
        publisher, session = await self.create()
        first = await self.subscribe(session["code"])
        await self.receive(first, "ready")
        await publisher.send(SCORE)
        await self.receive(first, "score")
        timed = {"type": "highlight", "text": "Frame time {time}", "seconds": 1800}
        await publisher.send(json.dumps(timed))
        self.assertEqual(await self.receive(first, "highlight"), timed)
        late = await self.subscribe(session["code"])
        await self.receive(late, "score")
        plain = {"type": "highlight", "text": "High break 75"}
        await publisher.send(json.dumps(plain))
        for subscriber in (first, late):
            self.assertEqual(await self.receive(subscriber, "highlight"), plain)
        await publisher.send('{"type":"highlight","text":"Missing {time}"}')
        self.assertEqual((await self.receive(publisher, "error"))["reason"], "invalid_message")
        for subscriber in (first, late):
            await self.receive(subscriber, "disconnected")

    async def test_metadata_and_scores_are_independent(self):
        publisher, session = await self.create()
        subscriber = await self.subscribe_code(session["code"])
        info = {"type": "session_info", "title": "", "expires": session["expires"]}
        self.assertEqual(await self.receive(subscriber, "session_info"), info)
        await self.receive(subscriber, "ready")
        await publisher.send(SCORE)
        await self.receive(subscriber, "score")
        await publisher.send('{"type":"publisher_info","title":"Table 3"}')
        self.assertEqual(await self.receive(subscriber, "session_info"), {**info, "title": "Table 3"})
        late = await self.subscribe(session["code"], title="Table 3")
        await self.receive(late, "score")
        # A rename doesn't repeat a score, but an explicit refresh does.
        await publisher.send(SCORE)
        await self.receive(subscriber, "score")
        await publisher.send('{"type":"publisher_info","title":""}')
        self.assertEqual(await self.receive(subscriber, "session_info"), info)
        await publisher.send('{"type":"publisher_info","title":""}')
        await publisher.send('{"type":"stop"}')
        await self.receive(subscriber, "stopped")

    async def test_title_survives_stop_resume_and_disconnect(self):
        publisher, session = await self.create()
        await publisher.send('{"type":"publisher_info","title":"Club"}')
        await publisher.send('{"type":"stop"}')
        await asyncio.wait_for(publisher.wait_closed(), 3)
        subscriber = await self.subscribe(session["code"], title="Club")
        await self.receive(subscriber, "stopped")
        resumed = await self.resume(session)
        await self.receive(subscriber, "ready")
        await resumed.close()
        await self.receive(subscriber, "disconnected")
        late = await self.subscribe(session["code"], title="Club")
        await self.receive(late, "disconnected")

    async def test_forward_and_cache_original_score(self):
        publisher, session = await self.create()
        first = await self.subscribe(session["code"].lower())
        await self.receive(first, "ready")
        await publisher.send(SCORE)
        self.assertEqual(await asyncio.wait_for(first.recv(), 3), SCORE)
        second = await self.subscribe(session["code"])
        self.assertEqual(await asyncio.wait_for(second.recv(), 3), SCORE)
        await publisher.send('{"type":"stop"}')
        await publisher.close()
        for subscriber in (first, second, await self.subscribe(session["code"])):
            await self.receive(subscriber, "stopped")
        await self.resume(session)
        await self.receive(first, "ready")

    async def test_unexpected_disconnect_discards_score(self):
        publisher, session = await self.create()
        subscriber = await self.subscribe(session["code"])
        await self.receive(subscriber, "ready")
        await publisher.send(SCORE)
        await self.receive(subscriber, "score")
        await publisher.close()
        await self.receive(subscriber, "disconnected")
        late = await self.subscribe(session["code"])
        await self.receive(late, "disconnected")

    async def test_replacement_does_not_disconnect_successor(self):
        old, session = await self.create()
        subscriber = await self.subscribe(session["code"])
        await self.receive(subscriber, "ready")
        new = await self.resume(session)
        await self.receive(subscriber, "ready")
        await asyncio.wait_for(old.wait_closed(), 3)
        await new.send(SCORE)
        await self.receive(subscriber, "score")

    async def test_restart_with_waiting_subscriber(self):
        publisher, session = await self.create()
        await publisher.send(SCORE)
        self.server.close()
        await self.server.wait_closed()
        await self.start_server()
        subscriber = await self.subscribe_code(session["code"])
        await self.receive(subscriber, "waiting")
        resumed = await self.resume(session)
        self.assertEqual(await self.receive(subscriber, "session_info"), {
            "type": "session_info", "title": "", "expires": session["expires"],
        })
        await self.receive(subscriber, "ready")
        await resumed.send(SCORE)
        await self.receive(subscriber, "score")

    async def test_update_at_expiry(self):
        publisher, session = await self.create()
        subscriber = await self.subscribe(session["code"])
        await self.receive(subscriber, "ready")
        # Advance wall time without firing the monotonic expiry timer.
        with patch("grooverelay.session._now_ms", return_value=session["expires"]):
            await publisher.send(SCORE)
            await self.receive(subscriber, "expired")
            await self.receive(publisher, "expired")

    async def test_idle_expiry(self):
        with patch("grooverelay.session.LIFETIME_MS", 500):
            publisher, session = await self.create()
        subscriber = await self.subscribe(session["code"])
        await self.receive(subscriber, "ready")
        for ws in (publisher, subscriber):
            await self.receive(ws, "expired")
            with self.assertRaises(ConnectionClosedOK):
                await asyncio.wait_for(ws.recv(), 3)
        late = await self.subscribe_code(session["code"])
        await self.receive(late, "waiting")
        expired = await self.client()
        await expired.send(json.dumps({
            "type": "resume", "version": 1, "token": session["token"],
        }))
        await self.receive(expired, "expired")

    async def test_subscriber_cannot_publish(self):
        publisher, session = await self.create()
        subscriber = await self.subscribe(session["code"], origin="https://example.org")
        await self.receive(subscriber, "ready")
        await subscriber.send(SCORE)
        await self.receive(subscriber, "error")
        with self.assertRaises(ConnectionClosedOK):
            await asyncio.wait_for(subscriber.recv(), 3)
        other = await self.subscribe(session["code"])
        await self.receive(other, "ready")
        await publisher.send(SCORE)
        await self.receive(other, "score")

    async def test_setup_errors(self):
        for message, reason, origin in (
            ('{"type":"create","version":2}', "unsupported_version", None),
            ('{"type":"create","version":1}', "invalid_origin", "https://example.org"),
            ('{"type":"resume","version":1,"token":"bad"}', "invalid_token", None),
            ('{}', "invalid_message", None),
        ):
            with self.subTest(reason=reason):
                ws = await self.client(origin=origin)
                await ws.send(message)
                error = await self.receive(ws, "error")
                self.assertEqual(error["reason"], reason)
                self.assertIs(error["retryable"], False)
                with self.assertRaises(ConnectionClosedOK):
                    await asyncio.wait_for(ws.recv(), 3)

    async def test_publisher_origins(self):
        origin = "https://example.org"
        await self.start_server(frozenset({origin}))
        publisher = await self.client(origin=origin)
        await publisher.send('{"type":"create","version":1}')
        session = await self.receive(publisher, "created")
        subscriber = await self.subscribe(session["code"], origin="https://third-party.org")
        await self.receive(subscriber, "ready")

        resume = json.dumps({"type": "resume", "version": 1, "token": session["token"]})
        # websockets rejects duplicate Origin headers before role selection.
        with self.assertRaises(InvalidStatus) as rejected:
            await self.client(origin=origin, additional_headers={"Origin": origin})
        self.assertEqual(rejected.exception.response.status_code, 400)
        for other in (None, "https://example.org.invalid"):
            ws = await self.client(origin=other)
            await ws.send(resume)
            error = await self.receive(ws, "error")
            self.assertEqual(error["reason"], "invalid_origin")
        await publisher.send(SCORE)
        await self.receive(subscriber, "score")
        replacement = await self.client(origin=origin)
        await replacement.send(resume)
        await self.receive(replacement, "resumed")

    async def test_activity_counts(self):
        with self.assertLogs("grooverelay.server", level="INFO") as logs:
            publisher, session = await self.create()
            other, second = await self.create()
            first_sub = await self.subscribe(session["code"])
            await self.receive(first_sub, "ready")
            second_sub = await self.subscribe(second["code"])
            await self.receive(second_sub, "ready")
            await publisher.send(SCORE)
            await self.receive(first_sub, "score")
            await publisher.send('{"type":"stop"}')
            await self.receive(first_sub, "stopped")
            await self.resume(session)
            await self.resume(session)
            await other.close()
            await self.receive(second_sub, "disconnected")
            self.server.close()
            await self.server.wait_closed()

        messages = [record.getMessage() for record in logs.records]
        self.assertEqual(messages[:8], [
            "Session created (sessions=1, publishers=1, subscribers=0)",
            "Session created (sessions=2, publishers=2, subscribers=0)",
            "Subscriber connected (sessions=2, publishers=2, subscribers=1)",
            "Subscriber connected (sessions=2, publishers=2, subscribers=2)",
            "Publisher stopped (sessions=2, publishers=1, subscribers=2)",
            "Session resumed (sessions=2, publishers=2, subscribers=2)",
            "Session resumed; publisher replaced (sessions=2, publishers=2, subscribers=2)",
            "Publisher disconnected (sessions=2, publishers=1, subscribers=2)",
        ])
        self.assertTrue(messages[-1].endswith("(sessions=2, publishers=0, subscribers=0)"))

    async def test_activity_counts_at_expiry(self):
        publisher, session = await self.create()
        subscriber = await self.subscribe(session["code"])
        await self.receive(subscriber, "ready")
        with self.assertLogs("grooverelay.server", level="INFO") as logs:
            with patch("grooverelay.session._now_ms", return_value=session["expires"]):
                await publisher.send(SCORE)
                await self.receive(subscriber, "expired")
                await self.receive(publisher, "expired")
            self.server.close()
            await self.server.wait_closed()
        self.assertEqual([record.getMessage() for record in logs.records], [
            "Session expired (sessions=0, publishers=0, subscribers=1)",
            "Subscriber disconnected (sessions=0, publishers=0, subscribers=0)",
        ])

    async def test_logs_omit_credentials_and_payloads(self):
        with self.assertLogs("grooverelay.server", level="INFO") as logs:
            publisher, session = await self.create()
            subscriber = await self.subscribe(session["code"])
            await self.receive(subscriber, "ready")
            await publisher.send(SCORE)
            await self.receive(subscriber, "score")
            await self.resume(session)
        output = "\n".join(logs.output)
        self.assertIn("Session resumed", output)
        for private in (session["token"], session["code"], "Alice", "Bob", "a" * 32):
            self.assertNotIn(private, output)

    async def test_invalid_score_not_forwarded(self):
        publisher, session = await self.create()
        subscriber = await self.subscribe(session["code"])
        await self.receive(subscriber, "ready")
        await publisher.send('{"type":"score","score":{}}')
        await self.receive(publisher, "error")
        await self.receive(subscriber, "disconnected")
