-- How much of the late rate is set by the promise, the definition or the clock?
-- Each column changes one rule and keeps everything else the same.
SELECT count(*) AS orders,
       avg(late) AS current_rate,
       -- Promise reset: First Class 2 days, Second Class 4 days (what the process delivers).
       avg((actual > CASE mode WHEN 'First Class' THEN 2 WHEN 'Second Class' THEN 4
                               ELSE scheduled END)::int) AS reset_promise_rate,
       sum((actual > CASE mode WHEN 'First Class' THEN 2 WHEN 'Second Class' THEN 4
                               ELSE scheduled END)::int) AS reset_promise_late,
       -- Same Day: every late order was placed at or after noon.
       count(*) FILTER (WHERE mode = 'Same Day' AND late = 1
                        AND extract(hour FROM order_date) >= 12) AS same_day_late_after_noon,
       count(*) FILTER (WHERE mode = 'Same Day' AND late = 1) AS same_day_late,
       -- Alternative definitions.
       avg((actual - scheduled > 1)::int) AS one_day_grace_rate,
       avg((elapsed > scheduled * interval '1 day')::int) AS elapsed_rate,
       avg(late) FILTER (WHERE order_status = 'COMPLETE') AS complete_rate,
       avg(late) FILTER (WHERE mode <> 'First Class') AS without_first
FROM eligible_orders;
