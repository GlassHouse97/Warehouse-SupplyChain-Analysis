-- RIDGELINE  |  Analyst practice  |  SQLite
-- Open ridgeline.sqlite in a SQLite editor. Open this script in the query pane.
-- Run one statement at a time, then edit a copy to answer each question.
-- Write down your result, the evidence and one action for the buyer.
--
-- Day 0 is April 6, 2026. Start deducting demand on day 1. Add receipts
-- on their promised dates before checking stock. Each quantity is in cases.
-- The three planning examples have flat sales. Use the last 13 complete
-- Monday weeks to estimate pace. Other products may be seasonal.

-- 1  Can the shipment wait?  |  Trail Mug
-- How many cases can you promise today? Add a calculated column.
SELECT sku, name, on_hand, committed
FROM items
WHERE sku = 'TM-100';

-- Verify all weeks are known before dividing signed cases by 13.0.
-- Keep fractions. Safety covers two lead weeks, one base week and
-- another 10% of one week's pace.
SELECT week_start, cases
FROM history
WHERE sku = 'TM-100'
  AND week_start >= '2026-01-05' AND week_start < '2026-04-06'
ORDER BY week_start;

SELECT po_id, eta, cases FROM receipts WHERE sku = 'TM-100';

-- Try adding the daily balance to this calendar. On which day does stock
-- first fall strictly below safety? How many days does the gap last before
-- the next receipt? How early would you request delivery?
WITH RECURSIVE days(day_no) AS (
  VALUES (0)
  UNION ALL
  SELECT day_no + 1 FROM days WHERE day_no < 56
)
SELECT day_no, date('2026-04-06', '+' || day_no || ' days') AS stock_date
FROM days
ORDER BY day_no;

-- 2  Which receipts count?  |  Ridge Lantern
-- Use CASE to label overdue, undated and eligible lines through day 56.
-- Which PO numbers would you chase? What would an unsafe sum overstate?
-- Repeat the first case's inventory and history queries for LT-210.
-- Calculate opening availability and the day-14 balance using only arrivals
-- from day 0 through day 14, inclusive.
SELECT po_id, eta, cases
FROM receipts
WHERE sku = 'LT-210'
ORDER BY po_id;

-- 3  How many cases should we order?  |  Summit Daypack
-- Derive pace and safety as in case 1. Check the number of open receipts.
-- One proposed order can arrive on day 14. Compare two windows ending on
-- days 28 and 56. What is the low in each? Round up only the final order.
SELECT i.sku, i.on_hand, i.committed, i.cost, COUNT(r.po_id) AS open_lines
FROM items AS i
LEFT JOIN receipts AS r ON r.sku = i.sku
WHERE i.sku = 'PK-320'
GROUP BY i.sku, i.on_hand, i.committed, i.cost;

-- 4  Can the buyer trust this report?  |  Data quality
-- Compare COUNT(*) with COUNT(cases) by SKU. Count zero and negative weeks.
-- Keep returns signed. Which totals cover the entire 13-week period?
-- What would you investigate for each product?
SELECT sku, week_start, cases
FROM history
WHERE sku IN ('HL-280', 'WS-580', 'NV-820', 'TB-780')
  AND week_start >= '2026-01-05' AND week_start < '2026-04-06'
ORDER BY sku, week_start;

-- Stretch  |  Why did lantern sales jump?
-- This deliberately flawed join repeats rows. Predict the result before
-- running it. Compare each sum with a separate total from its own table.
-- Can you fix the join without throwing away equal quantities?
SELECT COUNT(*) AS joined_rows, SUM(h.cases) AS sold, SUM(r.cases) AS incoming
FROM history AS h
JOIN receipts AS r ON r.sku = h.sku
WHERE h.sku = 'LT-210'
  AND h.week_start >= '2026-01-05' AND h.week_start < '2026-04-06';
