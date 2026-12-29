"""Audit future LiveWar archive coverage. No changes to the site, replay data or D1.

Only the Python standard library is needed. See docs/ARCHIVE-IMPORT.md for definitions,
source attribution, review rules and reproducible commands.
"""
import argparse
import collections
import csv
import hashlib
import io
import json
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "archive-episodes.csv"
EARLY_OUT = ROOT / "docs" / "archive-1914-1945.csv"
SERIES = {
    "Inter-StateWarData_v4.0.csv": "inter-state",
    "Extra-StateWarData_v4.0.csv": "extra-state",
    "Intra-State-Wars-v5.1.zip": "intra-state",
    "Non-StateWarData_v4.0.csv": "non-state",
}
# These are release-specific inputs. Refuse silent changes to counting rules or data.
DIGEST = {
    "prio.zip": "5f951743222964674a446e32a5a871077b29bd13349588d85fc59953d89c878a",
    "ged.zip": "8c941d84954e555ee2e54f40fa04d9203bf1e2f962203d0a9930966c4947c667",
    "termination.csv": "6f3a739fa5c6e23ab3dde169d0d06f139677b7a9cf5ce5b2dcb3bf3ab39f9b7d",
    "Inter-StateWarData_v4.0.csv": "2535e30b145141c331a07d12d91e498ad8bdd3db32ba8d3bd88c4fda54817731",
    "Extra-StateWarData_v4.0.csv": "529c325fdf0355ea4e09ce1c0d13d3cb474eaffcfebe13576b7a56207b264104",
    "Intra-State-Wars-v5.1.zip": "b2d1f4892d3cbb02604cf8e506c5c2c3e87fb85df75276f69b1089e67fb25236",
    "Non-StateWarData_v4.0.csv": "99d3d9df70a54fd2372fe05e2085216fc85ce1d3a72a7cb9e5c86f3bae4c9b9a",
}
# Reviewed overlap candidates only. Never assign a product ID based on year or country.
CURATED = {"249-1955": "vietnam", "293-1965": "vietnam", "371-1990": "gulf"}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def records(path, member=None, encoding="utf-8-sig"):
    require(path.is_file(), f"Missing {path}. See docs/ARCHIVE-IMPORT.md")
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(1 << 20), b""):
            digest.update(chunk)
    require(digest.hexdigest() == DIGEST[path.name], f"Unrecognized release or damaged file: {path}")
    if path.suffix == ".zip":
        with zipfile.ZipFile(path) as archive:
            if member is None:
                member, = [name for name in archive.namelist() if name.lower().endswith(".csv")]
            with archive.open(member) as f, io.TextIOWrapper(f, encoding, newline="") as stream:
                yield from csv.DictReader(stream)
    else:
        with path.open(encoding=encoding, newline="") as stream:
            yield from csv.DictReader(stream)


def episodes(rows):
    # A conflict may restart after a year of inactivity. Include the lower-intensity
    # shoulders of a qualifying episode, never bridge the gaps between episodes.
    groups = collections.defaultdict(list)
    for row in rows:
        require(row["version"] == "26.1" and row["intensity_level"] in {"1", "2"}, "Unexpected release or level")
        groups[row["conflict_id"]].append(row)
    for cid, years in groups.items():
        current = []
        for row in sorted(years, key=lambda r: r["year"]):
            if current:
                previous = current[-1]
                gap = int(row["year"]) - int(previous["year"])
                require(gap > 0, f"Duplicate conflict-year in {cid}")
                require((gap > 1) == (previous["ep_end"] == "1"), f"Episode boundary mismatch in {cid}")
                if gap > 1:
                    yield current
                    current = []
            current.append(row)
        yield current


def build_inventory(path):
    catalog = json.loads((ROOT / "data/conflicts/catalog.json").read_text())
    monitored = {cid: c["id"] for c in catalog for cid in c["ids"]}
    source = list(records(path / "prio.zip"))
    # The termination series predates the annual release. Preserve conflicts
    # between versions and never use this lookup to silently change a date.
    terminations = {}
    for row in records(path / "termination.csv"):
        if row["c_epterm"] == "1":
            key = row["conflict_id"] + "-" + row["c_ep_startyear"]
            require(key not in terminations, f"Ambiguous termination: {key}")
            terminations[key] = row
    inventory, by_year = [], {}
    for group in episodes(source):
        war_years = [x["year"] for x in group if x["intensity_level"] == "2"]
        if not war_years:
            continue
        first, last = group[0], group[-1]
        cid, start, end = first["conflict_id"], first["year"], last["year"]
        key = f"{cid}-{start}"
        closed = last["ep_end"] == "1"
        require(closed == bool(last["ep_end_date"]) == (end != "2025"), f"Inconsistent end: {key}")
        require(all(r["start_date2"] == first["start_date2"] for r in group), f"Conflicting thresholds: {key}")
        require(first["start_date2"][:4] == start, f"Check episode onset: {key}")
        if closed:
            require(first["start_date2"] <= last["ep_end_date"] and last["ep_end_date"][:4] == end,
                    f"Check episode end: {key}")
        sides = {(r["side_a"], r["side_b"]) for r in group}
        older = terminations.get(key)
        if not closed:
            comparison = "older end only" if older else "open at cutoff"
        elif not older:
            comparison = "no matching end"
        elif older["c_ependdate"] == last["ep_end_date"]:
            comparison = "same end"
        else:
            comparison = "different end"
        entry = dict(
            episode_key=key, conflict_id=cid, location=first["location"], territory=first["territory_name"],
            first_active_year=start, last_active_year=end, war_years=" | ".join(war_years),
            source_status="ended" if closed else "open at cutoff", curated_candidate=CURATED.get(key, ""),
            monitored_id_match=monitored.get(cid, ""),
            side_a_first=first["side_a"], side_b_first=first["side_b"], primary_pair_variants=len(sides),
            source_25th_death_date=first["start_date2"], start_prec2=first["start_prec2"],
            source_end_date=last["ep_end_date"], ep_end_prec=last["ep_end_prec"],
            end_comparison=comparison, older_end_date=older["c_ependdate"] if older else "",
            older_end_prec=older["c_ependprec"] if older else "",
            event_window="before GED" if end < "1989" else "partial" if start < "1989" else "within GED",
            ged_records=0, exact_day_records=0, exact_day_place_records=0, exact_day_area_records=0,
        )
        inventory.append(entry)
        for row in group:
            by_year[(cid, row["year"])] = entry
    counts = (len(source), len({r["conflict_id"] for r in source}), len({r["conflict_id"] for r in inventory}),
              len(inventory), sum(r["intensity_level"] == "2" for r in source))
    require(counts == (2816, 303, 134, 178, 700), f"Review v26.1 totals: {counts}")
    require(set(CURATED).issubset({r["episode_key"] for r in inventory}), "Recheck the curated overlaps")
    require(len(by_year) == sum(int(r["last_active_year"])-int(r["first_active_year"])+1 for r in inventory),
            "An episode overlaps another episode of the same ID")
    # These are coverage counts only. Matching the year does not establish a war's
    # opening day, an exact strike location, a front line or the actor responsible.
    ids = set()
    for event in records(path / "ged.zip"):
        if event["type_of_violence"] != "1":
            continue
        entry = by_year.get((event["conflict_new_id"], event["year"]))
        if entry is None:
            continue
        require(event["id"] not in ids, "Duplicate GED event " + event["id"])
        ids.add(event["id"])
        entry["ged_records"] += 1
        if event["date_prec"] != "1" or not event["date_start"] or event["date_start"] != event["date_end"]:
            continue
        entry["exact_day_records"] += 1
        if event["where_prec"] not in {"1", "2"}:
            continue
        if not event["latitude"] or not event["longitude"]:
            continue
        if -90 <= float(event["latitude"]) <= 90 and -180 <= float(event["longitude"]) <= 180:
            column = "exact_day_place_records" if event["where_prec"] == "1" else "exact_day_area_records"
            entry[column] += 1
    for row in inventory:
        require(row["exact_day_place_records"] + row["exact_day_area_records"]
                <= row["exact_day_records"] <= row["ged_records"], "Invalid counts: " + row["episode_key"])
        require(row["event_window"] != "before GED" or not row["ged_records"], "Unexpected pre-1989 join")
    return sorted(inventory, key=lambda x: (x["first_active_year"], int(x["conflict_id"])))


def early_inventory(path):
    # Find wars by overlap, then retain all intervals for those IDs, including
    # intervals that ended before 1914. Multiple rows can describe participants.
    result = []
    for name, series in SERIES.items():
        member = "INTRA-STATE WARS v5.1 CSV.csv" if name.endswith(".zip") else None
        groups = collections.defaultdict(list)
        for row in records(path / name, member, "cp1252"):
            for field, value in row.items():
                if not field or not re.fullmatch(r"StartY(ea)?r\d*", field) or not value:
                    continue
                start = int(value)
                if start <= 0:
                    continue
                end = int(row[field.replace("Start", "End")])
                if start <= 1945:
                    require(end >= start, f"Review unknown COW end in {name}: {row['WarNum']}")
                groups[row["WarNum"]].append((start, end, row))
        for number, spans in groups.items():
            if not any(start <= 1945 and end >= 1914 for start, end, _ in spans):
                continue
            names = {" ".join(row["WarName"].split()) for _, _, row in spans}
            require(len(names) == 1, f"Review aliases in {series} {number}")
            years = sorted({year for start, end, _ in spans for year in range(start, end + 1)})
            transitions = {}
            for key in ("TransFrom", "TransTo"):
                links = {row[key] for _, _, row in spans if row[key] != "-8"}
                transitions[key] = " | ".join(sorted(links))
            result.append(dict(
                source_key=f"{series}-{number}", series=series, war_num=number,
                source_name=names.pop(), first_year=years[0], last_year=years[-1],
                years_in_source=" | ".join(map(str, years)), trans_from=transitions["TransFrom"],
                trans_to=transitions["TransTo"], overlaps_ucdp_era="yes" if years[-1] >= 1946 else "",
                curated_candidate={"106": "ww1", "139": "ww2"}.get(number, "") if series == "inter-state" else "",
            ))
    require(len(result) == 103, "Recheck the COW candidate set")
    return sorted(result, key=lambda x: (x["first_year"], x["source_key"]))


def save_or_check(entries, path, check):
    out = io.StringIO(newline="")
    writer = csv.DictWriter(out, fieldnames=entries[0].keys(), lineterminator="\n")
    writer.writeheader()
    writer.writerows(entries)
    if check:
        if path.read_text(encoding="utf-8") != out.getvalue():
            sys.exit(f"{path.name} differs. Review sources and the catalog crosswalk.")
    else:
        path.write_text(out.getvalue(), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=ROOT / "work/ucdp")
    parser.add_argument("--early-dir", type=Path, help="Optional directory containing the four COW archives")
    parser.add_argument("--check", action="store_true", help="Compare the inventory to the checked-in CSV")
    args = parser.parse_args()
    inventory = build_inventory(args.data_dir)
    print("UCDP/PRIO v26.1 • 134 of 303 IDs • 178 qualifying episodes • 700 war years")
    for field in ("source_status", "start_prec2", "event_window", "end_comparison"):
        print(field, dict(collections.Counter(r[field] for r in inventory)))
    print("Matching ends with day precision in the earlier dataset",
          sum(r["end_comparison"] == "same end" and r["older_end_prec"] == "1" for r in inventory))
    print("Monitored ID matches", len({r["conflict_id"] for r in inventory if r["monitored_id_match"]}))
    for column in ("ged_records", "exact_day_records", "exact_day_place_records", "exact_day_area_records"):
        print(column, sum(x[column] for x in inventory), "records in", sum(x[column] > 0 for x in inventory), "episodes")
    if args.early_dir:
        early = early_inventory(args.early_dir)
        print("COW candidates from 1914–1945", dict(collections.Counter(r["series"] for r in early)))
        save_or_check(early, EARLY_OUT, args.check)
    save_or_check(inventory, OUT, args.check)


if __name__ == "__main__":
    main()
