"""Access-token enforcement middleware.

Guards every API route that requires an access token before the route handler
runs. The middleware validates the JWT signature, expiry and token type, checks
the path's authorization policy, and rejects the request with a machine-readable
``X-Auth-Reason`` header when the caller may not continue.

Detailed user lookups and database-backed checks stay in the route dependencies;
this middleware intentionally works only from the signed token so it remains
cheap and does not open a second database session.
"""

from __future__ import annotations

from dataclasses import dataclass

from fastapi import Request, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response

from ..services.security import decode_token

AUTH_REQUIRED = "AUTH_REQUIRED"
REGISTERED_REQUIRED = "REGISTERED_REQUIRED"
ADMIN_REQUIRED = "ADMIN_REQUIRED"

AUTH_REASON_HEADER = "X-Auth-Reason"

#: Paths that accept any authenticated account (guest or registered).
AUTHENTICATED_PREFIXES: tuple[str, ...] = (
    "/api/v1/cart",
    "/api/v1/orders",
)

#: Paths (and nested paths) that accept any authenticated account.
AUTHENTICATED_PATHS: frozenset[str] = frozenset({"/api/v1/auth/me"})

#: Paths (and nested paths) that require a registered (non-guest) account.
REGISTERED_PATHS: frozenset[str] = frozenset({"/api/v1/checkout"})

#: Prefixes that require an administrator role.
ADMIN_PREFIXES: tuple[str, ...] = ("/api/v1/auth/admin",)


@dataclass(frozen=True)
class RoutePolicy:
    """Authorization policy for a protected API path.

    Attributes:
        level: One of ``"authenticated"``, ``"registered"`` or ``"admin"``.
        reason: The ``X-Auth-Reason`` value returned when the policy is not met.
        detail: Human-readable error detail returned with the failure.
        status_code: HTTP status used when the policy is not met.
    """

    level: str
    reason: str
    detail: str
    status_code: int


AUTHENTICATED_POLICY = RoutePolicy(
    level="authenticated",
    reason=AUTH_REQUIRED,
    detail="Authentication required",
    status_code=status.HTTP_401_UNAUTHORIZED,
)
REGISTERED_POLICY = RoutePolicy(
    level="registered",
    reason=REGISTERED_REQUIRED,
    detail="Registered account required",
    status_code=status.HTTP_401_UNAUTHORIZED,
)
ADMIN_POLICY = RoutePolicy(
    level="admin",
    reason=ADMIN_REQUIRED,
    detail="Admin privileges required",
    status_code=status.HTTP_403_FORBIDDEN,
)


def _matches_prefix(path: str, prefix: str) -> bool:
    """Return whether ``path`` equals ``prefix`` or is nested under it.

    Args:
        path: Request path to test.
        prefix: Prefix to compare against.

    Returns:
        ``True`` when the path is the prefix itself or starts with
        ``prefix + "/"``.
    """

    return path == prefix or path.startswith(f"{prefix}/")


def resolve_policy(path: str) -> RoutePolicy | None:
    """Resolve the authorization policy for a request path.

    Args:
        path: The request URL path, including the ``/api/v1`` prefix.

    Returns:
        The matching :class:`RoutePolicy`, or ``None`` when the path is public
        or handles its own authentication.
    """

    if any(
        _matches_prefix(path, prefix)
        for prefix in (*AUTHENTICATED_PATHS, *AUTHENTICATED_PREFIXES)
    ):
        return AUTHENTICATED_POLICY
    if any(_matches_prefix(path, prefix) for prefix in ADMIN_PREFIXES):
        return ADMIN_POLICY
    if any(_matches_prefix(path, prefix) for prefix in REGISTERED_PATHS):
        return REGISTERED_POLICY
    return None


def _error_response(policy: RoutePolicy) -> JSONResponse:
    """Build a machine-readable authorization error response.

    Args:
        policy: The policy that the request failed.

    Returns:
        A JSON response carrying the policy's status, detail and
        ``X-Auth-Reason`` header.
    """

    return JSONResponse(
        status_code=policy.status_code,
        content={"detail": policy.detail},
        headers={
            AUTH_REASON_HEADER: policy.reason,
            "Cache-Control": "no-store",
        },
    )


def _token_payload(request: Request) -> dict[str, object] | None:
    """Decode and validate the access-token cookie.

    Args:
        request: The incoming request.

    Returns:
        The verified access-token claims, or ``None`` when the cookie is
        missing, malformed, expired, or not an access token.
    """

    token = request.cookies.get("access_token")
    if not token:
        return None
    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        return None
    return payload


class AuthGuardMiddleware(BaseHTTPMiddleware):
    """Reject unauthenticated or unauthorized requests before routing."""

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        """Validate the access token and path policy, then continue if allowed.

        Args:
            request: The incoming request.
            call_next: Callable that forwards the request to the next layer.

        Returns:
            The downstream response when the request is allowed, otherwise a
            JSON error response carrying ``X-Auth-Reason``.
        """

        if request.method == "OPTIONS":
            return await call_next(request)

        policy = resolve_policy(request.url.path)
        if policy is None:
            return await call_next(request)

        payload = _token_payload(request)
        if payload is None:
            return _error_response(AUTHENTICATED_POLICY)

        try:
            int(payload["sub"])
        except (KeyError, TypeError, ValueError):
            return _error_response(AUTHENTICATED_POLICY)

        account_type = payload.get("account_type")
        if account_type not in {"guest", "registered"}:
            return _error_response(AUTHENTICATED_POLICY)

        if policy.level == "registered" and account_type != "registered":
            return _error_response(REGISTERED_POLICY)
        if policy.level == "admin" and payload.get("role") != "admin":
            return _error_response(ADMIN_POLICY)

        return await call_next(request)
