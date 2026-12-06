"""Domain exceptions for cart, catalog and order flows.

Each exception carries the HTTP status code that the router layer should map
it to. These are business-level errors, independent of FastAPI.
"""

class CommerceError(Exception):
    """Base class for commerce domain errors.

    Attributes:
        status_code: HTTP status code to return for this error (400 by default).
    """

    status_code = 400


class CommerceNotFound(CommerceError):
    """Raised when a requested product, variant, cart line or order is absent."""

    status_code = 404


class StockConflict(CommerceError):
    """Raised when requested quantities are unavailable or invalid for stock."""

    status_code = 409


class EmptyCart(CommerceError):
    """Raised when checkout is attempted with an empty cart."""

    status_code = 400


class PaymentUnavailable(CommerceError):
    """Raised when the requested payment method is not currently supported."""

    status_code = 503
