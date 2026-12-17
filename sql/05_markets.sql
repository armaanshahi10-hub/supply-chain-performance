-- Bridge gross and discounted amounts, sorted by gross sales on late orders.
SELECT market, count(*) AS orders, sum(late) AS late, avg(late) AS rate,
       sum(gross) AS gross, sum(exposure) AS exposure, sum(discounted) AS discounted,
       sum(discounted) FILTER (WHERE late=1) AS late_discounted,
       sum(exposure)/sum(sum(exposure)) OVER () AS exposure_share,
       count(DISTINCT month) AS months
FROM eligible_orders GROUP BY market ORDER BY exposure DESC;
