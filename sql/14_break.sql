-- Check for a composition change where the monthly order count jumps.
SELECT month,count(*) AS orders,avg(items) AS lines_per_order,
       avg(gross) AS mean_gross, avg(late) AS rate
FROM eligible_orders WHERE month >= DATE '2017-08-01' GROUP BY month ORDER BY month;
