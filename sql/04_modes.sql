-- Which service has the most exceptions and which has the highest frequency?
SELECT mode, count(*) AS orders, sum(late) AS late, avg(late) AS rate,
       sum(late)/sum(sum(late)) OVER () AS late_share, avg(scheduled) AS scheduled,
       avg(actual) AS actual, avg(nullif(delay,0)) AS mean_delay, sum(exposure) AS exposure,
       sum(delay) AS days
FROM eligible_orders GROUP BY mode ORDER BY late DESC;
