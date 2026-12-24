export const help = {
  health: [
    'Inventory health',
    `<p>Today’s status uses available cases at one warehouse, before adding scheduled receipts. Select a legend row to filter the table. The charts always cover the full catalog.</p>
    <p><b>Healthy</b> means available cases meet the safety target. A healthy item can still have a future gap.</p>
    <p><b>Below safety</b> means some stock remains, but less than the target. A <b>stockout</b> means no uncommitted cases remain.</p>
    <p><b>Needs review</b> flags missing stock, incomplete recent history or no positive net movement. A known stockout takes priority.</p>`,
  ],
  outlook: [
    'Projected stockouts',
    `<p>Each point counts SKUs projected at or below zero cases on that date. An item can recover between points, so this count can go down. Unknown balances are excluded.</p>
    <p><b>Without POs</b> subtracts expected demand each day. <b>With POs</b> adds open purchase orders on their estimated dates before checking the balance. Overdue and undated receipts stay out of this projection.</p>
    <p>Use the look-ahead to change the chart. Hover, touch or use the arrow keys to read exact counts.</p>`,
  ],
  columns: [
    'Reading the Watchlist',
    `<p><b>Available</b> is on hand less committed. <b>Pace</b> converts the 30-day demand forecast to a weekly rate.</p>
    <p><b>Safety</b> is pace times the sum of lead weeks, base weeks and the buffer as a fraction of one week.</p>
    <p><b>First gap</b> is the first day below safety within the look-ahead if open POs arrive on time. Today means the snapshot date. None means no gap within that window.</p>
    <p><b>Next PO</b> is the smallest whole-case delivery that brings the lowest projected balance from arrival through one order interval up to safety. The triangle flags an earlier gap. Look-ahead changes the risk dates and leaves this regular order unchanged.</p>
    <p>A dash means missing data. Click an item to check its unrounded calculations and timing.</p>`,
  ],
  receipts: [
    'Assessing a purchase order',
    `<p>Compare balances at the estimated arrival date (ETA) with and without that specific PO. Both include other scheduled receipts, even on the same date.</p>
    <p><b>Late for safety</b> means the item was below target the day before arrival. <b>Short at ETA</b> means it remains below target after all arrivals that day. The note gives the start of any continuous earlier gap.</p>
    <p>Orders overdue or without dates need follow-up. Incomplete inputs require review. One PO may contain several items. Each line is assessed independently.</p>`,
  ],
} as const
