-- Additive measures only. Divide after filtering in the dashboard, Excel or a BI tool.
SELECT month,market,region,mode,actual,count(*) AS orders,sum(late) AS late,
       sum(delay) AS days,sum(exposure) AS exposure,sum(gross) AS gross,
       sum(scheduled) AS scheduled_days
FROM eligible_orders GROUP BY month,market,region,mode,actual ORDER BY 1,2,3,4,5;
