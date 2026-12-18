"""Data centers snapshot matches the saved Census, LBNL, and EIA files."""

from __future__ import annotations

import json
from pathlib import Path

from scripts.fetch.data_centers import ANNOUNCEMENTS, read_eia_table, read_private_workbook, _lbnl_figures

ROOT = Path(__file__).resolve().parents[1]
DOC = json.loads((ROOT / "frontend" / "data" / "data_centers.json").read_text(encoding="utf-8"))
SA = ROOT / "data" / "raw" / "census" / "c30" / "privsatime.xlsx"
NSA = ROOT / "data" / "raw" / "census" / "c30" / "privtime.xlsx"
EIA = ROOT / "data" / "raw" / "eia" / "aeo2026_table5.xlsx"
PDF = ROOT / "data" / "raw" / "lbnl" / "lbnl-2001637.pdf"
BANNED = ("\u2013", "\u2014", "\u2015")


def test_census_points_match_workbooks():
    sa = read_private_workbook(SA)
    nsa = read_private_workbook(NSA)
    assert DOC["construction"]["saar"]["points"] == sa["points"]
    assert DOC["construction"]["nsa"]["points"] == nsa["points"]
    assert DOC["construction"]["saar"]["parent"] == "Office"
    assert sa["release_date"] == nsa["release_date"]
    assert [point["date"] for point in sa["points"]] == [point["date"] for point in nsa["points"]]
    assert [point["status"] for point in sa["points"]] == [point["status"] for point in nsa["points"]]
    assert sa["points"][0]["date"] < sa["points"][-1]["date"]
    assert all(point["value"].isdigit() for point in sa["points"])


def test_eia_series_match_table_five():
    eia = read_eia_table(EIA)
    assert DOC["eia"]["series"] == eia["series"]
    assert DOC["eia"]["scenario"] == "Counterfactual Baseline"
    assert any(item["series_id"] == "CKI000:ga_DataCtrServ" for item in eia["series"])
    assert "Standalone data centers are not modeled as a distinct building type" in eia["scope"]


def test_lbnl_figures_are_in_the_saved_pdf():
    assert DOC["lbnl"]["figures"] == _lbnl_figures(PDF)
    assert any(figure["kind"] == "The report's projection range" for figure in DOC["lbnl"]["figures"])


def test_announcements_match_the_checked_catalog():
    rows = DOC["announced_projects"]["rows"]
    assert [row["id"] for row in rows] == [item["id"] for item in ANNOUNCEMENTS]
    for row, item in zip(rows, ANNOUNCEMENTS):
        assert row["url"] == item["url"]
        assert row["company"] == item["company"]
        assert row["location"] == item["location"]
        assert row["investment"] == item["investment"]
        assert row["capacity"] == item["capacity"]
        assert row["date"] == item["date"]
        assert row["url"].startswith("https://")


def test_snapshot_gap_and_copy():
    assert DOC["gap"] == "No official federal count of U.S. data center projects or planned builds exists."
    assert DOC["snapshot"]["last_updated"]
    assert DOC["snapshot"]["next_update"]
    text = json.dumps(DOC, ensure_ascii=False)
    for char in BANNED:
        assert char not in text
    cadence = json.loads((ROOT / "frontend" / "data" / "cadence.json").read_text(encoding="utf-8"))
    assert cadence["pages"]["data-centers"]["title"] == "Data centers"
