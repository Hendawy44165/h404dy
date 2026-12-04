"""Command-line interface for managing the H404DY database.

Exposes subcommands to create the schema (``init-db``) and to upsert the
development catalog seed plus demo admin user (``seed``). The module is meant
to be invoked as ``python -m app.cli <command>`` from the API project.
"""

import argparse

from .database.entities import Base
from .seed import seed_catalog
from .database.database import get_engine, get_session_factory, initialize_schema


def main() -> None:
    """Parse CLI arguments and dispatch the requested database command.

    Supports ``init-db`` to create all SQLAlchemy tables and ``seed`` to run the
    catalog/demo-user seeding transaction. A summary line is printed for each
    command, after which the engine connection pool is disposed.

    Returns:
        None: Output is written to stdout; errors propagate to the caller.
    """
    parser = argparse.ArgumentParser(description="Manage the H404DY PostgreSQL database.")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("init-db", help="Create database tables")
    commands.add_parser("seed", help="Upsert the development catalog seed")
    args = parser.parse_args()

    if args.command == "init-db":
        initialize_schema()
        print(f"Database schema is ready ({len(Base.metadata.tables)} tables).")
    elif args.command == "seed":
        with get_session_factory()() as session:
            count = seed_catalog(session)
        print(f"Seeded {count} catalog products.")
    get_engine().dispose()


if __name__ == "__main__":
    main()
