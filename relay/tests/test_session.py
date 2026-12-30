# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import unittest
from unittest.mock import patch

from grooverelay.session import (
    CodeCollision,
    InvalidToken,
    SessionExpired,
    SessionStore,
)


class SessionTest(unittest.TestCase):
    def setUp(self):
        self.secret = b"a" * 32
        self.store = SessionStore(self.secret)
        self.now = 1_800_000_000_000
        self.enterContext(patch("grooverelay.session._now_ms", lambda: self.now))

    def test_require_signing_secret(self):
        with self.assertRaises(ValueError):
            SessionStore(b"")

    def test_create_and_resume(self):
        session, token = self.store.create()
        self.assertRegex(session.code, r"^[0-9A-HJKMNP-TV-Z]{6}$")
        self.assertEqual(session.expires, self.now + 86_400_000)
        self.assertIs(self.store.get(session.code), session)
        self.now = session.expires - 1
        self.assertIs(self.store.resume(token), session)
        self.assertEqual(session.expires, self.now + 1)

    def test_restart_preserves_original_deadline(self):
        session, token = self.store.create()
        restarted = SessionStore(self.secret)
        self.assertIsNone(restarted.get(session.code))
        self.now += 3_600_000
        recovered = restarted.resume(token)
        self.assertEqual(recovered, session)
        self.assertIs(restarted.get(session.code), recovered)
        self.now = session.expires
        with self.assertRaises(SessionExpired):
            restarted.resume(token)
        self.assertIsNone(restarted.get(session.code))
        with self.assertRaises(SessionExpired):
            SessionStore(self.secret).resume(token)

    def test_invalid_credentials_do_not_reserve_code(self):
        session, token = self.store.create()
        restarted = SessionStore(self.secret)
        for invalid in (
            "", session.code, "é", "a.b.c.d", token[:-1], token + "0",
            "X" + token, token.replace(str(session.expires), "0"),
        ):
            with self.assertRaises(InvalidToken):
                restarted.resume(invalid)
        self.assertIsNone(restarted.get(session.code))
        with self.assertRaises(InvalidToken):
            SessionStore(b"b" * 32).resume(token)

    def test_creation_skips_reserved_codes_until_expiry(self):
        codes = ["ABC123", "ABC123", "DEF456", "ABC123"]
        with patch("grooverelay.session._new_code", side_effect=codes):
            original, token = self.store.create()
            other, _ = self.store.create()
            self.assertEqual(other.code, "DEF456")
            self.now = original.expires
            replacement, _ = self.store.create()
        self.assertEqual(replacement.code, original.code)
        with self.assertRaises(SessionExpired):
            self.store.resume(token)
        self.assertIs(self.store.get(original.code), replacement)

    def test_first_valid_credential_wins_after_restart(self):
        with patch("grooverelay.session._new_code", return_value="ABC123"):
            first, first_token = self.store.create()
            second, second_token = SessionStore(self.secret).create()
        self.assertEqual(first.expires, second.expires)
        self.assertNotEqual(first_token, second_token)

        restarted = SessionStore(self.secret)
        winner = restarted.resume(second_token)
        with self.assertRaises(CodeCollision):
            restarted.resume(first_token)
        self.assertIs(restarted.resume(second_token), winner)
