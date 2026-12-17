"""Run all analytical SQL in a single session, preserving the input database."""
import csv
import json
import os
from pathlib import Path

import psycopg

ROOT = Path(__file__).resolve().parents[1]
EXPORTS = ROOT / 'data/exports'


def connect():
    if os.getenv('DATABASE_URL'):
        return psycopg.connect(os.environ['DATABASE_URL'])
    return psycopg.connect(host='127.0.0.1', port=5432, dbname='manufacturing_supply_chain',
                           user='supply_chain', passfile=str(ROOT / '.local/pgpass'))


def analyze(db, output=EXPORTS):
    output.mkdir(parents=True, exist_ok=True)
    db.execute('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ')
    db.execute((ROOT / 'sql/00_orders.sql').read_text())
    for path in sorted((ROOT / 'sql').glob('[01][0-9]_*.sql'))[1:]:
        cursor = db.execute(path.read_text())
        fields = [col.name for col in cursor.description]
        rows = cursor.fetchall()
        with (output / (path.stem + '.csv')).open('w', newline='') as file:
            writer = csv.writer(file)
            writer.writerow(fields)
            writer.writerows(rows)
        if path.stem == '15_cube':
            data = [dict(zip(fields, [str(row[0]), *row[1:7], float(row[7]), float(row[8]), *row[9:]]))
                    for row in rows]
            (output / 'data.js').write_text('const observations = ' + json.dumps(
                data, separators=(',', ':')) + ';\n')
        print(path.stem, len(rows))


if __name__ == '__main__':
    with connect() as db:
        analyze(db)
    (ROOT / 'dashboard/data.js').write_bytes((EXPORTS / 'data.js').read_bytes())
