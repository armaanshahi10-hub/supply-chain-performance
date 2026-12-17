# Measurement decisions

The unit of analysis is a distinct order. Before grouping, verify the ten shared fields agree on every line. Add Sales and Order Item Total across items exactly once. Keep canceled records in the audit.

| Measure | Rule and interpretation |
|---|---|
| Eligible | Exclude Shipping canceled and order statuses CANCELED or SUSPECTED_FRAUD. Other statuses can have shipment outcomes even when payment is unresolved. Check COMPLETE alone separately. |
| Late | Actual shipping days exceed scheduled days on eligible orders. Cross-check against Late delivery and the binary flag. The flag describes an outcome here. It cannot predict that outcome independently. |
| Late rate | Count late divided by count eligible in the same selection. Contribution uses all late orders in the comparison group as denominator. No observations means undefined. |
| Delay | Actual minus scheduled days, averaged or median **only among late orders**. These are calendar days. The dictionary identifies the shipping timestamp as shipment. There is no receipt scan, so this cannot measure customer arrival. |
| Gross exposure | Sum of line Sales on late orders before discounts. The companion discounted proxy sums Order Item Total. Neither establishes recognized revenue, loss, margin, refunds or currency. Aggregation assumes comparable source units across markets. |
| Period | Order month, inclusive. Check distinct days against calendar length. Compare calendar months across 2015–17 only. Retain January 2018 for totals and trend. February 2018 contains shipment dates only. |
| Geography | Destination market and region. Collapse repeated internal spaces for display. Neither field identifies an origin, warehouse or carrier. |
| Priority | Within the selection, require at least 200 eligible orders per region and mode. Rank by late gross sales, breaking ties by late count then name. Report volume, rate and difference from the same mode across selected regions. A large workload warrants review even at an ordinary rate. |

The 200-order screen limits unstable rankings. At a 50% rate, the simple independent-trial standard error would be about 3.5 percentage points. The data show mechanical patterns, so this is a presentation rule, not a statistical test. Check sensitivity at 100 and 500. Compare market rates after applying a common distribution of modes. Time, order mix and other unmeasured differences remain.

The dashboard recomputes each ratio from sums. A missing month is a gap. Group shares use the current filter population. Source amounts retain precision in SQL. Display rounding occurs after aggregation.
