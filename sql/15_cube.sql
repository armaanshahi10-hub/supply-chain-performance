-- Additive measures only. Divide after filtering in the dashboard or Tableau.
SELECT month,market,region,mode,count(*) AS orders,sum(late) AS late,
       sum(delay) AS days,sum(exposure) AS exposure,sum(gross) AS gross,
       sum(actual) AS actual_days,sum(scheduled) AS scheduled_days
FROM eligible_orders GROUP BY month,market,region,mode ORDER BY 1,2,3,4;
