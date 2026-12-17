-- Separate calendar-day counts from fractional elapsed days. Include exclusions.
SELECT mode, eligible, actual, scheduled, elapsed, delivery_status, late_delivery_risk,
       count(*) AS orders, sum(items) AS lines,
       count(*) FILTER (WHERE elapsed <> actual * interval '1 day') AS mismatches,
       count(*) FILTER (WHERE actual <> shipping_date::date-order_date::date) AS date_errors
FROM orders GROUP BY 1,2,3,4,5,6,7 ORDER BY 1,2,3,4,5,6;
