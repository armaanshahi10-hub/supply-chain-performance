"""Run all analytical SQL in a single session, preserving the input database."""
import csv
import json
import os
from decimal import Decimal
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
        if path.stem == '11_dashboard_extract':
            data = [dict(zip(fields, row)) for row in rows]
            for record in data:
                record['month'] = record['month'].isoformat()
                for key, value in record.items():
                    if isinstance(value, Decimal):
                        record[key] = round(float(value), 2)  # display precision; CSV keeps exact values
            payload = json.dumps(data, separators=(',', ':')).replace('<', r'\u003c')
            (output / 'data.js').write_text('const observations = ' + payload + ';\n')
        print(path.stem, len(rows))


if __name__ == '__main__':
    with connect() as db:
        analyze(db)
    (ROOT / 'dashboard/data.js').write_bytes((EXPORTS / 'data.js').read_bytes())
