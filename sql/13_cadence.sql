-- Regular spacing can indicate constructed timestamps. This does not establish origin.
WITH gaps AS (
  SELECT order_date-lag(order_date) OVER (ORDER BY order_date,order_id) AS spacing
  FROM orders
)
SELECT spacing,count(*) AS intervals FROM gaps WHERE spacing IS NOT NULL
GROUP BY spacing ORDER BY intervals DESC,spacing;
