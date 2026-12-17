"""Check tracked files, private exclusions and report assets before sharing a Git archive."""
from pathlib import Path
import io
import re
import subprocess
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)


def check():
    protected = ['private/learning.md', 'private/career.md', '.local/pgpass',
                 'private/tableau.md', 'private/alfred-handoff.md', 'private/license-options.md',
                 '.venv/bin/python', '.env', 'data/raw/orders.csv',
                 'data/prepared/dataco_order_items.csv', 'data/exports/15_cube.csv']
    for name in protected:
        git('check-ignore', name)

    forbidden = {'private', '.local', '.venv', '.aws', '.vscode', 'node_modules',
                 'raw', 'prepared', 'exports', 'tmp', 'outputs', 'notes', '__pycache__'}
    patterns = [rb'/(?:Users|home)/[\w.-]+/', rb'\b\w+://[^\s/:]+:[^\s/@]+@',
                rb'BEGIN [A-Z ]*PRIVATE KEY', rb'ghp_[a-zA-Z0-9]{15}',
                rb'AKIA[A-Z0-9]{16}', rb'(?i)password\s*=\s*["\x27][^"\x27]+["\x27]']
    seen = set()
    revisions = git('rev-list', 'HEAD').decode().splitlines()
    for rev in [None, *revisions]:
        listing = git('ls-files', '--stage') if rev is None else git('ls-tree', '-r', rev)
        for line in listing.decode().splitlines():
            meta, name = line.split('\t', 1)
            mode, second, third = meta.split()
            oid = second if rev is None else third
            path = Path(name)
            if (forbidden.intersection(path.parts) or path.name.startswith('.env') or
                    path.suffix in {'.csv', '.pem', '.key', '.dump'} or mode == '120000'):
                raise ValueError(f'Unexpected file in history: {name}')
            if oid in seen:
                continue
            seen.add(oid)
            blob = git('cat-file', 'blob', oid)
            if path.suffix == '.xlsx':
                with ZipFile(io.BytesIO(blob)) as book:
                    blob = b''.join(book.read(p) for p in book.namelist())
            if any(re.search(pattern, blob) for pattern in patterns):
                raise ValueError(f'Review potentially sensitive content in {name}')
    files = set(git('ls-files').decode().splitlines())
    site = {p for p in files if p.startswith('dashboard/')}
    expected = {'dashboard/'+name for name in ['.nojekyll','index.html','style.css','app.js','data.js']}
    if site != expected:
        raise ValueError(f'Unexpected change to Pages contents: {site ^ expected}')
    for name in files:
        if name.endswith('.md'):
            for link in re.findall(r'\]\(([^)]+)\)', (ROOT/name).read_text()):
                if link.startswith('https://'):
                    continue
                target = (ROOT/name).parent.joinpath(link).resolve().relative_to(ROOT)
                if target.as_posix() not in files and not any(target in Path(f).parents for f in files):
                    raise ValueError(f'Missing tracked target {link} in {name}')
    print(f'Checked {len(seen)} distinct Git blobs, ignored paths and local Markdown links.')
    print('Heuristic scan only. Review staged content manually before committing.')


if __name__=='__main__':
    check()
