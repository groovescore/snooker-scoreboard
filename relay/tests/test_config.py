# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import unittest

from grooverelay.config import Limits, load_config


class ConfigTest(unittest.TestCase):
    def test_local_defaults(self):
        with self.assertLogs("grooverelay.config", level="WARNING"):
            config = load_config({})
        self.assertEqual(config.host, "127.0.0.1")
        self.assertEqual(config.port, 8765)
        self.assertEqual(config.publisher_origins, {None})
        self.assertEqual(len(config.secret), 32)
        self.assertEqual(config.limits, Limits(200, 20, 500, 50, 20, 30, 10))

    def test_limit_overrides(self):
        env = {
            "GROOVERELAY_SECRET": "a" * 32,
            "GROOVERELAY_MAX_CONNECTIONS": "100",
            "GROOVERELAY_MAX_PUBLISHERS": "25",
            "GROOVERELAY_MAX_SESSIONS": "200",
        }
        self.assertEqual(load_config(env).limits, Limits(
            max_connections=100, max_publishers=25, max_sessions=200,
        ))

    def test_deployment(self):
        env = {
            "GROOVERELAY_HOST": "0.0.0.0",
            "PORT": "10000",
            "GROOVERELAY_SECRET": "a" * 32,
            "GROOVERELAY_PUBLISHER_ORIGINS": "https://example.org, http://localhost:5173",
        }
        config = load_config(env)
        self.assertEqual(config.host, "0.0.0.0")
        self.assertEqual(config.port, 10000)
        self.assertEqual(config.publisher_origins, {"https://example.org", "http://localhost:5173"})
        self.assertEqual(config.secret, b"a" * 32)
        self.assertNotIn(env["GROOVERELAY_SECRET"], repr(config))

    def test_no_local_defaults_outside_loopback(self):
        for host in ("0.0.0.0", "::", "192.0.2.1"):
            env = {"GROOVERELAY_HOST": host}
            with self.assertRaisesRegex(ValueError, "GROOVERELAY_SECRET"):
                load_config(env)
            env["GROOVERELAY_SECRET"] = "a" * 32
            with self.assertRaisesRegex(ValueError, "GROOVERELAY_PUBLISHER_ORIGINS"):
                load_config(env)

    def test_invalid_settings(self):
        for name, values in (
            ("GROOVERELAY_HOST", ["", "not an address"]),
            ("PORT", ["", "abc", "0", "-1", "65536"]),
            ("GROOVERELAY_MAX_CONNECTIONS", ["", "abc", "0", "-1", "1.5"]),
            ("GROOVERELAY_SECRET", ["", "a" * 31]),
            ("GROOVERELAY_PUBLISHER_ORIGINS", [
                "", "*", "null", "https://*.example.org", "example.org",
                "https://example.org/", "https://example.org:65536", "https://x,",
                "https://user@example.org", "https://example.org/path", "ws://example.org",
            ]),
        ):
            for value in values:
                with self.subTest(name=name, value=value), self.assertRaisesRegex(ValueError, name):
                    load_config({"GROOVERELAY_SECRET": "a" * 32, name: value})
