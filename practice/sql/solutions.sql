-- RIDGELINE  |  Worked answers  |  SQLite
-- Run each WITH statement in full against ridgeline.sqlite.
-- Each named step in WITH is a temporary result for just that query.
-- To see a step, replace the final SELECT with SELECT * FROM step_name.
-- The three planning examples have flat sales and use the default rules.

-- 1  Can the shipment wait?
-- Generate one row per date. Stop before the arrival when counting the gap.
WITH RECURSIVE days(day_no) AS (
  VALUES (0)
  UNION ALL
  SELECT day_no + 1 FROM days WHERE day_no < 56
), rates AS (
  SELECT sku, SUM(cases) / 13.0 AS pace
  FROM history
  WHERE sku = 'TM-100' AND week_start >= '2026-01-05' AND week_start < '2026-04-06'
  GROUP BY sku HAVING COUNT(cases) = 13
), stock AS (
  SELECT i.on_hand - i.committed AS available, r.pace,
         r.pace * (2 + 1 + 0.10) AS safety,
         (SELECT MIN(eta) FROM receipts
          WHERE sku = i.sku AND eta >= '2026-04-06') AS next_eta
  FROM items AS i JOIN rates AS r ON r.sku = i.sku
), daily AS (
  SELECT stock.*, day_no, date('2026-04-06', '+' || day_no || ' days') AS stock_date,
         available - pace * day_no / 7.0 AS balance
  FROM stock CROSS JOIN days
)
SELECT available, pace, safety, next_eta,
       MIN(CASE WHEN balance < safety THEN day_no END) AS first_gap_day,
       MIN(CASE WHEN balance < safety THEN stock_date END) AS first_gap_date,
       SUM(CASE WHEN balance < safety THEN 1 ELSE 0 END) AS days_below
FROM daily WHERE stock_date < next_eta
GROUP BY available, pace, safety, next_eta;
-- Request delivery by May 2. May 2–5 fall below target even though some
-- stock is still available. The 100 cases due May 6 can restore coverage.

-- 2  Which receipts count?
-- Count the quantities by date before joining to the inventory record.
WITH incoming AS (
  SELECT sku,
         SUM(CASE WHEN eta < '2026-04-06' THEN cases ELSE 0 END) AS overdue,
         SUM(CASE WHEN eta IS NULL THEN cases ELSE 0 END) AS undated,
         SUM(CASE WHEN eta BETWEEN '2026-04-06' AND '2026-06-01' THEN cases ELSE 0 END) AS due_56,
         SUM(CASE WHEN eta BETWEEN '2026-04-06' AND '2026-04-20' THEN cases ELSE 0 END) AS due_14
  FROM receipts WHERE sku = 'LT-210' GROUP BY sku
), rates AS (
  SELECT sku, SUM(cases) / 13.0 AS pace
  FROM history
  WHERE sku = 'LT-210' AND week_start >= '2026-01-05' AND week_start < '2026-04-06'
  GROUP BY sku HAVING COUNT(cases) = 13
)
SELECT i.on_hand - i.committed AS available, r.pace, p.overdue, p.undated,
       p.overdue + p.undated AS unconfirmed, p.due_56,
       i.on_hand - i.committed - r.pace * 14 / 7.0 + p.due_14 AS balance_day_14
FROM items AS i JOIN rates AS r ON r.sku = i.sku
JOIN incoming AS p ON p.sku = i.sku;
-- Chase PO-4200 and PO-4202. Only PO-4201 supports the dated projection.
-- The 85 available cases are already below the imported target of 91.

-- 3  How many cases should we order?
-- This SKU has no open receipts and positive demand, so its lowest balance
-- is at the end of each interval. With arrivals, inspect every intervening day.
WITH windows(start_day, end_day) AS (
  VALUES (14, 28), (14, 56)
), rates AS (
  SELECT sku, SUM(cases) / 13.0 AS pace
  FROM history
  WHERE sku = 'PK-320' AND week_start >= '2026-01-05' AND week_start < '2026-04-06'
  GROUP BY sku HAVING COUNT(cases) = 13
), lows AS (
  SELECT start_day, end_day, r.pace, r.pace * (2 + 1 + 0.10) AS safety,
         i.on_hand - i.committed - r.pace * end_day / 7.0 AS low, i.cost
  FROM items AS i JOIN rates AS r ON r.sku = i.sku CROSS JOIN windows
), gaps AS (
  SELECT *, MAX(0, safety - low) AS gap FROM lows
), orders AS (
  -- Round a nonnegative gap up, even in SQLite builds without CEIL().
  SELECT *, CAST(gap AS INTEGER) +
            CASE WHEN gap > CAST(gap AS INTEGER) THEN 1 ELSE 0 END AS order_cases
  FROM gaps
)
SELECT start_day, end_day, pace, safety, low, gap, order_cases,
       cost * order_cases AS order_usd
FROM orders ORDER BY end_day;
-- Buy 27 for one regular cycle or 77 to cover the longer window.
-- These are alternatives. The larger order ties up an extra $6,000.

-- 4  Can the buyer trust this report?
-- SUM skips NULL. Report the observed sum separately from the full total.
SELECT sku, COUNT(*) AS rows_present, COUNT(cases) AS known_weeks,
       SUM(CASE WHEN cases = 0 THEN 1 ELSE 0 END) AS zero_weeks,
       SUM(CASE WHEN cases < 0 THEN 1 ELSE 0 END) AS negative_weeks,
       ROUND(SUM(cases), 6) AS observed_net,
       CASE WHEN COUNT(cases) = 13 THEN ROUND(SUM(cases), 6) END AS full_net
FROM history
WHERE sku IN ('HL-280', 'WS-580', 'NV-820', 'TB-780')
  AND week_start >= '2026-01-05' AND week_start < '2026-04-06'
GROUP BY sku ORDER BY sku;
-- Investigate the March 2 blank for HL-280 and the short history for TB-780.
-- Check whether WS-580 was available to sell. Keep the NV-820 return signed.

-- Stretch  |  Why did lantern sales jump?
-- Joining 13 weeks to 3 PO lines creates 39 rows. SUM(DISTINCT cases)
-- would discard repeated real sales. Aggregate each table first.
WITH weekly AS (
  SELECT sku, COUNT(*) AS weeks, SUM(cases) AS sold
  FROM history WHERE week_start >= '2026-01-05' AND week_start < '2026-04-06'
  GROUP BY sku
), purchase AS (
  SELECT sku, COUNT(*) AS lines, SUM(cases) AS incoming
  FROM receipts GROUP BY sku
)
SELECT w.sku, w.weeks, p.lines, w.sold, p.incoming
FROM weekly AS w JOIN purchase AS p ON p.sku = w.sku
WHERE w.sku = 'LT-210';
-- 130 cases sold and 165 on all PO lines. Only 100 have eligible dates.
