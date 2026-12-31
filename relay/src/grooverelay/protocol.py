# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

"""Validate incoming Live score messages independently of the transport."""

import json

VERSION = 1
MAX_MESSAGE_BYTES = 2048
CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
CODE_LENGTH = 6


class InvalidMessage(ValueError):
    """The message isn't valid for this stage of the protocol."""


class UnsupportedVersion(InvalidMessage):
    """The client requested an unsupported protocol version."""


def normalize_code(code: str) -> str:
    if not code.isascii() or len(code) != CODE_LENGTH:
        raise InvalidMessage
    code = code.upper().translate(str.maketrans("OIL", "011"))
    if any(char not in CODE_ALPHABET for char in code):
        raise InvalidMessage
    return code


def _unique_fields(pairs: list[tuple[str, object]]) -> dict[str, object]:
    # Subscribers may interpret duplicate keys differently when we forward
    # the original message unchanged.
    fields = dict(pairs)
    if len(fields) != len(pairs):
        raise InvalidMessage
    return fields


def _decode(raw: str | bytes) -> dict[str, object]:
    if not isinstance(raw, str) or len(raw) > MAX_MESSAGE_BYTES:
        raise InvalidMessage
    try:
        if len(raw.encode("utf-8")) > MAX_MESSAGE_BYTES:
            raise InvalidMessage
        message = json.loads(raw, object_pairs_hook=_unique_fields)
    except (UnicodeError, json.JSONDecodeError, RecursionError):
        raise InvalidMessage from None
    if not isinstance(message, dict):
        raise InvalidMessage
    return message


def parse_setup(raw: str | bytes) -> dict[str, object]:
    """Validate the first message. Authentication is a separate step."""
    message = _decode(raw)
    version = message.get("version")
    if type(version) is not int:
        raise InvalidMessage
    if version != VERSION:
        raise UnsupportedVersion

    match message:
        case {"type": "create", "version": _, **extra} if not extra:
            return message
        case {"type": "resume", "version": _, "token": str(token), **extra} if token and not extra:
            return message
        case {"type": "subscribe", "version": _, "code": str(code), **extra} if not extra:
            message["code"] = normalize_code(code)
            return message
    raise InvalidMessage


def _integer(value: object, minimum: int = 0, maximum: int = 999_999) -> bool:
    # JSON booleans decode to a subclass of int.
    return type(value) is int and minimum <= value <= maximum


def _validate_player(player: object) -> None:
    if not isinstance(player, dict) or player.keys() != {"name", "points", "frames"}:
        raise InvalidMessage
    name = player["name"]
    if not isinstance(name, str) or len(name) > 64:
        raise InvalidMessage
    if not _integer(player["points"]) or not _integer(player["frames"]):
        raise InvalidMessage


def _validate_score(score: object) -> None:
    totals = ("best_of", "points_remaining", "break")
    indices = ("active", "frame_winner", "match_winner")
    fields = {"players", "respot_black", "break_pots", *totals, *indices}
    if not isinstance(score, dict) or score.keys() != fields:
        raise InvalidMessage

    players = score["players"]
    if not isinstance(players, list) or len(players) != 2:
        raise InvalidMessage
    for player in players:
        _validate_player(player)
    for key in totals:
        if not _integer(score[key]):
            raise InvalidMessage
    for key in indices:
        if score[key] is not None and not _integer(score[key], 0, 1):
            raise InvalidMessage
    if not isinstance(score["respot_black"], bool):
        raise InvalidMessage

    pots = score["break_pots"]
    if not isinstance(pots, list) or len(pots) > 64:
        raise InvalidMessage
    if not all(_integer(pot, 1, 7) for pot in pots):
        raise InvalidMessage


def parse_update(raw: str | bytes) -> dict[str, object]:
    """Validate a publisher message after setup."""
    message = _decode(raw)
    match message:
        case {"type": "stop", **extra} if not extra:
            return message
        case {"type": "publisher_info", "title": str(title), **extra} if not extra and len(title) <= 64:
            return message
        case {"type": "highlight", "text": str(text), **extra} if text.strip() and len(text) <= 64:
            if "player" in extra and not _integer(extra.pop("player"), 0, 1):
                raise InvalidMessage
            if not extra and "{time}" not in text:
                return message
            if extra.keys() == {"seconds"} and _integer(extra["seconds"]) and text.count("{time}") == 1:
                return message
        case {"type": "score", "score": score, **extra} if not extra:
            _validate_score(score)
            return message
    raise InvalidMessage
