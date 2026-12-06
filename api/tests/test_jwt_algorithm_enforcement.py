"""Tests that JWT algorithm configuration and decoding reject unsafe algorithms.

Covers acceptance of allowed symmetric algorithms, rejection of unsupported or
missing ``JWT_ALGORITHM`` values, algorithm-confusion attacks (``alg: none``,
mismatched or asymmetric headers), asymmetric environment configuration, and
malformed token strings.
"""

import base64
import json
from datetime import UTC, datetime, timedelta

import jwt
import pytest

from api.app.config import ALLOWED_SYMMETRIC_JWT_ALGORITHMS, get_jwt_algorithm
from api.app.services.security import create_access_token, decode_token


def _b64url_json(data: dict) -> str:
    """Encode a dict as unpadded base64url JSON.

    Args:
        data: The mapping to serialize.

    Returns:
        A URL-safe, unpadded base64 string of the compact JSON.
    """
    raw = json.dumps(data, separators=(",", ":")).encode("utf-8")
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


@pytest.mark.parametrize("alg", sorted(ALLOWED_SYMMETRIC_JWT_ALGORITHMS))
def test_valid_symmetric_algorithms_accepted(monkeypatch, alg):
    """Accept and round-trip tokens for every allowed symmetric algorithm.

    Parameterized over each value in ``ALLOWED_SYMMETRIC_JWT_ALGORITHMS``;
    asserts the configured algorithm is returned and the encoded token decodes
    with the expected subject and type.
    """
    monkeypatch.setenv("JWT_ALGORITHM", alg)
    monkeypatch.setenv("JWT_SECRET_KEY", "test-secret-key-with-at-least-32-bytes!!")
    monkeypatch.setenv("ACCESS_TOKEN_EXPIRE_MINUTES", "15")

    assert get_jwt_algorithm() == alg
    token = create_access_token(user_id=42, role="customer", account_type="registered")
    decoded = decode_token(token)

    assert decoded is not None
    assert decoded["sub"] == "42"
    assert decoded["type"] == "access"


@pytest.mark.parametrize("bad_alg", [None, "", "   ", "none", "None", "NONE", "RS256", "ES256", "PS256", "EdDSA", "HS1"])
def test_get_jwt_algorithm_rejects_unsupported_values(monkeypatch, bad_alg):
    """Reject missing, blank, ``none``, asymmetric, and unknown algorithm settings.

    Parameterized over each bad value (``None`` deletes the variable); asserts
    ``get_jwt_algorithm`` raises ``RuntimeError``.
    """
    if bad_alg is None:
        monkeypatch.delenv("JWT_ALGORITHM", raising=False)
    else:
        monkeypatch.setenv("JWT_ALGORITHM", bad_alg)

    with pytest.raises(RuntimeError):
        get_jwt_algorithm()


@pytest.mark.parametrize("none_alg", ["none", "None", "NONE", "nOnE"])
@pytest.mark.parametrize("trailing_dot", [True, False])
def test_decode_token_rejects_alg_none(monkeypatch, none_alg, trailing_dot):
    """Reject unsigned tokens whose header claims the ``none`` algorithm.

    Parameterized over case variants of ``none`` and over the presence of a
    trailing signature dot; asserts ``decode_token`` returns ``None``.
    """
    monkeypatch.setenv("JWT_ALGORITHM", "HS256")
    monkeypatch.setenv("JWT_SECRET_KEY", "test-secret-key-with-at-least-32-bytes!!")

    now = int(datetime.now(UTC).timestamp())
    header = _b64url_json({"alg": none_alg, "typ": "JWT"})
    payload = _b64url_json({"sub": "1", "type": "access", "iat": now, "exp": now + 300})
    forged = f"{header}.{payload}." if trailing_dot else f"{header}.{payload}"

    assert decode_token(forged) is None


def test_decode_token_rejects_algorithm_mismatch(monkeypatch):
    """Reject a token signed with HS512 when HS256 is configured.

    Encodes a token with HS512, sets ``JWT_ALGORITHM=HS256``, and asserts
    decoding returns ``None``.
    """
    secret = "test-secret-key-with-at-least-32-bytes!!"
    monkeypatch.setenv("JWT_SECRET_KEY", secret)
    now = datetime.now(UTC)
    payload = {
        "sub": "7",
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=5)).timestamp()),
    }
    hs512_token = jwt.encode(payload, secret, algorithm="HS512")

    monkeypatch.setenv("JWT_ALGORITHM", "HS256")
    assert decode_token(hs512_token) is None


def test_decode_token_rejects_asymmetric_header_alg(monkeypatch):
    """Reject a forged token whose header advertises RS256 while HS256 is configured.

    Builds an RS256-header token with a fake signature and asserts decoding
    returns ``None``.
    """
    monkeypatch.setenv("JWT_ALGORITHM", "HS256")
    monkeypatch.setenv("JWT_SECRET_KEY", "test-secret-key-with-at-least-32-bytes!!")

    now = int(datetime.now(UTC).timestamp())
    header = _b64url_json({"alg": "RS256", "typ": "JWT"})
    payload = _b64url_json({"sub": "1", "type": "access", "iat": now, "exp": now + 300})
    fake_sig = base64.urlsafe_b64encode(b"fake-signature").rstrip(b"=").decode("ascii")
    forged = f"{header}.{payload}.{fake_sig}"

    assert decode_token(forged) is None


def test_decode_token_rejects_when_env_algorithm_is_asymmetric(monkeypatch):
    """Reject a valid HS256 token once the configured algorithm becomes RS256.

    Mints a token under HS256, switches ``JWT_ALGORITHM`` to RS256, and asserts
    decoding returns ``None``.
    """
    secret = "test-secret-key-with-at-least-32-bytes!!"
    monkeypatch.setenv("JWT_SECRET_KEY", secret)
    monkeypatch.setenv("JWT_ALGORITHM", "HS256")
    monkeypatch.setenv("ACCESS_TOKEN_EXPIRE_MINUTES", "15")
    token = create_access_token(user_id=1, role="customer", account_type="registered")

    monkeypatch.setenv("JWT_ALGORITHM", "RS256")
    assert decode_token(token) is None


@pytest.mark.parametrize("malformed", ["", "not-a-jwt", "a.b", "!!!.???.###"])
def test_decode_token_rejects_malformed_tokens(monkeypatch, malformed):
    """Return ``None`` for empty, truncated, or otherwise malformed token strings.

    Parameterized over representative malformed values; asserts ``decode_token``
    returns ``None`` instead of raising.
    """
    monkeypatch.setenv("JWT_ALGORITHM", "HS256")
    monkeypatch.setenv("JWT_SECRET_KEY", "test-secret-key-with-at-least-32-bytes!!")

    assert decode_token(malformed) is None
