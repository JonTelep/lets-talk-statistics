"""Data centers snapshot from official Census, LBNL, and EIA files.

Census C30 private construction spending is read from the historical
workbooks. The LBNL 2024 report is accepted only when its published
sentences are in the PDF. EIA Table 5 is read from the workbook cells.
Company announcements are kept only when the live page contains the
phrases this script requires.

No value is estimated, interpolated, or combined across sources.
"""

from __future__ import annotations

import re
import time
from decimal import Decimal
from html import unescape
from pathlib import Path
from urllib.error import HTTPError, URLError

from openpyxl import load_workbook
from pypdf import PdfReader

from .common import RAW, download, rel, sha256_file, utc_now, write_bytes, write_json

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "frontend" / "data" / "data_centers.json"

CENSUS = "U.S. Census Bureau"
HISTORICAL = "https://www.census.gov/construction/c30/historical_data.html"
INDEX = "https://www.census.gov/construction/c30/c30index.html"
SCHEDULE = "https://www.census.gov/construction/c30/release.html"
SA_URL = "https://www.census.gov/construction/c30/xlsx/privsatime.xlsx"
NSA_URL = "https://www.census.gov/construction/c30/xlsx/privtime.xlsx"
SA_PDF = "https://www.census.gov/construction/c30/pdf/privsa.pdf"
NSA_PDF = "https://www.census.gov/construction/c30/pdf/priv.pdf"

LBNL_PDF = "https://eta-publications.lbl.gov/sites/default/files/2024-12/lbnl-2024-united-states-data-center-energy-usage-report_1.pdf"
LBNL_PDF_MIRROR = "https://escholarship.org/content/qt32d6m0d1/qt32d6m0d1.pdf"
LBNL_PAGE = "https://eta-publications.lbl.gov/publications/2024-lbnl-data-center-energy-usage-report"
LBNL_DOI = "https://doi.org/10.71468/P1WC7Q"

EIA_XLSX = "https://www.eia.gov/outlooks/aeo/excel/aeotab5.xlsx"
EIA_PAGE = "https://www.eia.gov/outlooks/aeo/tables_ref.php"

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
MON = {
    "Jan": 1,
    "Feb": 2,
    "Mar": 3,
    "Apr": 4,
    "May": 5,
    "Jun": 6,
    "Jul": 7,
    "Aug": 8,
    "Sep": 9,
    "Oct": 10,
    "Nov": 11,
    "Dec": 12,
}

# Phrases that must appear in the LBNL PDF before a figure is written.
LBNL_FIGURES = (
    {
        "id": "lbnl_2014_2016",
        "period": "2014 to 2016",
        "kind": "Historical estimate in the report",
        "value_as_published": "about 60 TWh",
        "statement": "U.S. data center annual energy use remained stable between 2014 and 2016 at about 60 TWh.",
        "must_contain": ("remained stable between", "about 60 TWh"),
        "locator": "Executive summary",
    },
    {
        "id": "lbnl_2018",
        "period": "2018",
        "kind": "Historical estimate in the report",
        "value_as_published": "about 76 TWh, 1.9% of total annual U.S. electricity consumption",
        "statement": "By 2018 data centers consumed about 76 TWh, representing 1.9% of total annual U.S. electricity consumption.",
        "must_contain": ("about 76 TWh", "1.9% of total annual U.S. electricity consumption"),
        "locator": "Executive summary",
    },
    {
        "id": "lbnl_2023",
        "period": "2023",
        "kind": "Historical estimate in the report",
        "value_as_published": "176 TWh, 4.4% of total U.S. electricity consumption",
        "statement": "U.S. data center energy use reached 176 TWh by 2023, representing 4.4% of total U.S. electricity consumption.",
        "must_contain": ("176 TWh by 2023", "4.4% of total U.S. electricity consumption"),
        "locator": "Executive summary",
    },
    {
        "id": "lbnl_2028_twh",
        "period": "2028",
        "kind": "The report's projection range",
        "value_as_published": "roughly 325 to 580 TWh, 6.7% to 12.0% of forecasted 2028 U.S. electricity consumption",
        "statement": "The report's projection range has a low and high end of roughly 325 and 580 TWh in 2028, representing 6.7% to 12.0% of total U.S. electricity consumption forecasted for 2028.",
        "must_contain": ("roughly 325 and 580 TWh in 2028", "6.7% to 12.0% of total U.S. electricity consumption forecasted for 2028"),
        "locator": "Executive summary, Figure ES-1",
    },
    {
        "id": "lbnl_2028_gw",
        "period": "2028",
        "kind": "The report's statement about that projection range",
        "value_as_published": "74 to 132 GW at the report's assumed 50% capacity utilization",
        "statement": "The report states that, assuming an average capacity utilization rate of 50%, the 2028 projection range would translate to a total power demand for data centers between 74 and 132 GW.",
        "must_contain": ("average capacity utilization rate of 50%", "between 74 and 132 GW"),
        "locator": "Executive summary",
    },
)

ANNOUNCEMENTS = (
    {
        "id": "openai_stargate_2025_01_21",
        "company": "OpenAI, SoftBank, Oracle, and MGX",
        "location": "United States, starting in Texas",
        "investment": "$500 billion over the next four years, with $100 billion to begin deploying immediately",
        "capacity": "Not stated in this announcement",
        "date": "January 21, 2025",
        "url": "https://openai.com/index/announcing-the-stargate-project/",
        "title": "Announcing The Stargate Project",
        "publisher": "OpenAI",
        "needles": (
            "January 21, 2025",
            "intends to invest $500 billion",
            "four years",
            "deploying $100 billion",
            "starting in Texas",
            "SoftBank",
            "Oracle",
            "MGX",
        ),
    },
    {
        "id": "google_virginia_2025_08_27",
        "company": "Google",
        "location": "Chesterfield County, Virginia",
        "investment": "An additional $9 billion in Virginia through 2026 in cloud and AI infrastructure, including a new data center in Chesterfield County",
        "capacity": "Not stated in this announcement",
        "date": "August 27, 2025",
        "url": "https://blog.google/company-news/inside-google/company-announcements/google-american-innovation-virginia/",
        "title": "Google investment in Virginia",
        "publisher": "Google",
        "needles": (
            "Aug 27, 2025",
            "additional $9 billion in Virginia through 2026 in cloud and AI infrastructure",
            "new data center in Chesterfield County",
        ),
    },
    {
        "id": "microsoft_wisconsin_2025_09_18",
        "company": "Microsoft",
        "location": "Mount Pleasant, Wisconsin",
        "investment": "Initial $3.3 billion investment pledge, an additional $4 billion, and a total investment in Wisconsin of more than $7 billion",
        "capacity": "Not stated in this announcement",
        "date": "September 18, 2025",
        "url": "https://blogs.microsoft.com/on-the-issues/2025/09/18/made-in-wisconsin-the-worlds-most-powerful-ai-datacenter/",
        "title": "Microsoft datacenter investment in Mount Pleasant, Wisconsin",
        "publisher": "Microsoft",
        "needles": (
            "Sep 18, 2025",
            "Mount Pleasant, Wisconsin",
            "initial $3.3 billion",
            "an additional $4 billion",
            "more than $7 billion",
        ),
    },
    {
        "id": "google_arkansas_2025_10_02",
        "company": "Google",
        "location": "West Memphis, Arkansas",
        "investment": "A new $4 billion investment in Arkansas through 2027, including the company's first data center in the state, in West Memphis",
        "capacity": "Not stated in this announcement",
        "date": "October 2, 2025",
        "url": "https://blog.google/company-news/inside-google/company-announcements/google-american-innovation-arkansas/",
        "title": "Google investment in Arkansas",
        "publisher": "Google",
        "needles": (
            "Oct 02, 2025",
            "$4 billion investment in Arkansas through 2027",
            "first data center",
            "West Memphis",
        ),
    },
    {
        "id": "amazon_mississippi_2025_11_20",
        "company": "Amazon",
        "location": "Warren County, Mississippi",
        "investment": "At least $3 billion",
        "capacity": "Not stated in this announcement",
        "date": "November 20, 2025",
        "url": "https://www.aboutamazon.com/news/company-news/amazon-3-billion-mississippi-data-center-investment",
        "title": "Amazon data center investment in Warren County, Mississippi",
        "publisher": "Amazon",
        "needles": ("November 20, 2025", "at least $3 billion", "Warren County", "data center"),
    },
    {
        "id": "amazon_indiana_2025_11_24",
        "company": "Amazon",
        "location": "Northern Indiana",
        "investment": "An estimated $15 billion",
        "capacity": "2.4 gigawatts",
        "date": "November 24, 2025",
        "url": "https://www.aboutamazon.com/news/company-news/amazon-15-billion-indiana-data-centers",
        "title": "Amazon data center investment in Northern Indiana",
        "publisher": "Amazon",
        "needles": ("November 24, 2025", "estimated $15 billion", "Northern Indiana", "2.4 gigawatts", "data center"),
    },
    {
        "id": "meta_lebanon_2026_02_11",
        "company": "Meta",
        "location": "Lebanon, Indiana",
        "investment": "Over $10 billion",
        "capacity": "1GW",
        "date": "February 11, 2026",
        "url": "https://about.fb.com/news/2026/02/metas-new-data-center-lebanon-indiana-marks-milestone-ai-investment/",
        "title": "Meta data center in Lebanon, Indiana",
        "publisher": "Meta",
        "needles": ("February 11, 2026", "over $10 billion", "1GW", "Lebanon, Indiana"),
    },
    {
        "id": "meta_el_paso_2026_03_26",
        "company": "Meta",
        "location": "El Paso, Texas",
        "investment": "More than $10 billion, increased from an initial $1.5 billion",
        "capacity": "1 gigawatt",
        "date": "March 26, 2026",
        "url": "https://about.fb.com/news/2025/10/metas-new-ai-optimized-data-center-el-paso/",
        "title": "Meta data center in El Paso, Texas",
        "publisher": "Meta",
        "needles": ("March 26, 2026", "more than $10 billion", "$1.5 billion", "1 gigawatt", "El Paso, Texas"),
    },
    {
        "id": "meta_richland_2026_07_13",
        "company": "Meta",
        "location": "Richland Parish, Louisiana",
        "investment": "More than $50 billion",
        "capacity": "5GW",
        "date": "July 13, 2026",
        "url": "https://about.fb.com/news/2026/07/teachers-local-businesses-win-as-meta-expands-louisiana-data-center/",
        "title": "Meta data center expansion in Richland Parish, Louisiana",
        "publisher": "Meta",
        "needles": ("July 13, 2026", "more than $50 billion", "5GW", "Richland Parish"),
    },
)


def _get(url: str, timeout: int = 180) -> bytes:
    last: Exception | None = None
    for attempt in range(4):
        try:
            return download(url, timeout=timeout)
        except (HTTPError, URLError, TimeoutError) as exc:
            last = exc
            code = getattr(exc, "code", None)
            if isinstance(exc, HTTPError) and code not in {429, 500, 502, 503, 504}:
                raise
            if attempt == 3:
                break
            time.sleep(2 ** attempt)
    raise RuntimeError(f"Download failed for {url}: {last}")


def _plain(value: object) -> str:
    text = "" if value is None else str(value)
    text = text.replace("_x000D_", " ").replace("\u00a0", " ")
    for char in BANNED:
        text = text.replace(char, "-")
    return " ".join(text.split())


def _html_text(payload: bytes) -> str:
    html = payload.decode("utf-8", "replace")
    html = re.sub(r"(?is)<script[\s\S]*?</script>", " ", html)
    html = re.sub(r"(?is)<style[\s\S]*?</style>", " ", html)
    html = re.sub(r"(?is)<[^>]+>", " ", html)
    return _plain(unescape(html).replace("\u2019", "'").replace("\u2018", "'"))


def _require(text: str, needles: tuple[str, ...] | list[str], label: str) -> None:
    missing = [needle for needle in needles if needle not in text]
    if missing:
        raise RuntimeError(f"{label} is missing {missing}")


def _cell_number(value: object) -> str:
    if isinstance(value, bool) or value is None:
        raise RuntimeError(f"Unexpected construction value {value!r}")
    if isinstance(value, int):
        return str(value)
    if isinstance(value, float):
        if value.is_integer() and abs(value) < 1e15:
            return str(int(value))
        return format(Decimal(str(value)), "f")
    if isinstance(value, str):
        text = value.strip().replace(",", "")
        if not text:
            raise RuntimeError("Blank construction value")
        return format(Decimal(text), "f")
    raise RuntimeError(f"Unexpected construction value type {type(value).__name__}")


def _year(yy: int) -> int:
    return 1900 + yy if yy >= 90 else 2000 + yy


def _parse_census_date(value: object) -> tuple[str, str, str] | None:
    text = _plain(value)
    match = re.fullmatch(r"([A-Za-z]{3})-(\d{2})([pr])?", text)
    if not match or match.group(1) not in MON:
        return None
    month = MON[match.group(1)]
    year = _year(int(match.group(2)))
    flag = match.group(3) or ""
    status = {"p": "preliminary", "r": "revised"}.get(flag, "")
    return f"{year:04d}-{month:02d}", f"{MONTHS[month - 1]} {year}", status


def read_private_workbook(path: Path) -> dict:
    workbook = load_workbook(path, data_only=True, read_only=True)
    try:
        sheet = workbook[workbook.sheetnames[0]]
        rows = list(sheet.iter_rows(values_only=True))
    finally:
        workbook.close()
    if not rows:
        raise RuntimeError(f"{path.name} is empty")
    title = _plain(rows[0][0] if rows[0] else "")
    units = _plain(rows[1][0] if len(rows) > 1 and rows[1] else "")
    if "Millions of dollars" not in units:
        raise RuntimeError(f"{path.name} units are {units!r}")
    header_index = next((i for i, row in enumerate(rows) if row and _plain(row[0]) == "Date"), None)
    if header_index is None:
        raise RuntimeError(f"{path.name} has no Date header")
    header = [_plain(cell) for cell in rows[header_index]]
    try:
        column = header.index("Data center")
    except ValueError as exc:
        raise RuntimeError(f"{path.name} has no Data center column") from exc
    if (
        column < 2
        or header[column - 2] != "Office"
        or header[column - 1] != "General"
        or header[column + 1] != "Financial"
    ):
        raise RuntimeError(f"{path.name} Data center column is not between General and Financial under Office")
    parent = "Office"
    points = []
    for row in rows[header_index + 1 :]:
        parsed = _parse_census_date(row[0] if row else None)
        if parsed is None:
            continue
        date, label, status = parsed
        if column >= len(row) or row[column] in (None, ""):
            continue
        points.append(
            {
                "date": date,
                "label": label,
                "value": _cell_number(row[column]),
                "status": status,
            }
        )
    if not points:
        raise RuntimeError(f"{path.name} Data center column has no values")
    points.sort(key=lambda item: item["date"])
    source_line = ""
    drb = ""
    for index, row in enumerate(rows):
        cell = _plain(row[0] if row else "")
        if cell.startswith("Source:"):
            nxt = _plain(rows[index + 1][0] if index + 1 < len(rows) and rows[index + 1] else "")
            if "census.gov" in nxt or nxt.startswith("http") or nxt.startswith("<"):
                cell = f"{cell} {nxt.strip('<>')}"
            source_line = cell
        if "CBDRB-" in cell:
            match = re.search(r"CBDRB-[A-Z0-9-]+", cell)
            if match:
                drb = match.group(0)
    if not source_line:
        raise RuntimeError(f"{path.name} has no source line")
    vintage = re.search(r"Construction Spending, ([A-Za-z]+ \d{1,2}, \d{4})", source_line)
    if not vintage:
        raise RuntimeError(f"{path.name} source line has no release date: {source_line}")
    return {
        "sheet": workbook_sheet_name(path),
        "title": title.replace(" - ", ", "),
        "units": "Millions of dollars",
        "series": "Data center",
        "parent": parent,
        "column": column + 1,
        "source_line": source_line,
        "release_date": vintage.group(1),
        "drb": drb,
        "points": points,
        "latest": points[-1],
        "first": points[0],
    }


def workbook_sheet_name(path: Path) -> str:
    workbook = load_workbook(path, read_only=True)
    try:
        return workbook.sheetnames[0]
    finally:
        workbook.close()


def _schedule_rows(html: str) -> list[tuple[str, str, str]]:
    table = re.search(r"(?is)<table[\s\S]*?</table>", html)
    if not table:
        raise RuntimeError("Census release schedule has no table")
    cells = [
        _plain(unescape(re.sub(r"(?is)<[^>]+>", " ", cell)))
        for cell in re.findall(r"(?is)<t[dh][^>]*>(.*?)</t[dh]>", table.group(0))
    ]
    cells = [cell for cell in cells if cell]
    rows = []
    index = 0
    while index + 2 < len(cells):
        period, release, clock = cells[index], cells[index + 1], cells[index + 2]
        period_name = period.split()[0]
        if period_name in MONTHS and ":" in clock:
            rows.append((period, release, clock))
            index += 3
            continue
        index += 1
    if len(rows) < 3:
        raise RuntimeError(f"Census release schedule parsed {len(rows)} rows")
    return rows


def _next_update(schedule_html: str, release_date: str, latest_date: str) -> str:
    month_name, day_year = release_date.split(" ", 1)
    day, year = day_year.split(", ")
    rows = _schedule_rows(schedule_html)
    latest_month = int(latest_date[5:7])
    latest_year = int(latest_date[:4])
    next_month = 1 if latest_month == 12 else latest_month + 1
    next_year = latest_year + 1 if latest_month == 12 else latest_year
    expected = MONTHS[next_month - 1]
    for index, (period, release, clock) in enumerate(rows[:-1]):
        if not release.startswith(f"{month_name} {int(day)}"):
            continue
        nxt_period, nxt_release, nxt_clock = rows[index + 1]
        if not nxt_period.startswith(expected):
            continue
        return f"{nxt_release}, {nxt_clock}, for the {expected} {next_year} reporting period"
    raise RuntimeError(f"No schedule row after {release_date} for {expected} {next_year}")


def _pdf_text(path: Path) -> str:
    reader = PdfReader(str(path))
    text = "\n".join(page.extract_text() or "" for page in reader.pages)
    return _plain(text)


def _lbnl_figures(path: Path) -> list[dict]:
    text = _pdf_text(path)
    _require(text, ("LBNL-2001637", "2024 United States Data Center Energy Usage Report"), "LBNL PDF")
    figures = []
    for item in LBNL_FIGURES:
        _require(text, item["must_contain"], f"LBNL figure {item['id']}")
        figures.append({key: value for key, value in item.items() if key != "must_contain"})
    return figures


def _section_label(value: object) -> tuple[int, str]:
    raw = "" if value is None else str(value).replace("\n", " ")
    indent = len(raw) - len(raw.lstrip(" "))
    label = _plain(raw)
    label = re.sub(r"\s+\d+/$", "", label).strip()
    return indent, label


def read_eia_table(path: Path) -> dict:
    workbook = load_workbook(path, data_only=True, read_only=True)
    try:
        sheet = workbook[workbook.sheetnames[0]]
        rows = list(sheet.iter_rows(values_only=True))
    finally:
        workbook.close()
    report = ""
    scenario = ""
    scenario_code = ""
    release = ""
    run_id = ""
    years: list[tuple[int, int]] = []
    for row in rows[:12]:
        cells = [_plain(cell) for cell in row]
        if "Annual Energy Outlook" in " ".join(cells) and not report:
            for cell in cells:
                if cell.startswith("Annual Energy Outlook"):
                    report = cell
        if "Release Date" in cells:
            for cell in cells:
                if re.fullmatch(r"[A-Za-z]+ \d{4}", cell):
                    release = cell
        if "Scenario" in cells:
            for cell in cells:
                if cell and cell not in {"Scenario", "Report"} and not cell.startswith("Annual"):
                    if re.fullmatch(r"[a-z]{2}\d{4}", cell):
                        scenario_code = cell
                    elif cell != scenario_code:
                        scenario = cell
        for cell in cells:
            if re.fullmatch(r"[a-z]{2}\d{4}\.[a-z0-9]+", cell):
                run_id = cell
    header = next((row for row in rows if any(cell == 2025 for cell in row)), None)
    if header is None:
        raise RuntimeError("EIA Table 5 has no 2025 column")
    for index, cell in enumerate(header):
        if isinstance(cell, int) and 1900 <= cell <= 2100:
            years.append((index, cell))
    if not years:
        raise RuntimeError("EIA Table 5 year header is empty")
    section = ""
    group = ""
    found = []
    for row in rows:
        series_id = _plain(row[0] if row else "")
        indent, label = _section_label(row[1] if row and len(row) > 1 else None)
        if label and not series_id:
            if indent == 0:
                section = label
                group = ""
            elif indent <= 2:
                group = label
            continue
        if "Data Center Servers" not in label and not series_id.endswith("DataCtrServ"):
            continue
        points = []
        for col, year in years:
            if col >= len(row) or row[col] in (None, ""):
                raise RuntimeError(f"{series_id} is missing {year}")
            points.append({"date": str(year), "value": _cell_number(row[col])})
        found.append(
            {
                "series_id": series_id,
                "name": "Data Center Servers",
                "section": section,
                "group": group,
                "units": "Quadrillion Btu",
                "points": points,
            }
        )
    if len(found) < 2:
        raise RuntimeError(f"EIA Table 5 has {len(found)} Data Center Servers rows")
    footnote = " ".join(_plain(row[1]) for row in rows if row and len(row) > 1 and row[1])
    _require(
        footnote,
        ("Standalone data centers are not modeled as a distinct building type",),
        "EIA Table 5 footnote",
    )
    if not report or not scenario or not release:
        raise RuntimeError(f"EIA Table 5 metadata incomplete: {report!r} {scenario!r} {release!r}")
    seen: dict[str, str] = {}
    for item in found:
        signature = "|".join(point["value"] for point in item["points"])
        match = seen.get(signature)
        item["chart"] = match is None
        if match:
            item["values_match_series_id"] = match
        else:
            seen[signature] = item["series_id"]
    return {
        "report": report,
        "table": "Table 5. Commercial Sector Key Indicators and Consumption",
        "scenario": scenario,
        "scenario_code": scenario_code,
        "nems_run": run_id,
        "release": release,
        "units": "Quadrillion Btu",
        "scope": "Commercial Data Center Servers. Standalone data centers are not modeled as a distinct building type in this table. Values are the workbook cells for the listed case. They are the outlook's projections.",
        "series": found,
    }


def _announcements(fetched_at: str) -> tuple[list[dict], list[dict]]:
    projects = []
    sources = []
    for item in ANNOUNCEMENTS:
        payload = _get(item["url"], timeout=60)
        text = _html_text(payload)
        _require(text, item["needles"], item["url"])
        projects.append(
            {
                "id": item["id"],
                "company": item["company"],
                "location": item["location"],
                "investment": item["investment"],
                "capacity": item["capacity"],
                "date": item["date"],
                "url": item["url"],
            }
        )
        sources.append(
            {
                "id": item["id"],
                "publisher": item["publisher"],
                "title": item["title"],
                "url": item["url"],
                "page_url": item["url"],
                "use": "Announced project row. Fields are limited to phrases on this page.",
                "retrieved_at": fetched_at,
                "kind": "announcement",
            }
        )
    return projects, sources


def _reject(document: dict) -> None:
    text = __import__("json").dumps(document, ensure_ascii=False)
    for char in BANNED:
        if char in text:
            raise RuntimeError(f"Snapshot contains U+{ord(char):04X}")


def build_snapshot(
    sa_path: Path,
    nsa_path: Path,
    lbnl_path: Path,
    lbnl_url: str,
    eia_path: Path,
    schedule_html: str,
    fetched_at: str,
) -> dict:
    sa = read_private_workbook(sa_path)
    nsa = read_private_workbook(nsa_path)
    if sa["release_date"] != nsa["release_date"]:
        raise RuntimeError(f"Census release dates differ: {sa['release_date']} and {nsa['release_date']}")
    eia = read_eia_table(eia_path)
    figures = _lbnl_figures(lbnl_path)
    projects, announcement_sources = _announcements(fetched_at)
    next_update = _next_update(schedule_html, sa["release_date"], sa["latest"]["date"])
    sa_source = {
        "id": "census_c30_private_data_center_sa",
        "publisher": CENSUS,
        "title": "Value of Private Construction Put in Place, seasonally adjusted annual rate",
        "url": SA_URL,
        "page_url": HISTORICAL,
        "release_pdf": SA_PDF,
        "series": "Data center",
        "parent": sa["parent"],
        "table": sa["title"],
        "sheet": sa["sheet"],
        "column": "Data center",
        "units": sa["units"],
        "adjustment": "Seasonally adjusted annual rate",
        "vintage": sa["release_date"],
        "source_line": sa["source_line"],
        "drb": sa["drb"],
        "path": rel(sa_path),
        "sha256": sha256_file(sa_path),
        "retrieved_at": fetched_at,
        "use": "Private data center construction spending, seasonally adjusted annual rate, millions of dollars.",
        "kind": "census",
    }
    nsa_source = {
        "id": "census_c30_private_data_center_nsa",
        "publisher": CENSUS,
        "title": "Value of Private Construction Put in Place, not seasonally adjusted",
        "url": NSA_URL,
        "page_url": HISTORICAL,
        "release_pdf": NSA_PDF,
        "series": "Data center",
        "parent": nsa["parent"],
        "table": nsa["title"],
        "sheet": nsa["sheet"],
        "column": "Data center",
        "units": nsa["units"],
        "adjustment": "Not seasonally adjusted",
        "vintage": nsa["release_date"],
        "source_line": nsa["source_line"],
        "drb": nsa["drb"],
        "path": rel(nsa_path),
        "sha256": sha256_file(nsa_path),
        "retrieved_at": fetched_at,
        "use": "Private data center construction spending, not seasonally adjusted, millions of dollars.",
        "kind": "census",
    }
    lbnl_source = {
        "id": "lbnl_2024_data_center_energy",
        "publisher": "Lawrence Berkeley National Laboratory",
        "title": "2024 United States Data Center Energy Usage Report",
        "url": lbnl_url,
        "page_url": LBNL_PAGE,
        "doi": LBNL_DOI,
        "report_number": "LBNL-2001637",
        "vintage": "December 2024",
        "path": rel(lbnl_path),
        "sha256": sha256_file(lbnl_path),
        "retrieved_at": fetched_at,
        "use": "Published data center electricity figures from the executive summary. Projection ranges stay labeled as the report's projection range.",
        "kind": "lbnl",
    }
    eia_source = {
        "id": "eia_aeo2026_table5",
        "publisher": "U.S. Energy Information Administration",
        "title": f"{eia['report']}, {eia['table']}",
        "url": EIA_XLSX,
        "page_url": EIA_PAGE,
        "table": eia["table"],
        "series_ids": [item["series_id"] for item in eia["series"]],
        "scenario": eia["scenario"],
        "scenario_code": eia["scenario_code"],
        "nems_run": eia["nems_run"],
        "vintage": eia["release"],
        "units": eia["units"],
        "path": rel(eia_path),
        "sha256": sha256_file(eia_path),
        "retrieved_at": fetched_at,
        "use": eia["scope"],
        "kind": "eia",
    }
    document = {
        "snapshot": {
            "fetched_at": fetched_at,
            "last_updated": fetched_at[:10],
            "next_update": next_update,
        },
        "gap": "No official federal count of U.S. data center projects or planned builds exists.",
        "sources": [sa_source, nsa_source, lbnl_source, eia_source, *announcement_sources],
        "construction": {
            "survey": "Value of Construction Put in Place (C30)",
            "index_url": INDEX,
            "schedule_url": SCHEDULE,
            "saar": {
                "source_id": sa_source["id"],
                "series": "Data center",
                "parent": sa["parent"],
                "units": "Millions of dollars",
                "adjustment": "Seasonally adjusted annual rate",
                "points": sa["points"],
                "latest": sa["latest"],
                "first": sa["first"],
            },
            "nsa": {
                "source_id": nsa_source["id"],
                "series": "Data center",
                "parent": nsa["parent"],
                "units": "Millions of dollars",
                "adjustment": "Not seasonally adjusted",
                "points": nsa["points"],
                "latest": nsa["latest"],
                "first": nsa["first"],
            },
        },
        "lbnl": {
            "source_id": lbnl_source["id"],
            "report_number": "LBNL-2001637",
            "vintage": "December 2024",
            "figures": figures,
        },
        "eia": {
            "source_id": eia_source["id"],
            "included": True,
            "report": eia["report"],
            "table": eia["table"],
            "scenario": eia["scenario"],
            "scenario_code": eia["scenario_code"],
            "nems_run": eia["nems_run"],
            "release": eia["release"],
            "units": eia["units"],
            "scope": eia["scope"],
            "series": eia["series"],
        },
        "announced_projects": {
            "heading": "Announced projects (not a complete count)",
            "note": "Each row is one company announcement. The rows are not added together.",
            "rows": projects,
        },
    }
    _reject(document)
    return document


def main() -> dict:
    fetched_at = utc_now()
    sa_path = RAW / "census" / "c30" / "privsatime.xlsx"
    nsa_path = RAW / "census" / "c30" / "privtime.xlsx"
    lbnl_path = RAW / "lbnl" / "lbnl-2001637.pdf"
    eia_path = RAW / "eia" / "aeo2026_table5.xlsx"
    write_bytes(sa_path, _get(SA_URL))
    write_bytes(nsa_path, _get(NSA_URL))
    try:
        lbnl_bytes = _get(LBNL_PDF)
        lbnl_url = LBNL_PDF
    except RuntimeError:
        lbnl_bytes = _get(LBNL_PDF_MIRROR)
        lbnl_url = LBNL_PDF_MIRROR
    write_bytes(lbnl_path, lbnl_bytes)
    write_bytes(eia_path, _get(EIA_XLSX))
    schedule_html = _get(SCHEDULE).decode("utf-8", "replace")
    document = build_snapshot(sa_path, nsa_path, lbnl_path, lbnl_url, eia_path, schedule_html, fetched_at)
    write_json(OUT, document)
    latest = document["construction"]["saar"]["latest"]
    print(
        f"data centers {document['snapshot']['last_updated']} "
        f"saar {latest['label']} {latest['value']} {latest['status']} "
        f"next {document['snapshot']['next_update']}"
    )
    return document


if __name__ == "__main__":
    main()
