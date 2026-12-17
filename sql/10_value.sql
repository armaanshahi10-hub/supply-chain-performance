-- Keep ties together. Derive cutoffs from whole-order gross amounts.
WITH cuts AS (
  SELECT percentile_disc(ARRAY[0.25,0.5,0.75]) WITHIN GROUP (ORDER BY gross) AS q
  FROM eligible_orders
), bands AS (
  SELECT CASE WHEN gross<=q[1] THEN 1 WHEN gross<=q[2] THEN 2
              WHEN gross<=q[3] THEN 3 ELSE 4 END AS band, gross, late, exposure
  FROM eligible_orders CROSS JOIN cuts
)
SELECT band, min(gross) AS low, max(gross) AS high, count(*) AS orders, sum(late) AS late,
       avg(late) AS rate, sum(gross) AS gross, sum(exposure) AS exposure
FROM bands GROUP BY band ORDER BY band;
