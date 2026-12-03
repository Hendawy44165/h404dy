class CommerceError(Exception):
    status_code = 400


class CommerceNotFound(CommerceError):
    status_code = 404


class StockConflict(CommerceError):
    status_code = 409


class EmptyCart(CommerceError):
    status_code = 400


class PaymentUnavailable(CommerceError):
    status_code = 503
