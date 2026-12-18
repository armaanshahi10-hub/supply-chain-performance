-- Largest late-order workloads by region and service, with a 200-order minimum.
-- Rates sit close to each service's average, so this ranks volume, not performance.
WITH segments AS (
  SELECT market,region,mode,count(*) AS orders,sum(late) AS late,
         avg(late) AS rate,sum(exposure) AS exposure
  FROM eligible_orders GROUP BY market,region,mode
), benchmark AS (
  SELECT *, sum(late) OVER w / sum(orders) OVER w AS mode_rate
  FROM segments WINDOW w AS (PARTITION BY mode)
)
SELECT *, 100*(rate-mode_rate) AS gap_pp,
       row_number() OVER (ORDER BY exposure DESC,late DESC,region,mode) AS priority
FROM benchmark WHERE orders>=200 ORDER BY priority;
