"""Recompute the headline results with pandas and compare them with every published output.

Inputs: the prepared CSV, the SQL exports from scripts/analyze.py, dashboard/data.js
and excel/shipment-impact.xlsx. No database connection is needed.
"""
import json
from pathlib import Path

import openpyxl
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
EXPORTS = ROOT / 'data/exports'


def check(label, actual, expected, tolerance=1e-6):
    ok = abs(float(actual) - float(expected)) <= tolerance
    print(f"{'OK ' if ok else 'FAIL'} {label}: {actual} vs {expected}")
    assert ok, label


def export(name):
    return pd.read_csv(EXPORTS / f'{name}.csv')


# 1. Independent rebuild: lines -> orders -> eligible orders.
lines = pd.read_csv(ROOT / 'data/prepared/dataco_order_items.csv', parse_dates=['order_date'])
keys = ['order_id', 'order_date', 'shipping_days_actual', 'shipping_days_scheduled',
        'delivery_status', 'shipping_mode', 'order_region', 'market', 'order_status']
orders = lines.groupby(keys, as_index=False).agg(gross=('sales', 'sum'))
assert orders.order_id.is_unique, 'order attributes conflict across lines'
eligible = orders[(orders.delivery_status != 'Shipping canceled')
                  & ~orders.order_status.isin(['CANCELED', 'SUSPECTED_FRAUD'])].copy()
eligible['late'] = eligible.shipping_days_actual > eligible.shipping_days_scheduled
late = eligible[eligible.late]

overview = export('03_overview').iloc[0]
check('eligible orders', len(eligible), 62897, 0)
check('late orders', eligible.late.sum(), overview.late, 0)
check('late rate', eligible.late.mean(), overview.rate)
check('mean delay', (late.shipping_days_actual - late.shipping_days_scheduled).mean(), overview.mean_delay)
check('gross on late orders', late.gross.sum(), overview.exposure, 0.01)

# 2. Each service ships on the same process; only the promise differs.
modes = export('04_modes').set_index('mode')
for mode, group in eligible.groupby('shipping_mode'):
    check(f'{mode} late rate', group.late.mean(), modes.loc[mode, 'rate'])
    check(f'{mode} actual days', group.shipping_days_actual.mean(), modes.loc[mode, 'actual'])

# 3. Scenario: First Class promise 2 days, Second Class 4 days.
promise = eligible.shipping_mode.map({'First Class': 2, 'Second Class': 4})
reset = eligible.shipping_days_actual > promise.fillna(eligible.shipping_days_scheduled)
scenarios = export('10_scenarios').iloc[0]
check('late after promise reset', reset.sum(), scenarios.reset_promise_late, 0)
same_day = eligible[eligible.shipping_mode == 'Same Day']
check('Same Day late = ordered after noon',
      (same_day.late == (same_day.order_date.dt.hour >= 12)).mean(), 1)

# 4. The dashboard extract adds back to the same totals.
text = (ROOT / 'dashboard/data.js').read_text()
cube = pd.DataFrame(json.loads(text[text.index('['):text.rindex(']') + 1]))
check('dashboard orders', cube.orders.sum(), len(eligible), 0)
check('dashboard late', cube.late.sum(), overview.late, 0)
check('dashboard actual days', (cube.actual * cube.orders).sum(), eligible.shipping_days_actual.sum(), 0)
check('dashboard exposure', cube.exposure.sum(), overview.exposure, 15)  # values rounded to cents

# 5. The workbook's own checks passed when Excel last calculated it.
book = openpyxl.load_workbook(ROOT / 'excel/shipment-impact.xlsx', data_only=True)
results = [row[0] for row in book['Checks'].iter_rows(min_row=7, max_row=14, min_col=6, max_col=6,
                                                     values_only=True)]
assert results == ['OK'] * 8, results
check('workbook late rate', book['Summary']['C8'].value, overview.rate)
check('workbook reset rate', book['Scenarios']['D35'].value, scenarios.reset_promise_rate)
print('All checks passed.')
