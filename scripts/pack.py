"""Make an offline teaching kit from the practice tables and capstone scenario."""
from __future__ import annotations

import argparse
import csv
import io
from pathlib import Path
import sqlite3
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent.parent
PRACTICE = ROOT / "practice"
DOWNLOADS = ROOT / "public" / "downloads"
PAGE_ASSETS = {
    "practice.html": ("practice.css", "practice-data.js", "practice.js"),
    "capstone.html": ("capstone.css", "capstone-data.js", "capstone-model.js", "capstone.js"),
}
SCHEMA = {
    "items": """sku TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL,
        category TEXT NOT NULL, group_name TEXT NOT NULL, vendor TEXT NOT NULL,
        source TEXT NOT NULL, pack INTEGER NOT NULL, cost REAL NOT NULL,
        on_hand REAL, committed REAL""",
    "history": """sku TEXT NOT NULL REFERENCES items(sku), week_start TEXT NOT NULL,
        cases REAL, revenue REAL, PRIMARY KEY (sku, week_start)""",
    "receipts": """sku TEXT NOT NULL REFERENCES items(sku), po_id TEXT NOT NULL,
        eta TEXT, cases REAL NOT NULL, PRIMARY KEY (sku, po_id)""",
    "capstone": """sku TEXT NOT NULL REFERENCES items(sku), name TEXT NOT NULL,
        vendor TEXT NOT NULL, case_cost REAL NOT NULL, available REAL NOT NULL,
        pace REAL NOT NULL, safety REAL NOT NULL,
        day INTEGER NOT NULL CHECK(day BETWEEN 0 AND 56), stock_date TEXT NOT NULL,
        demand REAL NOT NULL, original_incoming REAL NOT NULL, revised_incoming REAL NOT NULL,
        original_close REAL NOT NULL, revised_close REAL NOT NULL, PRIMARY KEY (sku, day)""",
}


def build_database() -> None:
    # Build only the generated teaching database, entirely in memory.
    db = sqlite3.connect(":memory:")
    try:
        db.execute("PRAGMA foreign_keys=ON")
        for table, columns in SCHEMA.items():
            db.execute(f"CREATE TABLE {table} ({columns})")
            with (PRACTICE / "data" / f"{table}.csv").open(encoding="utf-8-sig", newline="") as file:
                reader = csv.reader(file)
                names = [field[1] for field in db.execute(f"PRAGMA table_info({table})")]
                if next(reader) != names:
                    raise ValueError(f"Check column order for {table}")
                fields = ",".join("?" for _ in names)
                records = ([cell if cell != "" else None for cell in row] for row in reader)
                db.executemany(f"INSERT INTO {table} VALUES ({fields})", records)
        db.commit()
        (PRACTICE / "ridgeline.sqlite").write_bytes(db.serialize())
    finally:
        db.close()


def offline_page(source: Path) -> bytes:
    """Inline each page's assets so it opens from disk without a server."""
    html = source.read_text(encoding="utf-8")
    for name in PAGE_ASSETS[source.name]:
        tag = "style" if name.endswith(".css") else "script"
        asset = source.with_name(name).read_text(encoding="utf-8")
        reference = (f'<script src="{name}"></script>' if tag == "script"
                     else f'<link rel="stylesheet" href="{name}">')
        if html.count(reference) != 1 or f"</{tag}>" in asset.lower():
            raise ValueError(f"Check offline embedding for {name}")
        html = html.replace(reference, f"<{tag}>\n{asset}\n</{tag}>")
    return html.encode("utf-8")


def make_zip() -> bytes:
    # Include guided feedback but keep worked scripts and local scratch files out of the kit.
    files = {
        "START-HERE.html": ROOT / "public" / "practice.html",
        "capstone.html": ROOT / "public" / "capstone.html",
        "Ridgeline-Starter.xlsx": DOWNLOADS / "Ridgeline-Starter.xlsx",
        "Ridgeline-Capstone.xlsx": DOWNLOADS / "Ridgeline-Capstone.xlsx",
        "README.md": PRACTICE / "README.md",
        "capstone.md": PRACTICE / "capstone.md",
        "ridgeline.sqlite": PRACTICE / "ridgeline.sqlite",
        "sql/starter.sql": PRACTICE / "sql" / "starter.sql",
        "python/starter.py": PRACTICE / "python" / "starter.py",
        **{f"data/{name}.csv": PRACTICE / "data" / f"{name}.csv" for name in SCHEMA},
    }
    result = io.BytesIO()
    with ZipFile(result, "w", compression=ZIP_DEFLATED) as archive:
        for name, source in files.items():
            info = ZipInfo(name, date_time=(2026, 4, 6, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            content = offline_page(source) if source.suffix == ".html" else source.read_bytes()
            if source.suffix in {".md", ".html", ".sql", ".py"}:
                content = content.replace(b"\r\n", b"\n")
            archive.writestr(info, content, compress_type=ZIP_DEFLATED)
    return result.getvalue()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-only", action="store_true", help="Rebuild just the SQLite practice database")
    args = parser.parse_args()
    build_database()
    if not args.data_only:
        destination = DOWNLOADS / "Ridgeline-Practice.zip"
        destination.write_bytes(make_zip())
        print("Built", destination.name, destination.stat().st_size, "bytes")
