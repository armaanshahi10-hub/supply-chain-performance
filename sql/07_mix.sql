-- Direct standardization: apply the same overall mode weights to each market.
WITH weights AS (
  SELECT mode, count(*) / sum(count(*)) OVER () AS weight FROM eligible_orders GROUP BY mode
), local_rates AS (
  SELECT market, mode, count(*) AS orders, sum(late) AS late, avg(late) AS rate
  FROM eligible_orders GROUP BY market,mode
)
SELECT market, sum(late)/sum(orders) AS raw_rate, min(orders) AS smallest_cell,
       CASE WHEN count(*)=(SELECT count(*) FROM weights)
            THEN sum(rate * weight) END AS common_mix_rate
FROM local_rates JOIN weights USING(mode) GROUP BY market ORDER BY raw_rate DESC;
