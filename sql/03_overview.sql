-- One denominator per order. Zero delays do not enter the mean or median.
SELECT count(*) AS orders, sum(late) AS late, avg(late) AS rate,
       sum(delay) AS days, avg(nullif(delay,0)) AS mean_delay,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY delay) FILTER (WHERE late=1) AS median_delay,
       sum(gross) AS gross, sum(exposure) AS exposure, sum(exposure)/sum(gross) AS exposure_share,
       sum(discounted) AS discounted, sum(discounted) FILTER (WHERE late=1) AS late_discounted
FROM eligible_orders;
