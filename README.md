# Supply Chain Performance & Financial Impact Analysis

**57% of orders ship late, but the warehouse isn't slow. The promises are wrong.** Second Class and Standard Class orders ship on the same 2–6 day process. Second Class promises 2 days, so 80% of its orders are late. If First and Second Class promised what the process actually delivers, the late rate would fall from **57.3% to 34.3%** without shipping a single order faster.

[**Live dashboard**](https://armaanshahi10-hub.github.io/supply-chain-performance/) · [**Excel model**](excel/shipment-impact.xlsx) · [**One-page brief**](reports/executive-summary.pdf) · [**Root-cause notebook**](notebooks/02_root_cause.ipynb) · [SQL](sql/)

**Tools** &nbsp; PostgreSQL · Python (pandas, SciPy, matplotlib) · Excel · JavaScript

![Orders by actual shipping days for each service, against the promised days](images/promise-vs-actual.png)

## Findings

Data: 62,897 eligible orders from the DataCo supply chain dataset, January 2015 to January 2018.

| Service | Promised days | Actual days (avg) | Late rate | Late orders |
|---|---:|---:|---:|---:|
| Standard Class | 4 | 4.0 | 39.8% | 14,995 |
| Second Class | 2 | 4.0 | 80.0% | 9,803 |
| First Class | 1 | 2.0 | 100.0% | 9,602 |
| Same Day | 0 | 0.5 | 48.4% | 1,648 |

1. **Second Class pays for a speed it doesn't get.** Its orders take the same time as Standard Class (4.0 days on average, spread evenly from 2 to 6).
2. **First Class is late by design.** Every order takes exactly 2 days against a 1-day promise.
3. **Same Day has a hidden noon cutoff.** Every Same Day order ships 12 hours after it is placed. Orders placed after noon land on the next calendar day and count as late. That explains all 1,648 late Same Day orders.
4. **Geography isn't the problem.** Within Standard and Second Class, late rates do not differ by market, region or order status beyond what chance would produce (chi-square p ≥ 0.20 in every test), and the monthly rate is flat (p = 0.97). Spending on a "worst region" would chase noise.

## Recommendations and their value

The [Excel model](excel/shipment-impact.xlsx) values three fixes per year. All costs are assumptions you can change in the blue input cells. With the defaults (19.02 per late order: service contacts plus a small share of customers lost):

| Fix | Late orders avoided / year | New late rate | Net benefit / year |
|---|---:|---:|---:|
| Reset First and Second Class promises (2 and 4 days) | 4,702 | 34.3% | 89,427 |
| Give after-noon Same Day orders a next-day promise | 534 | 54.7% | 5,166 |
| Make half of Second Class one day faster (60,000 / year) | 393 | 55.4% | −52,530 |

**Reset the promises first.** It costs almost nothing and removes the most late orders. At these assumptions a faster Second Class breaks even only if it costs under about 7,470 a year; the workbook's sensitivity table shows how the cost of late orders changes with the assumptions. Resetting the Second Class promise also removes its speed advantage over Standard, so the business would need to reprice it or fix the process. That is a decision the data alone can't make.

## Dashboard

![Dashboard overview](images/overview.png)

The [live dashboard](https://armaanshahi10-hub.github.io/supply-chain-performance/) filters by month, market, region and service. The trend chart shows the range expected from chance, and the region heatmap colours only cells that differ from their service's average by more than chance, so a reader can't mistake noise for a problem. The dashboard also runs offline from [dashboard/index.html](dashboard/index.html).

## How it was built

1. **Audit** ([notebook 01](notebooks/01_initial_data_audit.ipynb)). Checked all 180,519 order lines and 53 columns, kept 15 fields with no customer data, and loaded them into PostgreSQL.
2. **SQL** ([sql/](sql/)). Rolled lines up to orders, excluded 2,855 canceled and suspected-fraud orders, and computed each result in a numbered query.
3. **Root cause** ([notebook 02](notebooks/02_root_cause.ipynb)). Compared promised and actual days, tested other factors with chi-square, and modeled the promise reset.
4. **Model and reporting.** Built the Excel model with live formulas over the SQL extract, the dashboard, and the one-page brief.
5. **Checks** ([tests/validate.py](tests/validate.py)). Rebuilt the results independently with pandas and compared them with the SQL, the dashboard and the workbook.

**AI assistance.** AI coding assistants (OpenAI Codex and Anthropic Claude) wrote much of the code, drafted parts of the text, and helped test and audit the work. I set the question and direction, reviewed the outputs against the data, and am responsible for the conclusions.

## Limits

- The data appear partly generated. Shipping times are spread almost evenly, 84% of consecutive orders are placed exactly 21 minutes apart, and First Class never varies. Read the results as a worked method, not facts about a real company.
- The dataset records shipment, not delivery to the customer. It has no carrier, warehouse or cost data.
- Only one market appears in 26 of the 37 months, so time and market comparisons cover different periods.
- Financial values are illustrative. Sales currency is not stated, and the cost of a late order is an assumption.

Definitions, alternative late-order rules and all checks are in [docs/methodology.md](docs/methodology.md).

## Reproduce

Download the source data and set up PostgreSQL as described in [docs/setup.md](docs/setup.md). Then run:

```sh
.venv/bin/python scripts/analyze.py
.venv/bin/python scripts/workbook.py
.venv/bin/python tests/validate.py
```

Source: Constante, Silva & Pereira (2019), [DataCo SMART Supply Chain for Big Data Analysis](https://doi.org/10.17632/8gx2fvg2k6.5), Mendeley Data V5, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The repository holds only aggregates.
