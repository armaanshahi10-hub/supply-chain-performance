-- What if operations uses exact elapsed time, drops Same Day or requires COMPLETE?
SELECT count(*) FILTER (WHERE elapsed > scheduled * interval '1 day') AS elapsed_late,
       avg((elapsed > scheduled * interval '1 day')::int) AS elapsed_rate,
       avg(late) FILTER (WHERE mode <> 'Same Day') AS without_same_day,
       avg(late) FILTER (WHERE order_status='COMPLETE') AS complete_rate,
       avg(late) FILTER (WHERE mode <> 'First Class') AS without_first
FROM eligible_orders;
