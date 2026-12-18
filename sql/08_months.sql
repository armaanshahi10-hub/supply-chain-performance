-- Order cohorts, with market coverage, basket size and prior-month change.
WITH monthly AS (
  SELECT month, count(*) AS orders, sum(late) AS late, avg(late) AS rate,
         count(DISTINCT market) AS markets, count(DISTINCT order_date::date) AS covered_days,
         sum(exposure) AS exposure, avg(items) AS lines_per_order
  FROM eligible_orders GROUP BY month
)
SELECT *, covered_days=extract(day FROM month+interval '1 month - 1 day') AS full_calendar,
       100*(rate-lag(rate) OVER (ORDER BY month)) AS change_pp
FROM monthly ORDER BY month;
