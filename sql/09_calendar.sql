-- Limit comparisons to full years. A range shows within-month variation across years.
WITH cohorts AS (
  SELECT month, count(*) AS orders, sum(late) AS late, avg(late) AS rate
  FROM eligible_orders WHERE month < DATE '2018-01-01' GROUP BY month
)
SELECT extract(month FROM month) AS calendar_month, count(*) AS years,
       sum(late)/sum(orders) AS pooled_rate, min(rate) AS low, max(rate) AS high
FROM cohorts GROUP BY 1 ORDER BY 1;
