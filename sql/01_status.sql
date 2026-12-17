-- Which processing statuses are excluded? Compare COMPLETE with the broader base.
SELECT order_status, eligible, delivery_status = 'Shipping canceled' AS canceled,
       count(*) AS orders, sum(items) AS lines, sum(gross) AS gross,
       avg(late_delivery_risk) FILTER (WHERE eligible) AS late_rate
FROM orders GROUP BY 1,2,3 ORDER BY orders DESC;
