"""Verify the Ridgeline practice data, read-only SQL lessons and student archive."""

from __future__ import annotations

import argparse
from contextlib import closing
import csv
from pathlib import Path
import sqlite3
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
}
NUMBERS = {"pack", "cost", "on_hand", "committed", "cases", "revenue"}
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
    key_width = 1 if table == "items" else 2
    stored = {row[:key_width]: row for row in db.execute(f"SELECT * FROM {table}")}
    check(f"{table} unique keys", len(stored), count)
    with (PRACTICE / "data" / f"{table}.csv").open(encoding="utf-8-sig", newline="") as file:
        rows = csv.reader(file)
        check(f"{table} CSV columns", next(rows), names)
        for line, raw in enumerate(rows, 2):
            row = tuple(parse_cell(k, v) for k, v in zip(names, raw, strict=True))
            key = row[:key_width]
            check(f"{table}.csv line {line}", row, stored.pop(key, None))
    check(f"{table} unmatched rows", len(stored), 0)
    print(f"Matched {count:,} rows in {table}")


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


def check_offline_page(content: str) -> None:
    # Removing the three embedded assets must recover the hosted source page.
    public = ROOT / "public"
    for name in ("practice.css", "practice-data.js", "practice.js"):
        asset = (public / name).read_text(encoding="utf-8")
        tag = "style" if name.endswith(".css") else "script"
        embedded = f"<{tag}>\n{asset}\n</{tag}>"
        check(f"Inline copies of {name}", content.count(embedded), 1)
        link = (f'<link rel="stylesheet" href="{name}">' if tag == "style"
                else f'<script src="{name}"></script>')
        content = content.replace(embedded, link)
    if content != (public / "practice.html").read_text(encoding="utf-8"):
        raise ValueError("START-HERE.html does not match the practice page")


def check_archive() -> None:
    # Keep this list independent of the packer. Check the roster before
    # reading any content so extra, duplicate and solution files fail.
    files = {
        "README.md": PRACTICE / "README.md",
        "ridgeline.sqlite": PRACTICE / "ridgeline.sqlite",
        "sql/starter.sql": PRACTICE / "sql" / "starter.sql",
        "python/starter.py": PRACTICE / "python" / "starter.py",
        **{f"data/{name}.csv": PRACTICE / "data" / f"{name}.csv" for name in TABLES},
    }
    with ZipFile(DOWNLOADS / "Ridgeline-Practice.zip") as archive:
        expected_names = [*files, "START-HERE.html", "Ridgeline-Starter.xlsx"]
        check("ZIP roster", sorted(archive.namelist()), sorted(expected_names))
        if archive.read("Ridgeline-Starter.xlsx") != (DOWNLOADS / "Ridgeline-Starter.xlsx").read_bytes():
            raise ValueError("ZIP and standalone Excel starters differ")
        check_offline_page(archive.read("START-HERE.html").decode("utf-8"))
        for name, source in files.items():
            expected = source.read_bytes()
            if source.suffix in {".md", ".sql", ".py"}:
                expected = expected.replace(b"\r\n", b"\n")
            if archive.read(name) != expected:
                raise ValueError(f"Outdated or altered ZIP member {name}")
        print("Verified the student ZIP roster, instructions, starter scripts and data")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-only", action="store_true", help="Skip the ZIP check")
    args = parser.parse_args()
    check_data()
    if not args.data_only:
        check_archive()
