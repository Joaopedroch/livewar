"""Prepare historical sources for private review. Pass --publish for Cloudflare.

Rebuild the audited inventories before selecting ended episodes. Keep each R2
object immutable and verify its contents before indexing the complete set in
one D1 statement. This script never imports directly into public tables.
"""
import argparse
import collections
import csv
import gzip
import hashlib
import io
import json
import os
from pathlib import Path
import sqlite3
import subprocess

from archive_audit import ROOT, OUT, EARLY_OUT, build_inventory, early_inventory, records, require

WORK = ROOT / "work/archive-stage"
MIGRATION = ROOT / "worker/migrations/0010_archive_sources.sql"
RELEASES = {
    "ucdp": "UCDP/PRIO ACD 26.1, GED 26.1, Conflict Termination v4-2024",
    "cow": "Correlates of War v4.0, intra-state v5.1",
}
FIELDS = ("id", "year", "date_start", "date_end", "date_prec", "side_a", "side_b",
          "where_coordinates", "adm_1", "country", "latitude", "longitude", "where_prec")


def compact(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def checked(rows, path):
    with path.open(encoding="utf-8", newline="") as stream:
        saved = list(csv.DictReader(stream))
    simple = [{k: str(v) for k, v in r.items()} for r in rows]
    require(saved == simple, f"Inventory changed: {path.name}. Review with archive_audit.py first.")
    return rows


def prepare():
    late = checked(build_inventory(ROOT / "work/ucdp"), OUT)
    early = checked(early_inventory(ROOT / "work/cow"), EARLY_OUT)
    selected, by_year = {}, {}
    for row in late:
        if row["source_status"] != "ended":
            continue
        key = "ucdp/" + row["episode_key"]
        selected[key] = row
        for year in range(int(row["first_active_year"]), int(row["last_active_year"]) + 1):
            by_year[row["conflict_id"], str(year)] = key
    for row in early:
        selected["cow/" + row["source_key"]] = row
    events = collections.defaultdict(list)
    for event in records(ROOT / "work/ucdp/ged.zip"):
        key = by_year.get((event["conflict_new_id"], event["year"]))
        if key and event["type_of_violence"] == "1":
            # Preserve source precision and both dates. Coarse observations
            # do not acquire a location or time on the public daily map.
            events[key].append([event[field] for field in FIELDS])
    rows = []
    for key, row in sorted(selected.items()):
        group = events.get(key, [])
        group.sort(key=lambda e: (e[2], e[3], e[0]))
        require(len(group) == row.get("ged_records", 0), f"GED count mismatch: {key}")
        if key.startswith("ucdp/"):
            require(row["source_end_date"] and row["source_status"] == "ended", key)
            label = " · ".join(filter(None, (row["location"], row["territory"])))
            start, end = int(row["first_active_year"]), int(row["last_active_year"])
        else:
            label, start, end = row["source_name"], row["first_year"], row["last_year"]
        rows.append([key, label, start, end, row["curated_candidate"] or None,
                     row.get("monitored_id_match") or None, len(group), row.get("exact_day_place_records", 0)])
    totals = (len(rows), len(events), sum(r[6] for r in rows), sum(r[7] for r in rows))
    require(totals == (257, 70, 48699, 17030), f"Review archived record counts: {totals}")
    data = {"schema": 1, "sources": RELEASES, "inventory": selected, "fields": FIELDS, "events": events}
    return rows, compact(data).encode()


def statement(key, rows):
    # Both SQLite and D1 accept JSON arrays. Quote text once, including any
    # apostrophes in historical names. The serialized statement stays short.
    literal = compact(rows).replace("'", "''")
    values = ", ".join(f"json_extract(value,'$[{i}]')" for i in range(8))
    sql = f"""INSERT INTO archive_sources
        (object_key,source_key,source_name,first_year,last_year,existing_candidate,
         monitored_match,record_count,exact_day_place_count)
        SELECT '{key}',{values} FROM json_each('{literal}') WHERE 1
        ON CONFLICT(object_key,source_key) DO NOTHING"""
    require(len(sql.encode()) < 95000, "Split the index before submitting it to D1")
    return sql


def wrangler(*args):
    return subprocess.check_output(
        [str(ROOT / "node_modules/.bin/wrangler"), *args, "--config", "production.local.json", "--remote"],
        cwd=ROOT, env=dict(os.environ, WRANGLER_SEND_METRICS="false", WRANGLER_HIDE_BANNER="true"),
    )


def publish(file, key, sql, query, expected):
    config = json.loads((ROOT / "production.local.json").read_text())
    require(config["name"] == "livewar" and config["vars"]["PUBLIC_ORIGIN"] == "https://livewar.org",
            "Wrong Worker or domain")
    db, = (r["database_name"] for r in config["d1_databases"] if r["binding"] == "DB")
    bucket, = (r["bucket_name"] for r in config["r2_buckets"] if r["binding"] == "SNAPSHOTS")
    require((db, bucket) == ("livewar", "livewar-snapshots"), "Check production bindings")

    def index():
        response = json.loads(wrangler("d1", "execute", db, "--json", "--command", query))
        return response[0]["results"]

    existing = index()
    obj = bucket + "/" + key
    if not existing:
        wrangler("r2", "object", "put", obj, "--file", str(file), "--content-type", "application/gzip")
    fetched = wrangler("r2", "object", "get", obj, "--pipe")
    require(fetched == file.read_bytes(), "R2 byte comparison failed, leaving D1 unchanged")
    if not existing:
        wrangler("d1", "execute", db, "--json", "--command", sql)
    require(index() == expected, "D1 staging index differs from the verified R2 file")
    print("Remote R2 bytes and all D1 index entries verified.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--publish", action="store_true", help="Write verified sources to private R2 and D1")
    args = parser.parse_args()
    rows, data = prepare()
    WORK.mkdir(parents=True, exist_ok=True)
    stream = io.BytesIO()
    with gzip.GzipFile(fileobj=stream, mode="wb", mtime=0) as writer:
        writer.write(data)
    compressed = stream.getvalue()
    require(gzip.decompress(compressed) == data, "Source archive compression failed")
    file = WORK / (hashlib.sha256(compressed).hexdigest() + ".json.gz")
    file.write_bytes(compressed)
    key = "research/archive/" + file.name
    sql = statement(key, rows)
    query = f"SELECT * FROM archive_sources WHERE object_key='{key}' ORDER BY source_key"
    with sqlite3.connect(":memory:") as database:
        database.executescript(MIGRATION.read_text())
        database.row_factory = sqlite3.Row
        database.execute(sql)
        database.execute(sql)
        saved = [dict(row) for row in database.execute(query)]
        require([list(row.values())[1:] for row in saved] == rows, "Staging index failed round-trip")
    print(key, len(compressed), "bytes", len(rows), "entries", sum(r[6] for r in rows), "events", flush=True)
    if args.publish:
        publish(file, key, sql, query, saved)


if __name__ == "__main__":
    main()
