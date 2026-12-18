# Methodology, checks and limits

## Definitions

| Measure | Rule |
|---|---|
| Unit | One distinct order. The ten order-level fields must agree on every line; `sql/00_orders.sql` stops if they do not. Line `Sales` are summed once per order. |
| Eligible | Excludes `Shipping canceled`, which covers all 1,367 CANCELED and 1,488 SUSPECTED_FRAUD orders. 62,897 orders remain. |
| Late | Actual shipping days greater than scheduled days. This matches the source's `Late_delivery_risk` flag exactly on eligible orders. |
| Delay | Actual minus scheduled days, averaged over late orders only (mean 1.62, median 1). |
| Exposure | Gross `Sales` on late orders (20.13M, 57.15% of eligible gross). Currency is not stated. It is not a loss. |
| Promise reset | Late if actual days exceed a new promise: 2 days for First Class, 4 for Second Class, unchanged for the others (`sql/10_scenarios.sql`). |

## How the root cause was found

[Notebook 02](../notebooks/02_root_cause.ipynb) runs each step and asserts its totals against the SQL exports.

1. **Actual days by service.** Standard and Second Class orders each spread almost evenly over 2–6 days (mean 3.99 and 4.00). First Class always takes 2 days. Same Day takes 0 or 1 calendar day.
2. **Promise vs process.** Second Class promises 2 days against that 2–6 day process, so 80% are late. Standard promises 4, so 40% are late. First Class promises 1 and is 100% late.
3. **Same Day.** Every Same Day shipment is recorded exactly 12 hours after the order. Orders placed at or after noon cross midnight and count as late (1,648 of 3,407).
4. **Other factors.** Within Standard and Second Class (First Class is always late), chi-square tests show no relationship between lateness and market, region or order status (all p ≥ 0.20). Across order months p = 0.97. Market late rates sit within 1.2 points of each other, inside their 95% margins.

## Alternative definitions

| Rule | Late rate |
|---|---:|
| Source definition (used throughout) | 57.31% |
| Promises reset to the process | 34.26% |
| One day of grace | 23.72% |
| Elapsed time instead of calendar days | 60.11% |
| COMPLETE orders only | 57.66% |
| Without First Class | 49.62% |

## Financial model

[`excel/shipment-impact.xlsx`](../excel/shipment-impact.xlsx) is built by [`scripts/workbook.py`](../scripts/workbook.py) from the SQL dashboard extract. Every result is a formula over the Data sheet, so changing a blue input cell recalculates the model.

- **Cost of a late order** = service cost (contacts, credits, expediting) + share of customers lost × future orders lost × average late order value × margin. Defaults of 15, 2%, 3 and 12% give 19.02 per late order and 222,367 a year. These are assumptions, not data.
- **Three levers:** reset promises; make a share of Second Class orders faster; give after-noon Same Day orders a next-day promise. Each shows late orders avoided per year, the new late rate, benefit, cost, net and break-even cost.
- The **Checks** sheet compares eight workbook totals with the SQL exports.

## Limits

- The data look partly generated. Shipping days are spread almost uniformly, 55,093 of 65,751 consecutive order gaps are exactly 21 minutes, and First Class never varies. Treat the findings as a demonstration of method, not as facts about a real company.
- The dataset records shipment, not customer receipt. It has no carrier, warehouse or cost data, and no time zones.
- Only one market appears in 26 of 37 order months, so market and seasonal comparisons rest on short, different periods.
- All costs and churn values in the workbook are assumptions to be replaced with real figures.

## Verification

`tests/validate.py` rebuilds orders from the prepared CSV with pandas, independently of SQL. It checks the headline figures, each service's late rate and actual days, the promise-reset count, the Same Day noon rule, dashboard totals and the workbook's checks. Earlier versions of the project were also reproduced on a fresh PostgreSQL cluster and the dashboard was tested in Chrome and WebKit; those scripts are kept locally rather than in the repository.
