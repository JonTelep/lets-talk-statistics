"""Energy snapshot values match the saved EIA files."""

from __future__ import annotations

import json
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

import openpyxl

from scripts.fetch.energy_analytics import _generation_from_zip, _parse_inventory

ROOT = Path(__file__).resolve().parents[1]
ENERGY = ROOT / "frontend" / "data" / "energy.json"
SITE = ROOT / "frontend" / "data" / "site.json"
CADENCE = ROOT / "frontend" / "data" / "cadence.json"
BANNED = ("\u2013", "\u2014", "\u2015")


def load():
    return json.loads(ENERGY.read_text(encoding="utf-8"))


def test_snapshot_has_vintage_and_no_banned_dashes():
    text = ENERGY.read_text(encoding="utf-8")
    for char in BANNED:
        assert char not in text
    doc = json.loads(text)
    assert doc["snapshot"]["last_updated"]
    assert "December 23, 2026" in doc["snapshot"]["next_update"]
    assert "December 2026" in doc["snapshot"]["next_update"]
    mer = next(item for item in doc["sources"] if item["id"] == "eia_mer_total")
    eia = next(item for item in doc["sources"] if item["id"] == "eia_860m")
    assert mer["release"] == "November 2026"
    assert mer["release_date"] == "November 24, 2026"
    assert mer["series_match_committed_zip"] is True
    assert eia["release"] == "October 2026"
    assert eia["release_date"] == "November 24, 2026"
    skipped_urls = " ".join(item["url"] for item in eia["skipped_newer_files"])
    assert "november_generator2026.xlsx" in skipped_urls
    assert "december_generator2026.xlsx" in skipped_urls
    assert (ROOT / mer["path"]).is_file()
    assert (ROOT / eia["path"]).is_file()


def test_generation_and_production_match_the_bulk_file():
    doc = load()
    mer = next(item for item in doc["sources"] if item["id"] == "eia_mer_total")
    generation, production = _generation_from_zip(ROOT / mer["path"])
    assert generation == doc["generation"]
    assert production == doc["production"]
    snap_total = {point["date"]: point["value"] for point in doc["generation"]["total_million_kwh"]}
    latest = doc["generation"]["latest_year"]
    assert latest == "2025"
    assert snap_total[latest] == "4429501.604"
    assert doc["generation"]["total_series_id"] == "TOTAL.ELETPUS.A"
    solar = next(item for item in doc["generation"]["sources"] if item["id"] == "eia_us_gen_solar")
    assert solar["series_id"] == "TOTAL.SOETPUS.A"
    assert solar["published"] is True
    assert solar["million_kwh"][-1]["value"] == "295671.383"
    other = next(item for item in doc["generation"]["sources"] if item["id"] == "eia_us_gen_other")
    assert other["published"] is False
    small = doc["generation"]["small_scale_solar"]
    assert small["series_id"] == "TOTAL.SOT7PUS.A"
    assert small["table"] == "10.6"
    assert small["included_in_total"] is False
    assert small["million_kwh"][-1]["value"] == "93148.477"
    named = sum(
        (Decimal(item["million_kwh"][-1]["value"]) for item in doc["generation"]["sources"]),
        Decimal(0),
    )
    assert named == Decimal(snap_total[latest])
    assert doc["production"]["points"][-1] == {"date": "2025", "value": "107162.83"}
    yoy = doc["generation"]["yoy"][-1]
    current = Decimal(snap_total["2025"])
    prior = Decimal(snap_total["2024"])
    assert yoy["absolute_million_kwh"] == format((current - prior).quantize(Decimal("0.001")), "f")
    percent = (current / prior - Decimal(1)) * Decimal(100)
    assert yoy["percent"] == format(percent.quantize(Decimal("0.001"), rounding=ROUND_HALF_UP), "f")


def test_inventory_matches_the_workbook():
    doc = load()
    eia = next(item for item in doc["sources"] if item["id"] == "eia_860m")
    parsed = _parse_inventory((ROOT / eia["path"]).read_bytes())
    assert parsed == doc["inventory"]
    assert parsed["inventory_as_of"] == "October 2026"
    assert parsed["retirement_year_min"] == "2002"
    assert parsed["planned"]["top"][0]["plant_name"] == "Coastal Virginia Offshore Wind (CVOW) Commercial Project"
    assert parsed["planned"]["top"][0]["nameplate_mw"] == "2640"
    assert parsed["planned"]["top_tie_at_cutoff"] is True
    assert len(parsed["planned"]["top"]) == 26


def test_operating_year_2025_sum_is_independent_of_the_parser():
    doc = load()
    eia = next(item for item in doc["sources"] if item["id"] == "eia_860m")
    workbook = openpyxl.load_workbook(ROOT / eia["path"], read_only=True, data_only=True)
    sheet = workbook["Operating"]
    rows = sheet.iter_rows(values_only=True)
    next(rows)
    next(rows)
    header = [str(cell) if cell is not None else "" for cell in next(rows)]
    year_i = header.index("Operating Year")
    mw_i = header.index("Nameplate Capacity (MW)")
    state_i = header.index("Plant State")
    total = Decimal(0)
    for row in rows:
        if str(row[state_i] or "").strip() == "PR":
            continue
        if str(row[year_i] or "").strip() != "2025":
            continue
        value = row[mw_i]
        if isinstance(value, bool) or value is None or value == "":
            continue
        if isinstance(value, float):
            total += Decimal(str(value)).quantize(Decimal("0.001"), rounding=ROUND_HALF_UP)
        else:
            total += Decimal(str(value).replace(",", ""))
    workbook.close()
    row = next(item for item in doc["inventory"]["capacity_added"]["rows"] if item["year"] == "2025")
    assert Decimal(row["total_mw"]) == total


def test_cadence_covers_every_saved_source():
    site = json.loads(SITE.read_text(encoding="utf-8"))
    cadence = json.loads(CADENCE.read_text(encoding="utf-8"))
    assert {item["id"] for item in site["sources"]} == set(cadence["sources"])
    for page in ("prices", "budget", "economy", "energy", "data-centers", "immigration", "crime", "sources", "updates"):
        assert cadence["pages"][page]["next_update"]
        for char in BANNED:
            assert char not in cadence["pages"][page]["next_update"]
    for item in cadence["sources"].values():
        assert item["page"]
        assert item["use"]
        assert item["cadence"]
        for char in BANNED:
            assert char not in item["use"]
            assert char not in item["cadence"]
