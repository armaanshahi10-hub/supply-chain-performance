-- Separate the largest contributors from small groups with high rates.
SELECT market, region, count(*) AS orders, sum(late) AS late, avg(late) AS rate,
       sum(late)/sum(sum(late)) OVER () AS late_share, sum(exposure) AS exposure,
       count(*) >= 200 AS sufficient_volume,
       dense_rank() OVER (ORDER BY sum(late) DESC) AS volume_rank
FROM eligible_orders GROUP BY market,region ORDER BY volume_rank,region;
