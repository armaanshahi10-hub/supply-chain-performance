-- Promise vs process: how many days does each service actually take?
-- Second and Standard Class share the same 2-6 day spread; only the promise differs.
SELECT mode, scheduled, actual, count(*) AS orders, sum(late) AS late,
       count(*)::numeric / sum(count(*)) OVER (PARTITION BY mode) AS share_of_mode,
       sum(exposure) AS exposure
FROM eligible_orders GROUP BY mode, scheduled, actual ORDER BY mode, actual;
