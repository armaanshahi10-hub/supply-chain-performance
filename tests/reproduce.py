"""Rebuild from the existing raw CSV in a private, disposable PostgreSQL cluster."""
from pathlib import Path
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
BIN = ROOT / '.local/postgres-bundle/pgserver/pginstall/bin'
if not (BIN / 'initdb').exists():
    BIN = Path(subprocess.check_output(['pg_config', '--bindir'], text=True).strip())


def run_clean():
    # Use a short, private Unix socket directory. No TCP listener or existing database.
    with tempfile.TemporaryDirectory(prefix='sc-', dir='/tmp') as name:
        work = Path(name)
        cluster = work / 'cluster'
        for directory in ('scripts', 'notebooks', 'sql'):
            shutil.copytree(ROOT / directory, work / directory)
        (work / 'dashboard').mkdir()
        (work / 'data').mkdir()
        (work / 'data/raw').symlink_to(ROOT / 'data/raw', target_is_directory=True)
        env = {k: v for k, v in os.environ.items() if not k.startswith('PG')}
        env.update(PGHOST=name, PGUSER='reviewer', PGPORT='5432', DATABASE_URL='postgresql:///postgres')

        def call(*args):
            subprocess.run(args, cwd=work, check=True, env=env)

        call(BIN/'initdb', '-D', cluster, '-U', 'reviewer', '--locale=C', '-E', 'UTF8',
             '--auth-local=trust', '--auth-host=reject')
        with (cluster/'postgresql.conf').open('a') as config:
            config.write(f"\nlisten_addresses = ''\nunix_socket_directories = '{name}'\n")
        call(BIN/'pg_ctl', '-D', cluster, '-l', work/'server.log', '-w', 'start')
        try:
            call(sys.executable, 'scripts/run_setup.py')
            call(sys.executable, 'scripts/analyze.py')
            for path in [work/'data/prepared/dataco_order_items.csv', work/'dashboard/data.js',
                         *sorted((work/'data/exports').glob('*.csv'))]:
                assert path.read_bytes() == (ROOT/path.relative_to(work)).read_bytes(), path.name
            print('Clean build matches the prepared CSV, SQL extracts and dashboard data.')
        finally:
            call(BIN/'pg_ctl', '-D', cluster, '-m', 'fast', '-w', 'stop')


if __name__ == '__main__':
    run_clean()
