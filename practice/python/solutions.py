"""Ridgeline | Save beside starter.py and run python solutions.py.

This file uses the original data helpers from starter.py. Your own work
inside practice() stays separate and will not execute during this run.
"""

from datetime import timedelta
from math import ceil, fsum

from starter import BASE, BUFFER, END, LEAD, TODAY, WEEKS, items, orders, recent


def inventory(sku):
    """Use the flat rate only for the three steady-demand examples."""
    item = items[sku]
    if not item["on_hand"] or not item["committed"]:
        raise ValueError(f"Missing stock or commitments for {sku}")
    available = float(item["on_hand"]) - float(item["committed"])
    sales = recent(sku)
    if len(sales) != len(WEEKS) or None in sales.values():
        raise ValueError(f"Incomplete history for {sku}")
    pace = max(0, fsum(sales.values()) / len(WEEKS))
    safety = pace * (BASE + LEAD[item["source"]] + BUFFER)
    return available, pace, safety


def projection(sku):
    available, pace, safety = inventory(sku)
    # No depletion on opening day. Subtract cumulative demand without rounding.
    balances = [available - day * pace / 7 for day in range(END + 1)]
    for _, eta, quantity in orders(sku):
        if eta is None or eta < TODAY:
            continue
        arrival = (eta - TODAY).days
        for day in range(arrival, END + 1):
            balances[day] += quantity
    return safety, balances


print("1. Can the shipment wait?")
available, pace, target = inventory("TM-100")
print(f"Available {available:g} cases, pace {pace:g} per week, target {target:g}.")
_, balances = projection("TM-100")
first_eta = min(eta for _, eta, _ in orders("TM-100") if eta and eta >= TODAY)
gap = [day for day in range((first_eta - TODAY).days) if balances[day] < target]
if gap:
    first = TODAY + timedelta(days=gap[0])
    print(f"First gap on day {gap[0]} ({first}). {len(gap)} days below target before {first_eta}.")
    print(f"Ask for delivery by {first}. Stock is still positive during this gap.")
else:
    print("No safety gap before the scheduled delivery.")

print("\n2. Which receipts count?")
eligible = excluded = 0
for number, eta, quantity in orders("LT-210"):
    if eta is None or eta < TODAY:
        excluded += quantity
        reason = "missing ETA" if eta is None else "overdue"
        print(f"Confirm {number} ({reason}, {quantity} cases).")
    elif (eta - TODAY).days <= END:
        eligible += quantity
        print(f"Count {number} on {eta} ({quantity} cases).")
target, balances = projection("LT-210")
print(f"Eligible {eligible}, unconfirmed {excluded}. Day 14 closes at {balances[14]:g} cases.")
print(f"Opening availability is {balances[0]:g}, below a target of {target:g}.")
print("Ask whether the supplier can deliver sooner to reduce the gap.")

print("\n3. How many cases should we order?")
target, balances = projection("PK-320")
arrival = LEAD[items["PK-320"]["source"]] * 7
print(f"Target {target:g} cases.")
for label, end in [("Regular cycle", arrival + 14), ("Full window", END)]:
    low = min(balances[arrival : end + 1])
    order = ceil(max(0, target - low))
    print(f"{label}, days {arrival}-{end}, low {low:g}, order {order} cases.")
print("Use the regular quantity if another delivery can arrive by day 28.")

print("\n4. Can the buyer trust this report?")
for sku in ["HL-280", "WS-580", "NV-820", "TB-780"]:
    sales = recent(sku)
    absent = len(WEEKS) - len(sales)
    known = [value for value in sales.values() if value is not None]
    blanks = len(sales) - len(known)
    zeros = known.count(0)
    negatives = sum(value < 0 for value in known)
    net = fsum(known)
    print(f"{sku} | {len(known)} known, {absent} absent, {blanks} blank, "
          f"{zeros} zero, {negatives} negative | observed subtotal {net:.6f}")
    if absent or blanks:
        print("Withhold the full total. Verify launch date or missing records.")
    elif net <= 0:
        print("Complete coverage. Check why net sales stalled before using a zero rate.")
    else:
        print("Complete coverage. Keep returns in the signed total.")
