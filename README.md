# Manufacturing Supply Chain Analytics

PostgreSQL is loaded and ready for your own queries. Setup stops at a validated
order-item table; analytical SQL, KPI definitions, findings, and dashboards are left to you.

## Connect

Next time in VS Code:

1. Open the project folder with **File → Open Folder**.
2. Choose **Terminal → New Terminal**. Run the two commands below from the project root.
3. At the PostgreSQL prompt, run the connection test below, then write your own queries.

No extension, virtual-environment activation, package installation, or notebook rerun
is needed to reconnect. The first command starts the existing server if necessary;
the second opens its SQL prompt.

```sh
.venv/bin/python scripts/postgres.py start
.venv/bin/python scripts/postgres.py psql
```

Simple connection test at that SQL prompt:

```sql
SELECT current_database(), 1 AS connection_ok;
```

Expected: `manufacturing_supply_chain` and `1`. Use `\q` to leave the SQL prompt.

`start` is safe when the server is already running. After a restart of your Mac,
run it again. Data persists in `.local/pgdata`. To stop the server:

```sh
.venv/bin/python scripts/postgres.py stop
```

| Connection setting | Value |
| --- | --- |
| Host | `127.0.0.1` (local machine only) |
| Port | `5432` |
| Database | `manufacturing_supply_chain` |
| User | `supply_chain` |
| Password | Generated locally; stored in `.local/pgpass` (private file) |
| Table | `public.dataco_order_items` |

The helper supplies the password file automatically. For another PostgreSQL client,
use the settings above and the password in that file. For a direct `psql` connection:

```sh
export PGPASSFILE="$PWD/.local/pgpass"
.local/postgres-bundle/pgserver/pginstall/bin/psql \
  'postgresql://supply_chain@127.0.0.1:5432/manufacturing_supply_chain'
```

## What is in the table

**One row is one order item (a line within an order), which can contain multiple units.**
`order_item_id` is unique and is the primary key. `order_id` repeats across items;
the table has an index on it. The order-level fields checked by the notebook are
consistent within each order.

| Columns | Meaning |
| --- | --- |
| `order_item_id`, `order_id` | Unique line identifier and its parent order identifier |
| `order_date`, `shipping_date` | Source order and shipment timestamps, without timezone information |
| `shipping_days_actual` | Source “Days for shipping (real)” |
| `shipping_days_scheduled` | Source “Days for shipment (scheduled)” |
| `delivery_status` | Source delivery label, including canceled shipments |
| `late_delivery_risk` | Source binary late-delivery indicator; retained as supplied |
| `shipping_mode` | Source shipping service class |
| `order_region`, `market` | Destination region and broader market; surrounding whitespace removed |
| `order_status` | Source order processing/status label |
| `quantity` | Number of units on the item row |
| `sales` | Source `Sales` value for the line, preserved as exact PostgreSQL `numeric` |
| `order_item_total` | Separate source `Order Item Total` amount on the item row; also exact `numeric` |

The original data dictionary is
`data/raw/DataCo SMART Supply Chain/DescriptionDataCoSupplyChain.csv`.
No currency or business revenue definition is imposed here. Both sales amount fields,
all order statuses, and all delivery labels are retained so you can decide their use.

**Data-quality note:** 9,737 item rows have a 12-hour difference between elapsed
order/shipping timestamps and the source actual-shipping-days field. Both source
fields remain intact; no dates or shipping-day values were corrected. All 15 prepared
fields are nonmissing and parse successfully. Region whitespace was trimmed on 17,925 rows.

## Verified setup

The full raw file parsed with `latin-1`: **180,519 data rows, 53 unique columns**,
with no malformed row widths. It was never written to. Its SHA-256 before and after setup:

```text
fa6d022ed437155e1a2f0378710602848703c8a7f203f7ff5d77805bf8480aa6
```

The prepared file is `data/prepared/dataco_order_items.csv`: all source rows with
only the 15 columns above (about 25 MB). Customer identities, customer IDs, contact
details, credentials, addresses, and coordinates are excluded by an explicit allowlist.
No rows were sampled, dropped, deduplicated, or filtered by status.

| Control | Prepared CSV | Committed PostgreSQL table |
| --- | ---: | ---: |
| Rows | 180,519 | 180,519 |
| Distinct orders | 65,752 | 65,752 |
| Exact sum of source `Sales` | 36784735.013379846 | 36784735.013379846 |

These are setup reconciliation controls, not business KPIs. Decimal source values
were preserved without rounding to cents or converting to binary floating point.
The notebook also rereads the prepared CSV and checks its totals, and verifies the
committed table through a separate connection. Machine-readable evidence is in
`data/prepared/setup_verification.json`.

## Reuse the notebook

Open `notebooks/01_initial_data_audit.ipynb` in VS Code and choose the project's
`.venv/bin/python` kernel. Run top to bottom, or execute the same notebook from Terminal:

```sh
.venv/bin/python scripts/postgres.py start
.venv/bin/python scripts/run_setup.py
```

The existing starter notebook was updated in place. It checks the entire CSV before
Pandas loads the allowlisted columns. If the shape differs, it stops and identifies
`data/raw/DataCo SMART Supply Chain/DataCoSupplyChainDataset.csv` as the file to replace.
It then checks IDs, field types, missingness, dates, ranges, and consistency within orders,
prepares the CSV, and loads the table in a transaction. A reconciliation failure rolls
back the load. Rerunning refreshes only the setup-owned table; a same-named table
without the setup ownership marker is not overwritten.

The project's existing virtual environment was reused. Dependencies are recorded in
`requirements.txt`. If they need reinstalling:

```sh
.venv/bin/python -m pip install -r requirements.txt
```

PostgreSQL 16.2 binaries are isolated under `.local/postgres-bundle`; no system-wide
PostgreSQL or Docker installation was required. The native macOS ARM64 binaries came
from the [pgserver 0.1.4 binary wheel](https://pypi.org/project/pgserver/0.1.4/).
Only its native binary/library bundle is used; the Python 3.12 extension is not loaded
into this project's Python 3.13 environment. The downloaded wheel is retained under
`.local/downloads`, SHA-256:

```text
780fa89f26a960cca0215caf471e70848dd8597bd8ceaeba7faf42170278980c
```

Keep `.local` to retain the server, database, and connection credentials. `.gitignore`
excludes `.local/` (all PostgreSQL binaries, database files, and credentials), `.venv/`,
`data/raw/` (including the raw CSV), and generated CSVs under `data/prepared/`.
This folder currently has no `.git` repository; these exclusions apply when you
initialize one. The server listens only on loopback and uses password authentication.
