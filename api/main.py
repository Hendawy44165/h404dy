"""Minimal entry point for the H404DY API package.

This module exists so the ``api`` package can be executed directly. The actual
FastAPI application is defined in :mod:`api.app.main`; this stub is only a
lightweight smoke-test/CLI hook.
"""


def main():
    """Print a placeholder greeting.

    Simple smoke-test entry point used when the package is run as a script. It
    accepts no arguments, performs no I/O beyond stdout, and returns nothing.

    Returns:
        None: The function only writes ``Hello from api!`` to standard output.
    """
    print("Hello from api!")


if __name__ == "__main__":
    main()
