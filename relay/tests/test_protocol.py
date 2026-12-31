# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import json
import unittest

from grooverelay.protocol import (
    InvalidMessage,
    UnsupportedVersion,
    parse_setup,
    parse_update,
)


class SetupTest(unittest.TestCase):
    def test_create_and_resume(self):
        for message in (
            {"type": "create", "version": 1},
            {"type": "resume", "version": 1, "token": "opaque"},
        ):
            self.assertEqual(parse_setup(json.dumps(message)), message)

    def test_subscribe(self):
        for code in ("ABC011", "abcoIl", "AbCOLi"):
            raw = json.dumps({"type": "subscribe", "version": 1, "code": code})
            self.assertEqual(parse_setup(raw)["code"], "ABC011")

    def test_invalid_codes(self):
        for code in ("ABC12", "ABC1234", "ABC12U", "ABC12-", "ABC12ſ", None, 123456):
            with self.subTest(code=code), self.assertRaises(InvalidMessage):
                parse_setup(json.dumps({"type": "subscribe", "version": 1, "code": code}))

    def test_unsupported_version(self):
        with self.assertRaises(UnsupportedVersion):
            parse_setup('{"type":"create","version":2}')

    def test_invalid_setup(self):
        for raw in (
            b'{"type":"create","version":1}',
            '{', '[]', 'null', '"create"', '[' * 1000 + ']' * 1000,
            '{"type":"create"}',
            '{"type":"create","version":true}',
            '{"type":"create","version":1.0}',
            '{"type":"create","version":1,"version":1}',
            '{"type":"create","version":1,"extra":null}',
            '{"type":"resume","version":1}',
            '{"type":"resume","version":1,"token":""}',
            '{"type":"resume","version":1,"token":123}',
            '{"type":"subscribe","version":1}',
            '{"type":"stop","version":1}',
            '{"type":"unknown","version":1}',
        ):
            with self.subTest(raw=raw), self.assertRaises(InvalidMessage):
                parse_setup(raw)

    def test_size_in_utf8_bytes(self):
        raw = '{"type":"resume","version":1,"token":"é"}'
        raw += ' ' * (2048 - len(raw.encode()))
        self.assertEqual(parse_setup(raw)["token"], "é")
        with self.assertRaises(InvalidMessage):
            parse_setup(raw + ' ')


class UpdateTest(unittest.TestCase):
    def setUp(self):
        self.player = {"name": "Alice", "points": 42, "frames": 2}
        self.score = {
            "players": [self.player, {"name": "Bob", "points": 18, "frames": 1}],
            "best_of": 5,
            "active": 0,
            "frame_winner": None,
            "match_winner": None,
            "points_remaining": 43,
            "respot_black": False,
            "break": 15,
            "break_pots": [1, 3, 1, 7, 3],
        }
        self.message = {"type": "score", "score": self.score}

    def test_update_types(self):
        self.assertEqual(parse_update('{"type":"stop"}'), {"type": "stop"})
        self.assertEqual(parse_update(json.dumps(self.message)), self.message)

    def test_highlight(self):
        plain = {"type": "highlight", "text": "🎱" * 64}
        timed = {"type": "highlight", "text": "{time} since last pot", "seconds": 0}
        for valid in (plain, timed, {**timed, "seconds": 999999}, {**plain, "player": 0}, {**timed, "player": 1}):
            self.assertEqual(parse_update(json.dumps(valid)), valid)
        for invalid in (
            {"type": "highlight"}, {**plain, "text": " "}, {**plain, "text": 1},
            {**plain, "text": "🎱" * 65}, {**plain, "text": "{time}"}, {**plain, "seconds": 1},
            {**timed, "text": "{time}{time}"}, {**timed, "extra": 1},
            *({**plain, "player": value} for value in (None, False, True, -1, 0.5, "1", 2)),
            *({**timed, "seconds": value} for value in (None, True, -1, 0.5, "1", 1000000)),
        ):
            with self.subTest(invalid=invalid), self.assertRaises(InvalidMessage):
                parse_update(json.dumps(invalid))

    def test_publisher_info(self):
        for title in ("", "🎱" * 64):
            info = {"type": "publisher_info", "title": title}
            self.assertEqual(parse_update(json.dumps(info)), info)
        for invalid in (
            {"type": "publisher_info"},
            {"type": "publisher_info", "title": None},
            {"type": "publisher_info", "title": "🎱" * 65},
            {"type": "publisher_info", "title": "", "expires": 1},
            {"type": "session_info", "title": "", "expires": 1},
        ):
            with self.subTest(invalid=invalid), self.assertRaises(InvalidMessage):
                parse_update(json.dumps(invalid))

    def test_bounds_without_scoring_rules(self):
        self.player.update(name="😀" * 64, points=999_999, frames=0)
        self.score.update(active=None, best_of=0, frame_winner=1, respot_black=True)
        for pots in ([], [1, 7] * 32):
            self.score["break_pots"] = pots
            self.assertEqual(parse_update(json.dumps(self.message)), self.message)

    def test_invalid_update(self):
        for raw in (
            '{"type":"create","version":1}',
            '{"type":"stop","version":1}',
            '{"type":"stop","type":"stop"}',
            '{"type":"score"}',
            '{"type":"score","score":null}',
            '{"type":"stop"}' + ' ' * 2048,
        ):
            with self.subTest(raw=raw), self.assertRaises(InvalidMessage):
                parse_update(raw)

    def test_exact_fields(self):
        for obj in (self.message, self.score, self.player):
            for key in list(obj):
                value = obj.pop(key)
                with self.subTest(missing=key), self.assertRaises(InvalidMessage):
                    parse_update(json.dumps(self.message))
                obj[key] = value
            obj["extra"] = None
            with self.assertRaises(InvalidMessage):
                parse_update(json.dumps(self.message))
            del obj["extra"]

    def test_invalid_values(self):
        for obj, key, values in (
            (self.player, "name", [None, 42, "😀" * 65]),
            (self.player, "points", [-1, 1_000_000, True, 1.0]),
            (self.player, "frames", [False, "1"]),
            (self.score, "players", [None, [], [self.player], [self.player] * 3, [self.player, 1]]),
            (self.score, "best_of", [-1, False]),
            (self.score, "active", [True, -1, 2]),
            (self.score, "frame_winner", [2, "0"]),
            (self.score, "match_winner", [0.0, False]),
            (self.score, "points_remaining", [None, -1]),
            (self.score, "respot_black", [0, None]),
            (self.score, "break", [1_000_000, -1]),
            (self.score, "break_pots", [None, "", [0], [8], [True], [1] * 65]),
        ):
            original = obj[key]
            for value in values:
                obj[key] = value
                with self.subTest(key=key, value=value), self.assertRaises(InvalidMessage):
                    parse_update(json.dumps(self.message))
            obj[key] = original
