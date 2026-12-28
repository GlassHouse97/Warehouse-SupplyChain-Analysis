"""Verify the Ridgeline practice data, read-only SQL lessons and student archive."""

from __future__ import annotations

import argparse
from contextlib import closing
import csv
from datetime import date, timedelta
from math import isclose
from pathlib import Path
import sqlite3
from xml.etree import ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent.parent
PRACTICE = ROOT / "practice"
DOWNLOADS = ROOT / "public" / "downloads"

# Independent expectations prevent a changed export and a rebuilt database
# from agreeing with each other while breaking an exercise.
TABLES = {
    "items": (64, "sku name category group_name vendor source pack cost on_hand committed"),
    "history": (16957, "sku week_start cases revenue"),
    "receipts": (61, "sku po_id eta cases"),
    "capstone": (399, "sku name vendor case_cost available pace safety day stock_date demand "
                      "original_incoming revised_incoming original_close revised_close"),
}
NUMBERS = {
    "pack", "cost", "on_hand", "committed", "cases", "revenue", "case_cost", "available",
    "pace", "safety", "day", "demand", "original_incoming", "revised_incoming",
    "original_close", "revised_close",
}
ANSWERS = [
    [(135, 20, 62, "2026-05-06", 26, "2026-05-02", 4)],
    [(85, 10, 40, 25, 65, 100, 165)],
    [(14, 28, 12.5, 38.75, 12, 26.75, 27, 3240),
     (14, 56, 12.5, 38.75, -38, 76.75, 77, 9240)],
    [("HL-280", 13, 12, 0, 0, 53, None), ("NV-820", 13, 13, 0, 1, 84.5, 84.5),
     ("TB-780", 7, 7, 0, 0, 53.166667, None), ("WS-580", 13, 13, 13, 0, 0, 0)],
    [("LT-210", 13, 3, 130, 165)],
]


def check(label, actual, expected):
    if actual != expected:
        raise ValueError(f"{label} expected {expected!r}, got {actual!r}")


def parse_cell(name: str, value: str):
    if not value:
        return None
    return float(value) if name in NUMBERS else value


def check_table(db: sqlite3.Connection, table: str) -> None:
    count, header = TABLES[table]
    names = header.split()
    check(f"{table} columns", [r[1] for r in db.execute(f"PRAGMA table_info({table})")], names)
    check(f"{table} rows", db.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0], count)
    # Compare by key, regardless of sort order. A missing cell must match NULL.
    keys = {"items": ("sku",), "history": ("sku", "week_start"),
            "receipts": ("sku", "po_id"), "capstone": ("sku", "day")}
    key_columns = [names.index(name) for name in keys[table]]

    def key(row):
        return tuple(row[index] for index in key_columns)

    stored = {key(row): row for row in db.execute(f"SELECT * FROM {table}")}
    check(f"{table} unique keys", len(stored), count)
    with (PRACTICE / "data" / f"{table}.csv").open(encoding="utf-8-sig", newline="") as file:
        rows = csv.reader(file)
        check(f"{table} CSV columns", next(rows), names)
        for line, raw in enumerate(rows, 2):
            row = tuple(parse_cell(k, v) for k, v in zip(names, raw, strict=True))
            check(f"{table}.csv line {line}", row, stored.pop(key(row), None))
    check(f"{table} unmatched rows", len(stored), 0)
    print(f"Matched {count:,} rows in {table}")


def check_capstone(db: sqlite3.Connection) -> None:
    """Reconstruct both receipt paths from the original catalog and orders."""
    opening = date(2026, 4, 6)
    skus = {"BD-660", "TG-470", "NV-830", "PK-320", "WS-560", "TG-450", "TM-100"}
    check("Capstone products", {r[0] for r in db.execute("SELECT DISTINCT sku FROM capstone")}, skus)
    # The Balsam shipment moves outside the window. The Kitebeam shipment
    # still arrives within it. Existing orders keep their original dates.
    delays = {"PO-5206": 63, "PO-5504": 39}
    affected = {}
    for sku in sorted(skus):
        item = db.execute("SELECT name, vendor, cost, on_hand - committed FROM items WHERE sku = ?",
                          (sku,)).fetchone()
        original = [0.0] * 57
        revised = [0.0] * 57
        for po, eta, quantity in db.execute("SELECT po_id, eta, cases FROM receipts WHERE sku = ?", (sku,)):
            if eta is None or quantity <= 0:
                continue
            due = (date.fromisoformat(eta) - opening).days
            if due < 0:
                continue
            if po in delays:
                affected[sku, po] = (due, quantity)
            if due <= 56:
                original[due] += quantity
            moved = delays.get(po, due)
            if moved <= 56:
                revised[moved] += quantity

        rows = db.execute("SELECT * FROM capstone WHERE sku = ? ORDER BY day", (sku,)).fetchall()
        check(f"{sku} days", len(rows), 57)
        balances = [item[3], item[3]]
        for day, row in enumerate(rows):
            label = f"{sku} day {day}"
            check(f"{label} inventory", row[1:5], item)
            check(f"{label} fixed pace and safety", row[5:7], rows[0][5:7])
            check(f"{label} date", row[7:9], (day, (opening + timedelta(days=day)).isoformat()))
            demand = row[9]
            if demand < 0 or (day == 0 and demand != 0):
                raise ValueError(f"Unexpected demand for {label}")
            check(f"{label} arrivals", row[10:12], (original[day], revised[day]))
            for i, path in enumerate(("original", "revised")):
                balances[i] += row[10 + i] - demand
                if not isclose(row[12 + i], balances[i], abs_tol=1e-8):
                    raise ValueError(f"Incorrect {path} close for {label}")

        pace = sum(row[9] for row in rows[1:31]) * 7 / 30
        if not (isclose(rows[0][5], pace) and isclose(rows[0][6], pace * 3.1)):
            raise ValueError(f"Check 30-day pace and safety for {sku}")
    check("Delayed PO lines", affected, {
        ("BD-660", "PO-5206"): (49, 55), ("WS-560", "PO-5206"): (49, 63),
        ("TG-470", "PO-5504"): (18, 105),
    })
    print("Verified the capstone dates, targets and daily balances before and after both delays")


def queries(db: sqlite3.Connection, filename: str):
    # SQLite understands comments, quoted text and multi-line statements.
    pending = ""
    for line in (PRACTICE / "sql" / filename).read_text(encoding="utf-8-sig").splitlines():
        if line.lstrip().startswith("--"):
            continue
        pending += line + "\n"
        if sqlite3.complete_statement(pending):
            yield db.execute(pending).fetchall()
            pending = ""
    if pending.strip():
        raise ValueError(f"Unfinished statement in {filename}")


def check_data() -> None:
    uri = (PRACTICE / "ridgeline.sqlite").as_uri() + "?mode=ro"
    with closing(sqlite3.connect(uri, uri=True)) as db:
        db.execute("PRAGMA query_only=ON")
        check("Database integrity", db.execute("PRAGMA integrity_check").fetchall(), [("ok",)])
        check("Foreign key violations", db.execute("PRAGMA foreign_key_check").fetchall(), [])
        for table in TABLES:
            check_table(db, table)
        check_capstone(db)
        check("Signed returns and missing sales", db.execute("""
            SELECT sku, cases, revenue FROM history
            WHERE (sku, week_start) IN (
                ('HL-280', '2026-03-02'), ('NV-820', '2026-03-16'), ('WS-580', '2026-03-30')
            ) ORDER BY sku
        """).fetchall(), [("HL-280", None, None), ("NV-820", -1.5, -155.04), ("WS-580", 0, 0)])
        starters = list(queries(db, "starter.sql"))
        check("Starter rows", [len(q) for q in starters], [1, 13, 1, 57, 3, 1, 46, 1])
        check("Deliberately duplicated totals", starters[-1], [(39, 390, 2145)])
        for case, (result, answer) in enumerate(zip(queries(db, "solutions.sql"), ANSWERS, strict=True), 1):
            check(f"SQL exercise {case}", result, answer)
        print("Verified the SQL exercises, including missing weeks, measured zeroes and returns")


def check_offline_page(content: str, page: str, assets: tuple[str, ...]) -> None:
    # Removing the embedded assets must recover the hosted source page.
    public = ROOT / "public"
    for name in assets:
        asset = (public / name).read_text(encoding="utf-8")
        tag = "style" if name.endswith(".css") else "script"
        embedded = f"<{tag}>\n{asset}\n</{tag}>"
        check(f"Inline copies of {name}", content.count(embedded), 1)
        link = (f'<link rel="stylesheet" href="{name}">' if tag == "style"
                else f'<script src="{name}"></script>')
        content = content.replace(embedded, link)
    if content != (public / page).read_text(encoding="utf-8"):
        raise ValueError(f"Offline copy does not match {page}")


def check_capstone_workbook() -> None:
    """Catch a stale Data sheet when the exported scenario changes."""
    with ZipFile(DOWNLOADS / "Ridgeline-Capstone.xlsx") as book:
        strings = []
        if "xl/sharedStrings.xml" in book.namelist():
            strings = ["".join(s.itertext()) for s in ET.fromstring(book.read("xl/sharedStrings.xml"))]
        sheet = ET.fromstring(book.read("xl/worksheets/sheet4.xml"))
    cells = {}
    for cell in sheet.iterfind(".//{*}c"):
        value = cell.findtext("{*}v")
        if cell.get("t") == "s":
            value = strings[int(value)]
        elif cell.get("t") == "inlineStr":
            value = "".join(cell.itertext())
        cells[cell.get("r")] = value
    check("Excel budget and delivery terms", [float(cells[c]) for c in ("C7", "D7", "E7", "F7")],
          [25000, 14, 4, 0.25])
    with (PRACTICE / "data/capstone.csv").open(encoding="utf-8-sig", newline="") as file:
        for index, row in enumerate(csv.DictReader(file), 11):
            for col, (key, expected) in zip("BCDEFGHIJKLMNO", row.items(), strict=True):
                address = col + str(index)
                actual = cells[address]
                if key == "stock_date":
                    actual = (date(1899, 12, 30) + timedelta(days=int(actual))).isoformat()
                if key in NUMBERS:
                    if not isclose(float(actual), float(expected), rel_tol=1e-12, abs_tol=1e-12):
                        raise ValueError(f"Excel Data!{address} differs from {key} in capstone.csv")
                else:
                    check(f"Excel Data!{address}", actual, expected)
    print("Matched Excel purchasing terms and all 399 daily inputs to the scenario")


def check_archive() -> None:
    # Keep this list independent of the packer. Check the roster before
    # reading any content so extra, duplicate and solution files fail.
    files = {
        "README.md": PRACTICE / "README.md",
        "capstone.md": PRACTICE / "capstone.md",
        "Ridgeline-Starter.xlsx": DOWNLOADS / "Ridgeline-Starter.xlsx",
        "Ridgeline-Capstone.xlsx": DOWNLOADS / "Ridgeline-Capstone.xlsx",
        "ridgeline.sqlite": PRACTICE / "ridgeline.sqlite",
        "sql/starter.sql": PRACTICE / "sql" / "starter.sql",
        "python/starter.py": PRACTICE / "python" / "starter.py",
        **{f"data/{name}.csv": PRACTICE / "data" / f"{name}.csv" for name in TABLES},
    }
    with ZipFile(DOWNLOADS / "Ridgeline-Practice.zip") as archive:
        expected_names = [*files, "START-HERE.html", "capstone.html"]
        check("ZIP roster", sorted(archive.namelist()), sorted(expected_names))
        check_offline_page(archive.read("START-HERE.html").decode("utf-8"), "practice.html",
                           ("practice.css", "practice-data.js", "practice.js"))
        check_offline_page(archive.read("capstone.html").decode("utf-8"), "capstone.html",
                           ("capstone.css", "capstone-data.js", "capstone-model.js", "capstone.js"))
        for name, source in files.items():
            expected = source.read_bytes()
            if source.suffix in {".md", ".sql", ".py"}:
                expected = expected.replace(b"\r\n", b"\n")
            if archive.read(name) != expected:
                raise ValueError(f"Outdated or altered ZIP member {name}")
        print("Verified the student ZIP including both offline pages, workbooks, instructions and data")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-only", action="store_true", help="Skip the ZIP check")
    args = parser.parse_args()
    check_data()
    if not args.data_only:
        check_capstone_workbook()
        check_archive()
