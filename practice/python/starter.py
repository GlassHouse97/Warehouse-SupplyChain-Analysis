"""Ridgeline | Run python starter.py from this folder, then edit the four cases.

Use Python 3.9+ with the standard library. Keep this folder beside data/.
Work inside practice() below. Add print() calls, save, and rerun the file.
Write a one-sentence recommendation for the buyer after each calculation.
"""

import csv
from datetime import date, timedelta
from math import ceil
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"
TODAY = date(2026, 4, 6)
WEEKS = [TODAY - timedelta(weeks=n) for n in range(13, 0, -1)]
LEAD = {"Domestic": 2, "Imported": 8}  # weeks
BASE = 1  # week
BUFFER = 0.10  # fraction of one week's pace
END = 56  # days from the opening snapshot


def read_csv(filename):
    with (DATA / filename).open(encoding="utf-8-sig", newline="") as source:
        return list(csv.DictReader(source))


items = {row["sku"]: row for row in read_csv("items.csv")}
history = read_csv("history.csv")
receipts = read_csv("receipts.csv")


def recent(sku):
    """Map each recorded Monday in the window to signed cases or None."""
    result = {}
    for row in history:
        if row["sku"] != sku:
            continue
        monday = date.fromisoformat(row["week_start"])
        if monday in WEEKS:
            if monday in result:
                raise ValueError(f"Duplicate week for {sku} on {monday}")
            result[monday] = float(row["cases"]) if row["cases"] else None
    return result


def orders(sku):
    """Return each PO number, arrival date (possibly None) and case count."""
    for row in receipts:
        if row["sku"] == sku:
            eta = date.fromisoformat(row["eta"]) if row["eta"] else None
            yield row["po_id"], eta, int(row["cases"])


def practice():
    print(f"Loaded {len(items)} items, {len(history)} weekly records and {len(receipts)} PO lines.")
    print(f"Use Mondays {WEEKS[0]} through {WEEKS[-1]}. Day 0 is {TODAY}.")
    # Three products have steady sales. Use a constant pace for cases 1-3.
    # Each day after day 0 uses pace / 7. Receipts count on their ETA.

    print("\n1. Can the shipment wait?")
    mug = items["TM-100"]
    print(mug["name"], mug["on_hand"], "on hand,", mug["committed"], "committed")
    print("Recent weekly cases", list(recent("TM-100").values()))
    for number, eta, quantity in orders("TM-100"):
        print(number, eta, quantity)
    # TODO Convert the two stock fields with float(). Subtract commitments.
    # Find average weekly cases and multiply by BASE + LEAD[mug["source"]] + BUFFER.
    # On which date does stock first fall strictly below this target?
    # How many days below target come before the shipment arrives?
    # Try looping over range(END + 1). Use TODAY + timedelta(days=day) for dates.

    print("\n2. Which receipts count?")
    for number, eta, quantity in orders("LT-210"):
        print(number, eta, quantity)
    # TODO Compute opening availability, then take a second look at the orders.
    # Separate overdue and undated lines from arrivals through END.
    # Which POs need follow-up? Calculate stock at the close of day 14.

    print("\n3. How many cases should we order?")
    print(items["PK-320"]["name"], items["PK-320"]["source"])
    # TODO Compute the exact target. Look for the lowest balance over days
    # 14-28, then days 14-56. Include both endpoints with range(14, end + 1).
    # Use ceil() only on the final positive gap. Which order covers one cycle?

    print("\n4. Can the buyer trust this report?")
    for sku in ["HL-280", "WS-580", "NV-820", "TB-780"]:
        print(sku, items[sku]["name"])
        # TODO Count absent Mondays, blank quantities, zeroes and negatives.
        # Keep returns in the sum. Which SKUs have 13 known observations?
        # Check "value is not None" so that measured zeroes survive.


if __name__ == "__main__":
    practice()
