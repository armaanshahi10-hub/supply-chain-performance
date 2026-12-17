# Reproduction guide

Run commands from the repository root. The saved dashboard, Excel report and PDF work without Python or PostgreSQL. For analysis, use a dedicated database. No setup step requires a cloud service.

## New checkout

1. Use Python 3.13 and a running PostgreSQL 16 server. The commands below assume local Unix socket authentication and permission to create a database. For an existing server use a dedicated empty database, configure authentication through libpq and set `DATABASE_URL` to its connection URI. Keep secrets outside the repository.
2. Obtain the order CSV and dictionary from [DataCo V5](https://doi.org/10.17632/8gx2fvg2k6.5). Place `DataCoSupplyChainDataset.csv` and `DescriptionDataCoSupplyChain.csv` under `data/raw/DataCo SMART Supply Chain/`. Ignore clickstream logs. The audit requires the original Latin-1 file.
3. Run the following once on a new installation. The loader executes and saves the notebook. It creates the table or transactionally refreshes **only** the marked setup-owned table. Use a role with schema creation and temporary table privileges.

```sh
python3.13 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
createdb manufacturing_supply_chain
export DATABASE_URL='postgresql:///manufacturing_supply_chain'
.venv/bin/python scripts/run_setup.py
```

The local helper described below is optional and its binaries are excluded from Git. On a new checkout continue with the same `DATABASE_URL` in the current shell. With the original bundle, leave that variable unset to use its private password file.

## Run analysis and validate

```sh
.venv/bin/python scripts/analyze.py
.venv/bin/python tests/validate.py
.venv/bin/python scripts/standalone.py
```

The first command creates temporary views and an indexed temporary table inside one repeatable-read session, runs queries 01–15 and writes aggregate CSVs to `data/exports/`. It updates `dashboard/data.js`. The second checks the fixed source snapshot against PostgreSQL, exported aggregates and the included workbook. The third creates `outputs/shipment-performance.html` for offline demonstrations.

For manual SQL use `psql "$DATABASE_URL"` or the bundle helper below. Run `\i sql/00_orders.sql` once per fresh session, then any numbered query, for example `\i sql/11_priority.sql`. Closing the connection clears the analytical objects.

For an isolated test on macOS or Linux, run `.venv/bin/python tests/reproduce.py` after the analysis. This needs the local binary bundle or PostgreSQL tools discoverable through `pg_config`. It creates a temporary cluster using a private socket, runs a copy of the notebook against the original read-only source, compares output bytes and stops the temporary server. Use an ordinary user account. The test never connects to the original cluster.

## Reports and optional tooling

- **Dashboard**. Open `dashboard/index.html` with its sibling files intact. For browser checks use Node 24, Playwright 1.62.1 and Chrome. Install Playwright in a clean checkout with `npm install --no-save --package-lock=false playwright@1.62.1`. Run `node tests/dashboard.mjs` for the local files or `node tests/dashboard.mjs outputs/shipment-performance.html` for the one-file report. Add `--capture` to update the screenshots.
- **Tableau**. Connect to `data/exports/15_cube.csv`. Use month as a date, market, region and mode as dimensions, `SUM([late])/SUM([orders])` as the rate, `SUM([days])/SUM([late])` for mean delay when late count is positive and `SUM([exposure])` for late gross sales. The 796 rows represent observed combinations, including some with very few orders. Leave absent periods blank.
- **Excel**. The supplied XLSX is standalone. Open Scenario to edit C6:C8 and E12:E16. The optional `node scripts/workbook.mjs` rebuild uses Node 24 with `@oai/artifact-tool` 2.8.261 from the authoring runtime. That package may be unavailable outside the runtime. The analytical pipeline and workbook checks run independently. To trace without it, match Markets to 05, Shipping to 04, Exposure to 10 and Checks to 03. The model rounds avoided orders once, multiplies by unit cost and subtracts initiative spend.
- **PDF**. With ReportLab 4.4.10 available, run `python scripts/brief.py`. The brief combines SQL values with editorial text specific to this snapshot. Review the conclusions and labels before using another data version.


## Static hosting and review

Run `.venv/bin/python tests/publication.py` in the Git checkout to check the staged file list, commit history, local Markdown links and dashboard allowlist. Review new notebook outputs and binary metadata manually. The scan cannot detect every kind of sensitive content.

GitHub Pages can serve the root of a dedicated `gh-pages` branch containing only the contents of [dashboard](../dashboard/). The branch is derived with `git subtree split --prefix=dashboard`. Its root tree must match `HEAD:dashboard`. The `.nojekyll` marker keeps the site static. No custom workflow, credentials in the site or server application are needed. The main branch retains the report files and full source history.

For a local test, run `node tests/dashboard.mjs --pages`. It starts a temporary loopback server under `/supply-chain-performance/`, serves only the four web assets and checks that private and unrelated paths return 404. To check an extracted Pages tree set `PAGES_DIR` to its root. Run `npx playwright install webkit` once for optional WebKit coverage and add `--webkit` to either test.

## Reconnect with the original optional Mac bundle

Only use this section if the ignored local binary bundle and cluster are already present.

1. Open the project folder with **File → Open Folder**.
2. Choose **Terminal → New Terminal**. Run the two commands below from the project root.
3. At the PostgreSQL prompt, run the connection test below, then load the views as described above.

No notebook rerun is needed to reconnect. The first command starts the existing server if necessary;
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

## Refresh only when rebuilding the input table

Open `notebooks/01_initial_data_audit.ipynb` in VS Code and choose the project's
`.venv/bin/python` kernel. Run top to bottom, or execute the same notebook from Terminal:

```sh
.venv/bin/python scripts/postgres.py start
.venv/bin/python scripts/run_setup.py
```

The notebook checks the entire CSV before
Pandas loads the allowlisted columns. If the shape differs, it stops and identifies
`data/raw/DataCo SMART Supply Chain/DataCoSupplyChainDataset.csv` as the file to replace.
It then checks IDs, field types, missingness, dates, ranges, and consistency within orders,
prepares the CSV, and loads the table in a transaction. A reconciliation failure rolls
back the load. Rerunning refreshes only the setup-owned table; a same-named table
without the setup ownership marker is not overwritten.

The original environment used Python 3.13.7. Dependencies are recorded in
`requirements.txt`. If they need reinstalling:

```sh
.venv/bin/python -m pip install -r requirements.txt
```

PostgreSQL 16.2 binaries are isolated under `.local/postgres-bundle`; no system-wide
PostgreSQL or Docker installation was required. The native macOS ARM64 binaries came
from the [pgserver 0.1.4 binary wheel](https://pypi.org/project/pgserver/0.1.4/).
Only its native binary/library bundle is used; the Python 3.12 extension is not loaded
into this project's Python 3.13 environment. The original wheel was retained under
`.local/downloads`, SHA-256:

```text
780fa89f26a960cca0215caf471e70848dd8597bd8ceaeba7faf42170278980c
```

Keep `.local` to retain the server, database, and connection credentials. `.gitignore`
excludes `.local/` (all PostgreSQL binaries, database files, and credentials), `.venv/`,
`data/raw/` (including the raw CSV), and generated CSVs under `data/prepared/`.
