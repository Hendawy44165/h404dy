"""Tests that JWT decoding ignores attacker-controlled key-resolution headers.

Ensures tokens carrying ``jwk``, ``jku``, ``x5u``, or ``x5c`` header parameters
are rejected even when correctly signed with the server's symmetric secret,
preventing remote key injection and header-based key confusion.
"""

import base64
import hashlib
import hmac
import json
from datetime import UTC, datetime, timedelta

import jwt
import pytest

from api.app.services.security import (
    UNTRUSTED_JWT_HEADER_PARAMS,
    create_access_token,
    decode_token,
)

TEST_SECRET = "test-secret-key-with-at-least-32-bytes!!"


def _b64url(data: bytes) -> str:
    """Encode bytes as unpadded base64url text.

    Args:
        data: Raw bytes to encode.

    Returns:
        A URL-safe, unpadded base64 string.
    """
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _make_raw_hs256_token(header_dict: dict, secret: str = TEST_SECRET) -> str:
    """Hand-assemble a valid HS256 token with an arbitrary header.

    Args:
        header_dict: Raw JOSE header fields, including potentially untrusted ones.
        secret: HMAC signing secret; defaults to the test secret.

    Returns:
        A signed compact JWT string.
    """
    now = int(datetime.now(UTC).timestamp())
    payload = {
        "sub": "101",
        "role": "customer",
        "account_type": "registered",
        "type": "access",
        "iat": now,
        "exp": now + 900,
    }
    h = _b64url(json.dumps(header_dict, separators=(",", ":")).encode("utf-8"))
    p = _b64url(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{h}.{p}".encode("ascii")
    sig = _b64url(hmac.new(secret.encode("utf-8"), signing_input, hashlib.sha256).digest())
    return f"{h}.{p}.{sig}"


def _make_token(headers: dict | None = None, secret: str = TEST_SECRET) -> str:
    """Create a standard HS256 access token with optional extra headers.

    Args:
        headers: Additional JOSE header fields to embed, if any.
        secret: HMAC signing secret; defaults to the test secret.

    Returns:
        An encoded compact JWT string.
    """
    now = datetime.now(UTC)
    payload = {
        "sub": "101",
        "role": "customer",
        "account_type": "registered",
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=15)).timestamp()),
    }
    return jwt.encode(payload, secret, algorithm="HS256", headers=headers)


@pytest.mark.parametrize("header_param", sorted(UNTRUSTED_JWT_HEADER_PARAMS))
def test_decode_token_rejects_untrusted_key_headers(monkeypatch, header_param):
    """Reject tokens carrying untrusted key headers, even when correctly signed.

    Parameterized over every ``UNTRUSTED_JWT_HEADER_PARAMS`` value; embeds a
    fake key location in the header and asserts ``decode_token`` returns
    ``None``.
    """
    monkeypatch.setenv("JWT_ALGORITHM", "HS256")
    monkeypatch.setenv("JWT_SECRET_KEY", TEST_SECRET)

    fake_values = {
        "jwk": {"kty": "oct", "k": "ZmFrZS1rZXk"},
        "jku": "https://attacker.example/jwks.json",
        "x5u": "https://attacker.example/cert.pem",
        "x5c": ["MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A"],
    }
    token = _make_token(headers={header_param: fake_values[header_param]})
    assert decode_token(token) is None
