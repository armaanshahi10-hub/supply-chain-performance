# Supply Chain Performance & Financial Impact Analysis

**Where should a distribution team investigate late shipments first?** Standard Class led in late orders **(14,995)**. Second Class led in total days beyond schedule **(24,548)**. The choice depends on whether the team wants to reduce the number of exceptions or their duration.

[**Open live dashboard**](https://armaanshahi10-hub.github.io/supply-chain-performance/) · [**Excel model**](excel/shipment-impact.xlsx) · [**Executive brief**](reports/executive-summary.pdf) · [SQL queries](sql/)

**Tools** &nbsp; PostgreSQL · Python · pandas · Excel · HTML/CSS · JavaScript

Across 62,897 eligible orders, **57.31%** shipped late by the source definition. Those orders accounted for **20.13 million in gross sales**. The data do not identify the currency or establish any loss.

[![Dashboard comparing shipment timing, sales exposure and monthly performance](images/overview.png)](https://armaanshahi10-hub.github.io/supply-chain-performance/)

To explore offline, download the repository, extract the ZIP and open [dashboard/index.html](dashboard/index.html) in a browser. Compare **Count** with **Delay days**, then open [Investigation](images/investigation.png) to see where exposure is concentrated.

## Results by service

From January 2015 through January 2018, 36,048 orders exceeded their shipping schedule. They averaged 1.62 days late, with a one-day median. Delay days add up only the time beyond schedule.

| Shipping mode | Eligible | Late | Late rate | Delay days | Gross sales on late orders |
|---|---:|---:|---:|---:|---:|
| Standard Class | 37,632 | 14,995 | 39.85% | 22,532 | 8.36M |
| Second Class | 12,256 | 9,803 | 79.99% | 24,548 | 5.48M |
| First Class | 9,602 | 9,602 | 100.00% | 9,602 | 5.41M |
| Same Day | 3,407 | 1,648 | 48.37% | 1,648 | 0.88M |

## Management recommendations

1. **Verify the First Class schedule.** Every eligible order shows two actual days against one scheduled. Check the service mapping, cutoff rules and dispatch scans before assessing carrier performance. Excluding this service would lower the overall rate to 49.62%.
2. **Sample Standard Class in Western Europe and Central America.** These two groups contribute 4,470 late orders and 2.68M in gross exposure. Their late rates of 40.66% and 40.05% are close to the service average. Prioritize them for their volume. Compare on-time and late orders using warehouse release and pickup scans.
3. **Review Second Class commitments if delay duration matters most.** A late Second Class order averaged 2.50 days over schedule. Compare the two-day target with order cutoffs and dispatch history. Collect rework and service-credit costs before evaluating a pilot.
4. **Compare markets over matching periods.** Europe leads exposure at 5.98M. Pacific Asia has the highest raw rate at 57.68%. Rates span only 57.03% to 57.65% after applying common service weights. Request comparable months and route-level records before making regional performance decisions.

## Data and method

This independent portfolio case uses Fabian Constante, Fernando Silva and António Pereira (2019), [DataCo SMART Supply Chain for Big Data Analysis, Mendeley Data V5](https://doi.org/10.17632/8gx2fvg2k6.5), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The analysis selects fields, normalizes whitespace, filters shipment outcomes and aggregates records. The repository contains report aggregates and excludes the original CSVs and customer identities.

The [Python notebook](notebooks/01_initial_data_audit.ipynb) audits 180,519 lines, retains 15 of 53 fields and checks that shipment attributes agree within each order. [PostgreSQL](sql/00_orders.sql) sums the line amounts once per order, then excludes 2,855 canceled shipments, including suspected fraud. Actual shipping days above the schedule define a late order.

The dashboard divides late orders by eligible orders after filtering. [Investigation priorities](sql/11_priority.sql) rank region and service pairs by gross sales on late orders. The 200-order minimum limits swings from small samples. The top two pairs remain the same at 100 and 500 orders.

## Financial interpretation

Late orders account for **57.15% of eligible gross sales**. The after-discount estimate is 18.08 million. Neither figure measures the cost of delays.

The [Excel model](excel/shipment-impact.xlsx) tests a separate budget decision. A hypothetical 10% relative reduction would avoid 3,605 late orders at the same volume. At an assumed 12 cost units each, the break-even budget would be 43,260 units. The workbook lets a manager change both inputs and proposed spending.

## Interpretation limits

All 9,737 timestamp discrepancies involve 12-hour Same Day intervals. Calendar-day changes match the source. An elapsed-time comparison with a zero-day allowance would raise the overall rate to 60.11%. Only one market appears in 26 of 37 order months. Service timing and order spacing are unusually regular, and basket size changes sharply in late 2017. These patterns limit seasonal, causal and real-world performance claims.

See [KPI rules](docs/metrics.md) and [audit evidence](docs/validation.md) for sensitivity tests, financial definitions and limitations.

## Reproduce

Follow the [setup guide](docs/setup.md) for the original CSV, Python 3.13 and PostgreSQL 16. Once the source table exists, run from the repository root.

```sh
.venv/bin/python scripts/analyze.py
.venv/bin/python tests/validate.py
.venv/bin/python scripts/standalone.py
```

The workflow generates a Tableau-ready CSV and a portable HTML dashboard. The [clean-build test](tests/reproduce.py) uses a disposable cluster. The [browser tests](tests/dashboard.mjs) cover both report pages. The included Excel and PDF files can be reviewed independently.
