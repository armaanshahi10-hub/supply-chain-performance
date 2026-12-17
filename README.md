# Supply Chain Performance & Financial Impact Analysis

**Where should an operations director investigate shipment delays first?** Standard Class accounts for the most late orders. Second Class accounts for the most days late. A uniform First Class timing pattern makes the highest reported rate a data question first.

[One-page brief](reports/executive-summary.pdf) · [Excel model](excel/shipment-impact.xlsx) · [Investigation preview](images/investigation.png) · [SQL](sql/) · [Reproduce](docs/setup.md)

![Executive overview of order counts, monthly rates, service performance and sales exposure](images/overview.png)

**Try the dashboard.** Download the repository and open [dashboard/index.html](dashboard/index.html) in a browser. No server or login is required. Switch **Rate** to **Count**, then open **Investigation** and filter to Standard Class. Select a market to narrow the region choices.

## Executive summary

Across January 2015 through January 2018, **36,048 of 62,897 eligible orders** exceeded their scheduled shipping days (**57.31%**). Late orders averaged **1.62 days** over schedule, with a one-day median. They represented **20.13 million** in gross sales, or **57.15%** of eligible gross sales. The data identify shipment timing. Customer receipt, currency and financial losses remain unknown.

| Shipping mode | Eligible | Late | Late rate | Delay days | Gross sales on late orders |
|---|---:|---:|---:|---:|---:|
| Standard Class | 37,632 | 14,995 | 39.85% | 22,532 | 8.36M |
| Second Class | 12,256 | 9,803 | 79.99% | 24,548 | 5.48M |
| First Class | 9,602 | 9,602 | 100.00% | 9,602 | 5.41M |
| Same Day | 3,407 | 1,648 | 48.37% | 1,648 | 0.88M |

## Management recommendations

1. **Verify the First Class schedule.** Every eligible order shows two actual days against one scheduled. Check the service mapping, cutoff rules and dispatch scans before assessing carrier performance. Excluding this service would lower the overall rate to 49.62%.
2. **Sample Standard Class in Western Europe and Central America.** These two groups contribute 4,470 late orders and 2.68M in gross exposure. Their rates of 40.66% and 40.05% sit close to the service average. The workload makes them useful starting points. Compare on-time and late orders using warehouse release and pickup scans.
3. **Review Second Class commitments if delay duration matters most.** A late Second Class order averaged 2.50 days over schedule. Compare the two-day target with order cutoffs and dispatch history. Collect rework and service-credit costs before evaluating a pilot.
4. **Plan review capacity by market, cautiously.** Europe leads exposure at 5.98M. Pacific Asia has the highest raw rate at 57.68%. Rates span only 57.03% to 57.65% after applying common service weights. Request comparable months and route-level records before making regional performance decisions.

## Data and method

This independent portfolio case uses Fabian Constante, Fernando Silva and António Pereira (2019), [DataCo SMART Supply Chain for Big Data Analysis, Mendeley Data V5](https://doi.org/10.17632/8gx2fvg2k6.5), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The analysis selects fields, normalizes whitespace, filters shipment outcomes and aggregates records. The repository contains report aggregates and excludes source files and customer identities.

- **Python and pandas** audit 180,519 lines and 53 columns. The [notebook](notebooks/01_initial_data_audit.ipynb) keeps 15 fields, verifies item keys and checks order consistency. PostgreSQL stores source amounts as exact numeric values.
- **PostgreSQL** rolls up 65,752 distinct orders and excludes 2,855 canceled shipments, including suspected fraud. Fifteen queries use conditional aggregation, common table expressions, window functions and service-mix comparisons. Priority ranks gross exposure among region and service pairs with at least 200 eligible orders.
- **KPIs** divide late orders by eligible orders in the same selection. Actual shipping days above scheduled days define late. Only positive overruns enter mean delay. Gross exposure sums Sales on late lines. Summing Order Item Total gives an after-discount proxy of 18.08M.
- **HTML, CSS and JavaScript** recompute ratios from filtered totals. **Excel** reconciles historical measures and models an improvement budget. The default illustration assumes a 10% relative reduction, 12 cost units per avoided exception and 30,000 in total spend over equivalent volume. Break-even spend is 43,260 units. These assumptions and savings are hypothetical.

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

The workflow generates local CSVs including a Tableau-ready extract and a portable HTML dashboard. The [clean-build test](tests/reproduce.py) uses a disposable cluster. The [browser tests](tests/dashboard.mjs) cover both report pages. The included Excel and PDF files can be reviewed independently.
