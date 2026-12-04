"""Utility script that prints a fresh random JWT signing secret.

Generates 32 random bytes from :mod:`secrets` and prints their hex encoding, so
the output can be pasted into ``JWT_SECRET_KEY``. Run with
``python scripts/generate_jwt_secret.py``; it has no functions or side effects
beyond stdout.
"""

import secrets

print(secrets.token_hex(32))
