-- Execute once per session. No writes to the source table or persistent schema.
DO $$
BEGIN
  IF EXISTS (
    SELECT order_id FROM public.dataco_order_items
    GROUP BY order_id
    HAVING count(DISTINCT (order_date, shipping_date, shipping_days_actual,
      shipping_days_scheduled, delivery_status, late_delivery_risk, shipping_mode,
      order_region, market, order_status)) <> 1
  ) THEN RAISE EXCEPTION 'Conflicting order attributes'; END IF;
END $$;

CREATE TEMP VIEW order_rollup AS
SELECT order_id, order_date, shipping_date, shipping_days_actual AS actual,
       shipping_days_scheduled AS scheduled, delivery_status, late_delivery_risk,
       shipping_mode AS mode, replace(order_region, '  ', ' ') AS region, market, order_status,
       count(*) AS items, sum(sales) AS gross, sum(order_item_total) AS discounted
FROM public.dataco_order_items
GROUP BY order_id, order_date, shipping_date, shipping_days_actual, shipping_days_scheduled,
         delivery_status, late_delivery_risk, shipping_mode, order_region, market, order_status;

-- Cache one row per order for this analysis session. Fail on duplicate keys.
CREATE TEMP TABLE orders AS
SELECT *, date_trunc('month', order_date)::date AS month,
       delivery_status <> 'Shipping canceled'
         AND order_status NOT IN ('CANCELED','SUSPECTED_FRAUD') AS eligible,
       shipping_date - order_date AS elapsed
FROM order_rollup;
ALTER TABLE orders ADD PRIMARY KEY(order_id);
ANALYZE orders;

CREATE TEMP VIEW eligible_orders AS
SELECT *, (actual > scheduled)::int AS late,
       greatest(actual - scheduled, 0) AS delay,
       CASE WHEN actual > scheduled THEN gross ELSE 0 END AS exposure
FROM orders WHERE eligible;
