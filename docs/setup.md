# Reproduction guide

The dashboard, Excel workbook and PDF work without any setup. To rerun the analysis you need Python 3.13 and PostgreSQL 16. Run every command from the repository root.

## 1. Get the data

Download `DataCoSupplyChainDataset.csv` and `DescriptionDataCoSupplyChain.csv` from [DataCo V5](https://doi.org/10.17632/8gx2fvg2k6.5). Put them in `data/raw/DataCo SMART Supply Chain/`. The raw files are not in the repository.

## 2. Install and load

```sh
python3.13 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
createdb manufacturing_supply_chain
export DATABASE_URL='postgresql:///manufacturing_supply_chain'
.venv/bin/python scripts/run_setup.py
```

`run_setup.py` executes [notebook 01](../notebooks/01_initial_data_audit.ipynb). It audits the raw file (180,519 lines × 53 columns), writes a 15-column prepared CSV and loads it into `public.dataco_order_items`. It refuses to overwrite a table it did not create.

On the author's Mac, `scripts/postgres.py start` runs a project-local server instead; it is optional.

## 3. Analyze, build and check

```sh
.venv/bin/python scripts/analyze.py
.venv/bin/python scripts/workbook.py
.venv/bin/python tests/validate.py
```

- `analyze.py` runs `sql/01`–`sql/11` in one session and writes CSVs to `data/exports/` and the dashboard data to `dashboard/data.js`.
- `workbook.py` rebuilds `excel/shipment-impact.xlsx` from those exports. Open and save it once in Excel so the formulas store their values.
- `validate.py` recomputes the results with pandas and compares them with the SQL, the dashboard and the workbook.

Optional: `scripts/brief.py` regenerates the PDF from the exports and the saved workbook, and `scripts/standalone.py` writes a one-file copy of the dashboard to `outputs/`. Run [notebook 02](../notebooks/02_root_cause.ipynb) for the root-cause analysis.

## Manual SQL

Open `psql "$DATABASE_URL"`, run `\i sql/00_orders.sql` once per session, then any numbered query, for example `\i sql/06_promise.sql`. The analytical objects are temporary and disappear when you disconnect.

## Tableau

Connect to `data/exports/11_dashboard_extract.csv`. Month, market, region, mode and actual days are dimensions. Use `SUM([late])/SUM([orders])` for the late rate and `SUM([days])/SUM([late])` for the mean delay.

## Hosting

GitHub Pages serves the `gh-pages` branch, made with `git subtree split --prefix=dashboard`.
