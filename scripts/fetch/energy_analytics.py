"""U.S. energy analytics snapshot from EIA public files. No API key.

Generation and primary energy production come from the Monthly Energy Review
bulk file (TOTAL.zip). Capacity and planned generators come from the latest
EIA-860M workbook whose download is a real spreadsheet.

The committed TOTAL.zip is the file the rest of the site already checks.
This script re-downloads TOTAL.zip and uses it only when the annual series
on the energy page differ. It never overwrites data/raw/eia/TOTAL.zip.
"""

from __future__ import annotations

import io
import re
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

import openpyxl

from .common import RAW, download, rel, sha256_bytes, sha256_file, utc_now, write_bytes, write_json
from .energy import US_LEVELS, _index_total, _us_series

EIA = "U.S. Energy Information Administration"
ROOT = Path(__file__).resolve().parents[2]
ENERGY_JSON = ROOT / "frontend" / "data" / "energy.json"
TOTAL_PATH = RAW / "eia" / "TOTAL.zip"
TOTAL_OVERRIDE = RAW / "eia" / "TOTAL_mer.zip"
EIA860_DIR = RAW / "eia"
EIA860_PAGE = "https://www.eia.gov/electricity/data/eia860m/"
MER_HOME = "https://www.eia.gov/totalenergy/data/monthly/"
TOTAL_URL = "https://www.eia.gov/opendata/bulk/TOTAL.zip"
GEN_PAGE = "https://www.eia.gov/totalenergy/data/browser/index.php?tbl=T07.02A"
PROD_PAGE = "https://www.eia.gov/totalenergy/data/browser/index.php?tbl=T01.01"
PROD_ID = "TOTAL.TEPRBUS.A"

LEVEL_IDS = (
    ("eia_us_gen_coal", "Coal"),
    ("eia_us_gen_natural_gas", "Natural gas"),
    ("eia_us_gen_nuclear", "Nuclear"),
    ("eia_us_gen_hydro", "Conventional hydroelectric"),
    ("eia_us_gen_wind", "Wind"),
    ("eia_us_gen_solar", "Solar"),
    ("eia_us_gen_petroleum", "Petroleum"),
    ("eia_us_gen_other", "Other"),
)

BANNED = ("\u2013", "\u2014", "\u2015")
MONTHS = (
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
)


def _q(value: Decimal, places: str) -> str:
    return format(value.quantize(Decimal(places), rounding=ROUND_HALF_UP), "f")


def _mw(value: Decimal) -> str:
    text = _q(value, "0.001")
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    return text


def _plain(value: object) -> str:
    text = "" if value is None else str(value)
    text = " ".join(text.split())
    for char in BANNED:
        text = text.replace(char, "-")
    return text


def _year(value: object) -> str | None:
    text = _plain(value)
    if len(text) == 4 and text.isdigit():
        return text
    return None


def _month(value: object) -> str | None:
    text = _plain(value)
    if not text or not text.isdigit():
        return None
    number = int(text)
    if 1 <= number <= 12:
        return str(number)
    return None


def _decimal(value: object) -> Decimal | None:
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, str):
        text = value.strip().replace(",", "")
        if not text:
            return None
        try:
            return Decimal(text)
        except Exception:
            return None
    if isinstance(value, int):
        return Decimal(value)
    if isinstance(value, float):
        return Decimal(str(value)).quantize(Decimal("0.001"), rounding=ROUND_HALF_UP)
    return None


def _labeled_date(html: str, label: str) -> str:
    match = re.search(rf"{re.escape(label)}:</span>\s*<span class=\"date\">\s*([^<]+)", html)
    if not match:
        raise RuntimeError(f"EIA page is missing {label}")
    text = _plain(match.group(1))
    if not text:
        raise RuntimeError(f"EIA page has an empty {label}")
    return text


def _xlsx_urls(html: str) -> list[str]:
    found = []
    seen = set()
    for href in re.findall(r'href="([^"]+\.xlsx)"', html, flags=re.I):
        url = href if href.startswith("http") else "https://www.eia.gov" + href
        if url in seen:
            continue
        seen.add(url)
        found.append(url)
    if not found:
        raise RuntimeError("EIA-860M page has no xlsx link")
    return found


def _is_workbook(payload: bytes) -> bool:
    return len(payload) > 1_000_000 and payload[:2] == b"PK"


def _sheet_rows(workbook, name: str) -> tuple[str, list[str], list[tuple]]:
    if name not in workbook.sheetnames:
        raise RuntimeError(f"EIA-860M workbook has no {name} sheet")
    sheet = workbook[name]
    rows = sheet.iter_rows(values_only=True)
    title_row = next(rows)
    title = _plain(title_row[0] if title_row else "")
    next(rows)  # blank row under the title
    header_row = next(rows)
    header = [_plain(cell) for cell in header_row]
    if "Nameplate Capacity (MW)" not in header:
        raise RuntimeError(f"{name} sheet is missing Nameplate Capacity (MW)")
    data = []
    for row in rows:
        if row is None or all(cell is None or _plain(cell) == "" for cell in row):
            continue
        data.append(tuple(row))
    return title, header, data


def _col(header: list[str], name: str) -> int:
    try:
        return header.index(name)
    except ValueError as exc:
        raise RuntimeError(f"EIA-860M sheet is missing {name}") from exc


def _cell(row: tuple, index: int) -> object:
    if index >= len(row):
        return None
    return row[index]


def _as_of(title: str) -> tuple[str, str, str]:
    match = re.search(r"as of ([A-Za-z]+) (\d{4})", title)
    if not match or match.group(1) not in MONTHS:
        raise RuntimeError(f"Unexpected EIA-860M title: {title}")
    month, year = match.group(1), match.group(2)
    return f"{month} {year}", month, year


def _add(bucket: dict[str, dict[str, Decimal]], year: str, technology: str, mw: Decimal) -> None:
    year_bucket = bucket.setdefault(year, {})
    year_bucket[technology] = year_bucket.get(technology, Decimal(0)) + mw


def _matrix(bucket: dict[str, dict[str, Decimal]], start: str | None = None) -> list[dict]:
    years = sorted(year for year in bucket if start is None or year >= start)
    rows = []
    for year in years:
        techs = bucket[year]
        total = sum(techs.values(), Decimal(0))
        rows.append(
            {
                "year": year,
                "total_mw": _mw(total),
                "by_technology": {name: _mw(techs[name]) for name in sorted(techs)},
            }
        )
    return rows


def _chart_split(rows: list[dict], keep: int = 7) -> dict:
    totals: dict[str, Decimal] = {}
    for row in rows:
        for name, value in row["by_technology"].items():
            totals[name] = totals.get(name, Decimal(0)) + Decimal(value)
    ranked = sorted(totals, key=lambda name: (-totals[name], name))
    head = ranked[:keep]
    series = []
    for name in head:
        series.append(
            {
                "id": name,
                "name": name,
                "points": [{"date": row["year"], "value": row["by_technology"].get(name, "0")} for row in rows],
            }
        )
    other_names = ranked[keep:]
    if other_names:
        points = []
        for row in rows:
            other = sum((Decimal(row["by_technology"].get(name, "0")) for name in other_names), Decimal(0))
            points.append({"date": row["year"], "value": _mw(other)})
        series.append(
            {
                "id": "Other technologies",
                "name": "Other technologies",
                "computed": True,
                "inputs": other_names,
                "points": points,
            }
        )
    return {
        "technologies": head,
        "other_technologies": other_names,
        "series": series,
        "total": [{"date": row["year"], "value": row["total_mw"]} for row in rows],
    }


def _parse_inventory(payload: bytes) -> dict:
    workbook = openpyxl.load_workbook(io.BytesIO(payload), read_only=True, data_only=True)
    try:
        operating_title, operating_header, operating_rows = _sheet_rows(workbook, "Operating")
        planned_title, planned_header, planned_rows = _sheet_rows(workbook, "Planned")
        retired_title, retired_header, retired_rows = _sheet_rows(workbook, "Retired")
    finally:
        workbook.close()

    as_of, as_of_month, as_of_year = _as_of(operating_title)
    if _as_of(planned_title)[0] != as_of or _as_of(retired_title)[0] != as_of:
        raise RuntimeError("EIA-860M sheet titles do not share one inventory month")

    additions: dict[str, dict[str, Decimal]] = {}
    retirements: dict[str, dict[str, Decimal]] = {}
    added_rows = 0
    retired_count = 0
    skipped_operating = 0
    skipped_retired = 0
    skipped_planned = 0
    states = set()

    op_name = _col(operating_header, "Technology")
    op_mw = _col(operating_header, "Nameplate Capacity (MW)")
    op_year = _col(operating_header, "Operating Year")
    op_state = _col(operating_header, "Plant State")
    for row in operating_rows:
        state = _plain(_cell(row, op_state))
        if state == "PR":
            skipped_operating += 1
            continue
        year = _year(_cell(row, op_year))
        mw = _decimal(_cell(row, op_mw))
        technology = _plain(_cell(row, op_name)) or "Not reported"
        if year is None or mw is None:
            skipped_operating += 1
            continue
        states.add(state)
        _add(additions, year, technology, mw)
        added_rows += 1

    ret_name = _col(retired_header, "Technology")
    ret_mw = _col(retired_header, "Nameplate Capacity (MW)")
    ret_year = _col(retired_header, "Retirement Year")
    ret_state = _col(retired_header, "Plant State")
    retirement_years = []
    for row in retired_rows:
        state = _plain(_cell(row, ret_state))
        if state == "PR":
            skipped_retired += 1
            continue
        year = _year(_cell(row, ret_year))
        mw = _decimal(_cell(row, ret_mw))
        technology = _plain(_cell(row, ret_name)) or "Not reported"
        if year is None or mw is None:
            skipped_retired += 1
            continue
        _add(retirements, year, technology, mw)
        retirement_years.append(year)
        retired_count += 1

    plan_entity = _col(planned_header, "Entity Name")
    plan_plant = _col(planned_header, "Plant Name")
    plan_state = _col(planned_header, "Plant State")
    plan_gen = _col(planned_header, "Generator ID")
    plan_plant_id = _col(planned_header, "Plant ID")
    plan_mw = _col(planned_header, "Nameplate Capacity (MW)")
    plan_tech = _col(planned_header, "Technology")
    plan_month = _col(planned_header, "Planned Operation Month")
    plan_year = _col(planned_header, "Planned Operation Year")
    plan_status = _col(planned_header, "Status")
    planned = []
    by_tech: dict[str, Decimal] = {}
    by_year: dict[str, Decimal] = {}
    for row in planned_rows:
        state = _plain(_cell(row, plan_state))
        if state == "PR":
            skipped_planned += 1
            continue
        mw = _decimal(_cell(row, plan_mw))
        technology = _plain(_cell(row, plan_tech)) or "Not reported"
        year = _year(_cell(row, plan_year))
        if mw is None:
            skipped_planned += 1
            continue
        record = {
            "entity_name": _plain(_cell(row, plan_entity)),
            "plant_name": _plain(_cell(row, plan_plant)),
            "plant_id": _plain(_cell(row, plan_plant_id)),
            "generator_id": _plain(_cell(row, plan_gen)),
            "state": state,
            "technology": technology,
            "nameplate_mw": _mw(mw),
            "planned_operation_month": _month(_cell(row, plan_month)) or "",
            "planned_operation_year": year or "",
            "status": _plain(_cell(row, plan_status)),
        }
        planned.append((mw, record))
        by_tech[technology] = by_tech.get(technology, Decimal(0)) + mw
        if year:
            by_year[year] = by_year.get(year, Decimal(0)) + mw

    planned.sort(key=lambda item: (-item[0], item[1]["plant_name"], item[1]["generator_id"], item[1]["plant_id"]))
    top = [record for _mw_value, record in planned[:25]]
    tied = False
    if len(planned) > 25 and planned[24][0] == planned[25][0]:
        tied = True
        cutoff = planned[24][0]
        top.extend(record for mw, record in planned[25:] if mw == cutoff)

    addition_rows = _matrix(additions)
    retirement_rows = _matrix(retirements)
    from_2001 = [row for row in addition_rows if row["year"] >= "2001"]
    retired_from_2001 = [row for row in retirement_rows if row["year"] >= "2001"]
    partial_years = [as_of_year]
    latest_complete = str(int(as_of_year) - 1) if as_of_month != "December" else as_of_year

    return {
        "inventory_as_of": as_of,
        "inventory_month": as_of_month,
        "inventory_year": as_of_year,
        "partial_years": partial_years,
        "latest_complete_capacity_year": latest_complete,
        "operating_title": operating_title,
        "planned_title": planned_title,
        "retired_title": retired_title,
        "operating_generators": added_rows,
        "retired_generators": retired_count,
        "planned_generators": len(planned),
        "skipped_operating_rows": skipped_operating,
        "skipped_retired_rows": skipped_retired,
        "skipped_planned_rows": skipped_planned,
        "states_on_operating_sheet": len(states),
        "retirement_year_min": min(retirement_years) if retirement_years else "",
        "retirement_year_max": max(retirement_years) if retirement_years else "",
        "capacity_added": {
            "unit": "MW",
            "rows": addition_rows,
            "from_2001": from_2001,
            "chart": _chart_split(from_2001),
        },
        "retirements": {
            "unit": "MW",
            "rows": retirement_rows,
            "from_2001": retired_from_2001,
            "chart": _chart_split(retired_from_2001),
        },
        "planned": {
            "top": top,
            "top_tie_at_cutoff": tied,
            "by_technology": [
                {"technology": name, "nameplate_mw": _mw(by_tech[name])}
                for name in sorted(by_tech, key=lambda name: (-by_tech[name], name))
            ],
            "by_year": [
                {"year": year, "nameplate_mw": _mw(by_year[year])}
                for year in sorted(by_year)
            ],
        },
    }


def _points(series: dict) -> list[dict]:
    return [{"date": point["date"], "value": point["value"]} for point in series["points"]]


def _by_year(series: dict) -> dict[str, Decimal]:
    return {point["date"]: Decimal(point["value"]) for point in series["points"]}


def _generation_block(series_list: list[dict]) -> dict:
    by_id = {item["id"]: item for item in series_list}
    total = _by_year(by_id["eia_us_gen_total"])
    levels = []
    for series_id, label in LEVEL_IDS:
        values = _by_year(by_id[series_id])
        share = []
        twh = []
        for year in sorted(values):
            twh.append({"date": year, "value": _q(values[year] / Decimal(1000), "0.001")})
            if year in total and total[year] != 0:
                share.append({"date": year, "value": _q(values[year] / total[year] * Decimal(100), "0.001")})
        levels.append(
            {
                "id": series_id,
                "name": label,
                "million_kwh": _points(by_id[series_id]),
                "twh": twh,
                "share_percent": share,
            }
        )
    total_twh = [{"date": year, "value": _q(total[year] / Decimal(1000), "0.001")} for year in sorted(total)]
    yoy = []
    years = sorted(total)
    for previous, year in zip(years, years[1:]):
        absolute = total[year] - total[previous]
        percent = (total[year] / total[previous] - Decimal(1)) * Decimal(100) if total[previous] != 0 else None
        yoy.append(
            {
                "year": year,
                "prior_year": previous,
                "absolute_million_kwh": _q(absolute, "0.001"),
                "absolute_twh": _q(absolute / Decimal(1000), "0.001"),
                "percent": _q(percent, "0.001") if percent is not None else "",
            }
        )
    latest = years[-1]
    return {
        "latest_year": latest,
        "first_year": years[0],
        "total_million_kwh": _points(by_id["eia_us_gen_total"]),
        "total_twh": total_twh,
        "sources": levels,
        "yoy": yoy,
    }


def _production_block(objects: dict[str, dict]) -> dict:
    obj = objects[PROD_ID]
    if obj.get("units") != "Trillion Btu":
        raise RuntimeError(f"{PROD_ID} units were {obj.get('units')}")
    points = []
    for year, value in obj.get("data") or []:
        if isinstance(value, bool) or value is None or isinstance(value, str):
            continue
        token = str(value) if isinstance(value, int) else format(value, "f")
        points.append({"date": str(year), "value": token})
    points.sort(key=lambda point: point["date"])
    if not points:
        raise RuntimeError(f"{PROD_ID} has no numbers")
    return {
        "series_id": PROD_ID,
        "name": "Total primary energy production",
        "units": "Trillion Btu",
        "first_year": points[0]["date"],
        "latest_year": points[-1]["date"],
        "points": points,
    }


def _generation_from_zip(path: Path) -> tuple[dict, dict]:
    payload = path.read_bytes()
    objects = _index_total(payload)
    # Table 1.1 is in the same file and is not part of _index_total.
    import json
    import zipfile

    wanted = PROD_ID
    found = None
    with zipfile.ZipFile(io.BytesIO(payload)) as archive:
        name = next(item for item in archive.namelist() if item.endswith("TOTAL.txt"))
        with archive.open(name) as handle:
            for raw in handle:
                line = raw.decode("utf-8")
                if wanted not in line:
                    continue
                obj = json.loads(line, parse_float=Decimal)
                if obj.get("series_id") == wanted:
                    found = obj
                    break
    if found is None:
        raise RuntimeError(f"Monthly Energy Review bulk file is missing {wanted}")
    objects[wanted] = found
    series = _us_series({key: objects[key] for key in {row[2] for row in US_LEVELS}})
    return _generation_block(series), _production_block(objects)


def _series_signature(path: Path) -> dict[str, dict[str, str]]:
    generation, production = _generation_from_zip(path)
    signature = {
        "total": {point["date"]: point["value"] for point in generation["total_million_kwh"]},
        "production": {point["date"]: point["value"] for point in production["points"]},
    }
    for source in generation["sources"]:
        signature[source["id"]] = {point["date"]: point["value"] for point in source["million_kwh"]}
    return signature


def build_snapshot(
    *,
    total_path: Path,
    eia860_path: Path,
    eia860_url: str,
    eia860_release_date: str,
    eia860_next_release: str,
    mer_release: str,
    mer_release_date: str,
    mer_next_release: str,
    total_checked_sha256: str,
    total_checked_at: str,
    series_match_committed_zip: bool,
) -> dict:
    fetched_at = utc_now()
    generation, production = _generation_from_zip(total_path)
    inventory = _parse_inventory(eia860_path.read_bytes())
    eia860_sha = sha256_file(eia860_path)
    total_sha = sha256_file(total_path)
    snapshot = {
        "fetched_at": fetched_at,
        "last_updated": fetched_at[:10],
        "next_update": (
            f"{eia860_next_release} for the EIA-860M inventory. "
            f"The Monthly Energy Review next release is {mer_next_release}"
        ),
    }
    document = {
        "snapshot": snapshot,
        "sources": [
            {
                "id": "eia_mer_total",
                "publisher": EIA,
                "title": "Monthly Energy Review bulk file (TOTAL.zip)",
                "url": TOTAL_URL,
                "page_url": MER_HOME,
                "generation_url": GEN_PAGE,
                "production_url": PROD_PAGE,
                "release": mer_release,
                "release_date": mer_release_date,
                "next_release": mer_next_release,
                "path": rel(total_path),
                "sha256": total_sha,
                "retrieved_at": fetched_at if total_path == TOTAL_OVERRIDE else "2026-10-24T04:49:05Z",
                "checked_at": total_checked_at,
                "checked_sha256": total_checked_sha256,
                "series_match_committed_zip": series_match_committed_zip,
            },
            {
                "id": "eia_860m",
                "publisher": EIA,
                "title": f"Preliminary Monthly Electric Generator Inventory, {inventory['inventory_as_of']}",
                "url": eia860_url,
                "page_url": EIA860_PAGE,
                "release": inventory["inventory_as_of"],
                "release_date": eia860_release_date,
                "next_release": eia860_next_release,
                "path": rel(eia860_path),
                "sha256": eia860_sha,
                "retrieved_at": fetched_at,
                "inventory_as_of": inventory["inventory_as_of"],
            },
        ],
        "generation": generation,
        "production": production,
        "inventory": inventory,
    }
    encoded = __import__("json").dumps(document, ensure_ascii=False)
    for char in BANNED:
        if char in encoded:
            raise RuntimeError("Energy snapshot contains a banned dash")
    return document


def _download_860m(html: str) -> tuple[str, bytes]:
    errors = []
    for url in _xlsx_urls(html):
        payload = download(url, timeout=300)
        if _is_workbook(payload):
            return url, payload
        errors.append(f"{url} ({len(payload)} bytes)")
    raise RuntimeError("No EIA-860M xlsx was a workbook. Tried " + "; ".join(errors[:6]))


def fetch() -> dict:
    eia_html = download(EIA860_PAGE, timeout=120).decode("utf-8", "replace")
    mer_html = download(MER_HOME, timeout=120).decode("utf-8", "replace")
    eia860_url, eia860_payload = _download_860m(eia_html)
    filename = eia860_url.rstrip("/").split("/")[-1]
    eia860_path = EIA860_DIR / filename
    write_bytes(eia860_path, eia860_payload)
    for old in EIA860_DIR.glob("*generator*.xlsx"):
        if old != eia860_path:
            old.unlink()

    checked_at = utc_now()
    remote_total = download(TOTAL_URL, timeout=300)
    remote_sha = sha256_bytes(remote_total)
    remote_tmp = RAW / "eia" / "_TOTAL_remote.zip"
    write_bytes(remote_tmp, remote_total)
    match = _same_signature(TOTAL_PATH, remote_tmp) if TOTAL_PATH.is_file() else False
    if match:
        total_path = TOTAL_PATH
        remote_tmp.unlink()
    else:
        write_bytes(TOTAL_OVERRIDE, remote_total)
        remote_tmp.unlink()
        total_path = TOTAL_OVERRIDE
        print("MER annual series differ from data/raw/eia/TOTAL.zip. Energy snapshot uses data/raw/eia/TOTAL_mer.zip.")

    # Release label on the MER home page is the edition month, for example "November 2026".
    mer_edition = _plain(re.search(r'class="release-dates">\s*<span[^>]*>\s*([A-Za-z]+ \d{4})', mer_html).group(1))
    document = build_snapshot(
        total_path=total_path,
        eia860_path=eia860_path,
        eia860_url=eia860_url,
        eia860_release_date=_labeled_date(eia_html, "Release Date"),
        eia860_next_release=_labeled_date(eia_html, "Next Release Date"),
        mer_release=mer_edition,
        mer_release_date=_labeled_date(mer_html, "Release Date"),
        mer_next_release=_labeled_date(mer_html, "Next Release Date"),
        total_checked_sha256=remote_sha,
        total_checked_at=checked_at,
        series_match_committed_zip=match and total_path == TOTAL_PATH,
    )
    write_json(ENERGY_JSON, document)
    inventory = document["inventory"]
    generation = document["generation"]
    production = document["production"]
    print(
        f"energy snapshot {document['snapshot']['fetched_at']} "
        f"generation {generation['latest_year']} {generation['total_million_kwh'][-1]['value']} "
        f"production {production['latest_year']} {production['points'][-1]['value']} "
        f"860m {inventory['inventory_as_of']} planned {inventory['planned_generators']}"
    )
    return document


def _same_signature(path: Path, other: Path) -> bool:
    return _series_signature(path) == _series_signature(other)


def rebuild() -> dict:
    """Rewrite the snapshot from the files already saved, keeping the recorded EIA dates."""
    import json

    current = json.loads(ENERGY_JSON.read_text(encoding="utf-8"))
    mer = next(item for item in current["sources"] if item["id"] == "eia_mer_total")
    eia = next(item for item in current["sources"] if item["id"] == "eia_860m")
    total_path = ROOT / mer["path"]
    eia_path = ROOT / eia["path"]
    document = build_snapshot(
        total_path=total_path,
        eia860_path=eia_path,
        eia860_url=eia["url"],
        eia860_release_date=eia["release_date"],
        eia860_next_release=eia["next_release"],
        mer_release=mer["release"],
        mer_release_date=mer["release_date"],
        mer_next_release=mer["next_release"],
        total_checked_sha256=mer["checked_sha256"],
        total_checked_at=mer["checked_at"],
        series_match_committed_zip=bool(mer["series_match_committed_zip"]),
    )
    if total_path == TOTAL_PATH:
        document["sources"][0]["retrieved_at"] = mer["retrieved_at"]
    write_json(ENERGY_JSON, document)
    print(f"rebuilt {document['snapshot']['fetched_at']} top {len(document['inventory']['planned']['top'])}")
    return document


if __name__ == "__main__":
    fetch()
