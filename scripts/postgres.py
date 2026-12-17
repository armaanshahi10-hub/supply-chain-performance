"""Manage the project-local PostgreSQL server: start, stop, status, or psql."""
import os
from pathlib import Path
import secrets
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
LOCAL = ROOT / ".local"
BIN = LOCAL / "postgres-bundle/pgserver/pginstall/bin"
DATA = LOCAL / "pgdata"
PORT = "5432"
USER = "supply_chain"
DATABASE = "manufacturing_supply_chain"
PASSFILE = LOCAL / "pgpass"


def run(name, *args, **kwargs):
    env = {**os.environ, "PGPASSFILE": str(PASSFILE)}
    return subprocess.run([str(BIN / name), *map(str, args)], env=env, **kwargs)


def main(action):
    if not (BIN / "postgres").exists():
        raise SystemExit("PostgreSQL binaries missing; see README.md for installation.")
    if action == "start":
        LOCAL.mkdir(exist_ok=True)
        if not DATA.exists():
            password = secrets.token_urlsafe(32)
            pwfile = LOCAL / "init_password"
            pwfile.touch(mode=0o600)
            pwfile.write_text(password + "\n")
            PASSFILE.touch(mode=0o600)
            PASSFILE.write_text(f"127.0.0.1:{PORT}:*:{USER}:{password}\n")
            PASSFILE.chmod(0o600)
            try:
                run("initdb", "-D", DATA, "-U", USER, "--pwfile", pwfile,
                    "--auth-local=trust", "--auth-host=scram-sha-256",
                    "--encoding=UTF8", "--locale=C", check=True)
            finally:
                pwfile.unlink(missing_ok=True)
            with (DATA / "postgresql.conf").open("a") as f:
                f.write("\nlisten_addresses = '127.0.0.1'\nport = 5432\nunix_socket_directories = ''\n")
        status = run("pg_ctl", "-D", DATA, "status", capture_output=True)
        if status.returncode != 0:
            run("pg_ctl", "-D", DATA, "-l", LOCAL / "postgres.log", "-w", "start", check=True)
        result = run("psql", "-h", "127.0.0.1", "-p", PORT, "-U", USER,
                     "-d", "postgres", "-Atc",
                     f"SELECT 1 FROM pg_database WHERE datname = '{DATABASE}'",
                     capture_output=True, text=True, check=True)
        if result.stdout.strip() != "1":
            run("createdb", "-h", "127.0.0.1", "-p", PORT, "-U", USER, DATABASE, check=True)
        print(f"Ready: 127.0.0.1:{PORT}/{DATABASE}, user {USER}")
    elif action == "stop":
        run("pg_ctl", "-D", DATA, "-m", "fast", "-w", "stop", check=True)
    elif action == "status":
        run("pg_ctl", "-D", DATA, "status", check=True)
    elif action == "psql":
        run("psql", "-h", "127.0.0.1", "-p", PORT, "-U", USER, "-d", DATABASE,
            *sys.argv[2:], check=True)
    else:
        raise SystemExit("Usage: .venv/bin/python scripts/postgres.py [start|stop|status|psql]")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "status")
