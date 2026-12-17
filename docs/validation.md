# Evidence and limits

## From items to orders

The original audit and independent checks agree on 180,519 unique item IDs, 65,752 orders, 53 source columns and 15 prepared columns. The allowlisted fields have zero missing values and zero conflicting order attributes. All 15 columns match the database in both directions, including row multiplicity. The notebook trimmed 17,925 region values. The reporting view additionally collapses a double space in South of USA. Every region maps to a single destination market.

Sales match price times quantity within 0.00002290 source units per line. Order Item Total plus item discount matches Sales within 0.01001355. The dictionary describes a total per order, but this relationship holds on individual lines. Treat it as a discounted line amount and retain source precision. Do not reconstruct it from the discount rate. All-line controls are 36,784,735.013379846 gross and 33,054,402.380216615 discounted. Eligible amounts are 35,214,429.653478296 and 31,644,665.075944044.

The original table needs no expansion. The audit used price and discount to check line arithmetic without exporting those fields. Category varies within 44,563 orders. Splitting an order across categories would require explicit attribution. Profit varies within 45,902 orders and duplicates the benefit field on each line. Neither establishes incremental cost due to delay. Customer information and clickstream records add no evidence for this decision.

## Shipment interpretation

- All 1,367 CANCELED and 1,488 SUSPECTED_FRAUD orders are labeled Shipping canceled. No other status has that label. Canceled records can still have timestamps and positive overruns. Their flag is zero. Including them would depress the observed rate.
- Late delivery and the binary flag agree exactly with a positive overrun after cancellation treatment. Shipment events are distinct from payment status. Limiting the sample to the 21,716 COMPLETE orders gives 57.66% late.
- No shipment predates its order. Calendar-date subtraction reproduces actual days everywhere. The 9,737 mismatching lines represent 3,571 Same Day orders. Each interval is exactly 12 hours. Among 3,407 eligible orders, 1,759 stay on the same date and 1,648 cross midnight. All are retained. With elapsed time above zero treated as late, 37,807 orders would be late overall (60.11%). Removing Same Day gives 57.82%.
- The dictionary calls the end timestamp shipment and mixes shipment and delivery wording for scheduled days. There is no proof of customer receipt, service contract, time zone or business-day rule. Metrics describe the supplied convention.

## Comparisons that change the decision

| Check | Result | Interpretation |
|---|---|---|
| Mechanical timing | 55,093 of 65,751 consecutive order gaps are exactly 21 minutes. Every eligible First Class interval is two days. | Validate extraction rules. The source generation process is unknown. |
| Exposure and volume | Western Europe contributes 5,585 late orders across services (15.49%). Central Africa has the highest rate at 60.04% on 533 orders. | A high rate and a large exception workload answer different questions. |
| Priority stability | Screens at 100, 200 and 500 orders retain 72, 58 and 37 pairs. The top two stay the same. | Western Europe and Central America lead on Standard Class exposure. Their service gaps are +0.81 and +0.20 percentage points. |
| Rate exceptions | Central Africa Standard Class has 141 late of 318, 4.49 points above the service rate, with 82,934 in gross exposure. | Review a sample if looking for unusual frequency. Small cells and multiple comparisons make this exploratory. |
| Market mix | Raw rates span 56.55% to 57.68%. Weighting each market’s mode rates by overall mode frequencies narrows the spread to 0.62 points. | This adjustment leaves period differences unresolved. Europe has 18 observed months and Africa six. |
| Dates | All calendar days appear in each of 37 order months. Last order January 31, 2018. Last shipment February 6. | Calendar coverage does not guarantee complete capture. February is a partial shipping month and is excluded from order trends. |
| Seasonality | Monthly rates range from 55.04% in April 2017 to 59.86% in June 2016. Pooled calendar months in 2015–17 range from 56.11% to 57.87%. | Three cycles, changing markets and a shift from 3.01 lines per order in September 2017 to one in November limit seasonal interpretation. |
| Value bands | The highest gross quartile is 56.68% late versus 57.25% for the lowest, yet carries 9.29M of exposure. | Value concentrates exposure without a clear increase in frequency. Exact tied amounts stay together. Display rounding can make endpoints appear equal. |

## Verification record

- Manual traces covered an early single line, a four-line order with 699.85000994 gross counted once at one day late, a canceled six-day shipment against four days, a two-day First Class order and a Same Day order spanning 23:30 to 11:30. No customer records are included here.
- `tests/validate.py` independently compares raw and prepared fields, PostgreSQL rows, eligibility, rates, timing, gross and discounted totals, common weights, seasonal pools, value bands, rankings and all 796 dashboard groups. Decimal controls are exact. Browser and workbook numeric checks allow 0.000001 for floating-point conversion. Workbook check differences must round to zero at two decimals.
- `tests/reproduce.py` reproduced the prepared file, all 15 CSVs and dashboard data byte for byte on a fresh isolated cluster. No refresh of the existing table was needed.
- Chrome and Playwright WebKit exercised the standalone HTML and the extracted Pages tree under a repository subpath. Checks included all markets, regions and services individually, combined filters, no orders, no late orders, tied leaders, all four service measures, date bounds, reset, keyboard navigation, contrast, heatmap cells and the five priorities. Layout checks covered widths from 320 to 1,440 CSS pixels. These are desktop browser tests with simulated viewport sizes. They do not establish behavior on every device or public network.
- The Excel file reopened with seven sheets, three charts and 11 matching controls. Scenario tests covered zero, missing and invalid inputs. A temporary copy in Microsoft Excel recalculated estimated net savings from 13,260 to -8,376 when the relative reduction fell from 10% to 5%. Both are illustrative cost units.
- The one-page PDF was rendered for visual inspection. These checks validate this snapshot. The data do not establish completeness outside the file, causality or returns from an intervention.
