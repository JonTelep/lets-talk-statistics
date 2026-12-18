"""Render one PNG per chart from frontend/data/site.json.

The image plots the same points the page plots. It does not add values.
"""

from __future__ import annotations

import json
import sys
import textwrap
from decimal import Decimal
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[1]
SITE_PATH = ROOT / "frontend" / "data" / "site.json"
CHART_DIR = ROOT / "frontend" / "public" / "charts"

LINE_COLORS = ["#4E79A7", "#F28E2B", "#76B7B2", "#59A14F", "#EDC948", "#B07AA1", "#9C755F", "#BAB0AC"]
SHARE_COLORS = {
    "eia_us_share_coal": "#4E79A7",
    "eia_us_share_natural_gas": "#F28E2B",
    "eia_us_share_nuclear": "#76B7B2",
    "eia_us_share_hydro": "#59A14F",
    "eia_us_share_wind": "#B07AA1",
    "eia_us_share_solar": "#EDC948",
    "eia_us_share_petroleum": "#9C755F",
    "eia_us_share_other": "#8A8178",
}
PAPER = "#fff8f0"
INK = "#1a1a1a"
BODY = "#333333"
CAPTION = "#66605a"
GRID = "#e0d6cc"
TERM = "#c7bdb2"
ACCENT = "#3a5a8c"


def anchor_date(date: str, shade: str) -> str:
    if shade == "month":
        return f"{date}-01"
    if shade == "calendar":
        return f"{date}-07-01"
    year = int(date)
    return f"{year - 1}-10-01"


def president_on(date: str, shade: str, terms: list[dict]) -> dict | None:
    anchor = anchor_date(date, shade)
    for term in terms:
        if term["start"] <= anchor and (term["end"] is None or anchor < term["end"]):
            return term
    return None


def short_president(name: str) -> str:
    if name == "George H. W. Bush":
        return "H.W. Bush"
    if name == "George W. Bush":
        return "W. Bush"
    parts = name.split()
    return parts[-1] if parts else name


def term_rules(ax, dates: list[str], shade: str, terms: list[dict]) -> None:
    if shade == "none" or not dates:
        return
    marks: list[tuple[int, str]] = []
    current = ""
    for index, date in enumerate(dates):
        term = president_on(date, shade, terms)
        key = f"{term['name']}|{term['start']}" if term else ""
        if not term or key == current:
            continue
        current = key
        marks.append((index, term["name"]))
    min_span = max(3, len(dates) // 14)
    for index, (position, name) in enumerate(marks):
        ax.axvline(position, color=TERM, lw=0.8, zorder=3)
        nxt = marks[index + 1][0] if index + 1 < len(marks) else len(dates)
        if nxt - position < min_span:
            continue
        ax.text(
            position + 0.15,
            0.98,
            short_president(name),
            transform=ax.get_xaxis_transform(),
            color=CAPTION,
            fontsize=7,
            ha="left",
            va="top",
            fontfamily="monospace",
            clip_on=True,
            zorder=4,
        )


def short_name(name: str) -> str:
    return (
        name.replace(" in U.S. city average, all urban consumers, not seasonally adjusted", "")
        .replace(", total private, not seasonally adjusted", "")
        .replace(", total private, seasonally adjusted", "")
        .replace("(Seas) ", "")
    )


def line_label(series: dict, peers: list[dict]) -> str:
    base = short_name(series["name"])
    duplicates = sum(1 for item in peers if short_name(item["name"]) == base)
    if duplicates > 1:
        return f"{base} ({series['units']})"
    return base


def tick_label(date: str, frequency: str) -> str:
    if frequency == "fiscal_year":
        return f"FY {date}"
    if len(date) == 7:
        return date
    return date


def marker_points(points: list[dict]) -> list[tuple[str, dict]]:
    if not points:
        return []
    latest = max(points, key=lambda point: point["date"])
    peak_value = max(Decimal(point["value"]) for point in points)
    peak = min((point for point in points if Decimal(point["value"]) == peak_value), key=lambda point: point["date"])
    history = next((point for point in points if point["date"] == "1970"), None)
    if history is None:
        span = [point for point in points if "1960" <= point["date"] <= "1979"]
        if span:
            history = min(span, key=lambda point: point["date"])
    chosen = []
    seen = set()
    for kind, point in (("peak", peak), ("history", history), ("latest", latest)):
        if point and point["date"] not in seen:
            chosen.append((kind, point))
            seen.add(point["date"])
    return chosen


def comma_number(value: str) -> str:
    number = Decimal(value)
    if number == number.to_integral_value():
        return f"{int(number):,}"
    text = format(number, "f")
    whole, fraction = text.split(".")
    sign = "-" if whole.startswith("-") else ""
    whole = whole.lstrip("-")
    return f"{sign}{int(whole):,}.{fraction}"


def compact_tick(value: float, _pos: int) -> str:
    absolute = abs(value)
    sign = "-" if value < 0 else ""
    for size, suffix in ((1e12, "T"), (1e9, "B"), (1e6, "M"), (1e3, "k")):
        if absolute >= size:
            scaled = absolute / size
            digits = 0 if scaled >= 100 else 1
            return f"{sign}{scaled:.{digits}f}{suffix}"
    return f"{sign}{absolute:.1f}"


def chart_footer(chart: dict, series: list[dict], site: dict) -> str:
    sources = []
    for item in series:
        source_ids = list(item.get("source_ids") or [])
        if item.get("source_id"):
            source_ids.append(item["source_id"])
        for source in site["sources"]:
            if source["id"] in source_ids and source not in sources:
                sources.append(source)
    retrieved = ", ".join(sorted({source["retrieved_at"][:10] for source in sources}))
    publishers = ", ".join(dict.fromkeys(source["publisher"] for source in sources))
    units = "; ".join(dict.fromkeys(item["units"] for item in series))
    sentence = (
        "Vertical rules mark the president in office. They are not an attribution of cause. "
        if chart.get("shade") != "none"
        else ""
    )
    return (
        f"{publishers}. Retrieved {retrieved}. Units: {units}. "
        f"{sentence}letstalkstatistics.com/c/{chart['id']}"
    )


def draw_markers(ax, chart: dict, series: list[dict], index: dict[str, int]) -> None:
    if chart.get("markers") != "peak_1970_latest" or len(series) != 1:
        return
    last_index = max(index.values()) if index else 0
    for kind, point in marker_points(series[0]["points"]):
        if point["date"] not in index:
            continue
        x = index[point["date"]]
        y = float(point["value"])
        if kind == "latest" and x >= last_index - 5:
            offset = (-72, 18)
        elif kind == "latest":
            offset = (8, 16)
        elif kind == "history":
            offset = (-36, 14)
        else:
            offset = (0, 16)
        ax.scatter([x], [y], s=18, color=ACCENT, zorder=3)
        ax.annotate(
            f"{comma_number(point['value'])} kWh\n{point['date']}",
            (x, y),
            textcoords="offset points",
            xytext=offset,
            ha="center",
            va="bottom",
            color=INK,
            fontsize=8,
            zorder=4,
        )


def render_stacked(chart: dict, site: dict, destination: Path) -> None:
    series = [site["series"][sid] for sid in chart["series"]]
    dates = sorted({point["date"] for item in series for point in item["points"]})
    fig = plt.figure(figsize=(12, 6.75), dpi=100, facecolor=PAPER)
    ax = fig.add_axes((0.08, 0.36, 0.88, 0.50))
    ax.set_facecolor("#ffffff")
    stacks = []
    colors = []
    labels = []
    for item in series:
        lookup = {point["date"]: float(point["value"]) for point in item["points"]}
        stacks.append([lookup.get(date, 0.0) for date in dates])
        colors.append(SHARE_COLORS.get(item["id"], "#a3a3a3"))
        labels.append(line_label(item, series))
    ax.stackplot(range(len(dates)), stacks, colors=colors, labels=labels, zorder=2)
    ax.set_ylim(0, 100)
    step = max(1, len(dates) // 6)
    ticks = list(range(0, len(dates), step))
    ax.set_xticks(ticks)
    ax.set_xticklabels([tick_label(dates[i], chart["frequency"]) for i in ticks], color=CAPTION, fontsize=8)
    ax.tick_params(axis="y", colors=CAPTION, labelsize=8)
    ax.grid(axis="y", color=GRID, lw=0.6, linestyle=(0, (1, 3)))
    for spine in ax.spines.values():
        spine.set_visible(False)
    ax.spines["bottom"].set_visible(True)
    ax.spines["bottom"].set_color(INK)
    ax.spines["bottom"].set_linewidth(1.5)
    term_rules(ax, dates, chart["shade"], site["presidents"]["terms"])
    ax.set_title(chart["title"], color=INK, loc="left", fontsize=14, pad=12)
    legend = fig.legend(
        labels,
        loc="lower left",
        bbox_to_anchor=(0.08, 0.14),
        ncol=4,
        frameon=False,
        fontsize=8,
    )
    for text in legend.get_texts():
        text.set_color(BODY)
    wrapped = "\n".join(textwrap.wrap(chart_footer(chart, series, site), width=115))
    fig.text(0.08, 0.03, wrapped, color=CAPTION, fontsize=8, va="bottom")
    destination.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(destination, facecolor=fig.get_facecolor())
    plt.close(fig)


def render_chart(chart: dict, site: dict, destination: Path) -> None:
    if chart.get("type") == "stacked":
        render_stacked(chart, site, destination)
        return
    series = [site["series"][sid] for sid in chart["series"]]
    dates = sorted({point["date"] for item in series for point in item["points"]})
    fig = plt.figure(figsize=(12, 6.75), dpi=100, facecolor=PAPER)
    if chart.get("markers"):
        ax = fig.add_axes((0.08, 0.28, 0.88, 0.48))
    else:
        ax = fig.add_axes((0.08, 0.28, 0.88, 0.58))
    ax.set_facecolor("#ffffff")
    index = {date: position for position, date in enumerate(dates)}
    for color, item in zip(LINE_COLORS, series):
        lookup = {point["date"]: float(point["value"]) for point in item["points"]}
        xs = [index[point["date"]] for point in item["points"] if point["date"] in index]
        ys = [lookup[point["date"]] for point in item["points"] if point["date"] in index]
        ax.plot(xs, ys, color=color, lw=1.5, label=line_label(item, series), zorder=2)
    draw_markers(ax, chart, series, index)
    step = max(1, len(dates) // 6)
    ticks = list(range(0, len(dates), step))
    ax.set_xticks(ticks)
    ax.set_xticklabels([tick_label(dates[i], chart["frequency"]) for i in ticks], color=CAPTION, fontsize=8)
    ax.yaxis.set_major_formatter(plt.FuncFormatter(compact_tick))
    ax.tick_params(axis="y", colors=CAPTION, labelsize=8)
    ax.grid(axis="y", color=GRID, lw=0.6, linestyle=(0, (1, 3)))
    for spine in ax.spines.values():
        spine.set_visible(False)
    ax.spines["bottom"].set_visible(True)
    ax.spines["bottom"].set_color(INK)
    ax.spines["bottom"].set_linewidth(1.5)
    term_rules(ax, dates, chart["shade"], site["presidents"]["terms"])
    legend = ax.legend(loc="upper left", frameon=False, fontsize=8)
    for text in legend.get_texts():
        text.set_color(BODY)
    ax.set_title(chart["title"], color=INK, loc="left", fontsize=14, pad=12)

    wrapped = "\n".join(textwrap.wrap(chart_footer(chart, series, site), width=115))
    fig.text(0.08, 0.03, wrapped, color=CAPTION, fontsize=8, va="bottom")
    destination.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(destination, facecolor=fig.get_facecolor())
    plt.close(fig)


def render_home(site: dict, destination: Path) -> None:
    cards = [
        "cpi_u_all_items_12_month_change",
        "treasury_debt_total_monthly",
        "bls_lns14000000_monthly",
        "census_median_income_adjusted",
    ]
    fig = plt.figure(figsize=(12, 6.3), dpi=100, facecolor=PAPER)
    fig.text(0.06, 0.86, "Let's Talk Statistics", color=INK, fontsize=22)
    fig.text(0.06, 0.78, "Latest point in each saved series", color=CAPTION, fontsize=11)
    y = 0.62
    for sid in cards:
        series = site["series"].get(sid)
        if not series or not series["points"]:
            continue
        point = series["points"][-1]
        fig.text(0.06, y, series["name"], color=CAPTION, fontsize=10)
        fig.text(0.06, y - 0.06, f"{point['value']}  {point['date']}  {series['units']}", color=INK, fontsize=14)
        y -= 0.14
    fig.text(0.06, 0.06, "letstalkstatistics.com", color=CAPTION, fontsize=10)
    destination.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(destination, facecolor=fig.get_facecolor())
    plt.close(fig)


def main() -> None:
    only = sys.argv[1:]
    site = json.loads(SITE_PATH.read_text(encoding="utf-8"))
    rendered = []
    for chart in site["charts"]:
        if only and not any(chart["id"] == item or chart["id"].startswith(item) for item in only):
            continue
        render_chart(chart, site, CHART_DIR / f"{chart['id']}.png")
        rendered.append(chart["id"])
        print(chart["id"])
    if not only:
        render_home(site, ROOT / "frontend" / "public" / "og-image.png")
    missing = [
        chart["id"]
        for chart in site["charts"]
        if (not only or chart["id"] in rendered) and not (CHART_DIR / f"{chart['id']}.png").is_file()
    ]
    if missing:
        raise SystemExit(f"missing images: {missing}")
    for chart_id in rendered:
        _assert_footer_visible(CHART_DIR / f"{chart_id}.png")


def _assert_footer_visible(path: Path) -> None:
    image = plt.imread(path)
    gray = image[..., :3].mean(axis=2)
    background = float(gray[0, 0])
    ink_rows = (abs(gray - background) > 0.04).any(axis=1)
    last_ink = len(ink_rows) - 1 - int(ink_rows[::-1].argmax())
    if last_ink > len(ink_rows) - 8:
        raise SystemExit(f"footer clipped in {path.name}: last ink row {last_ink} of {len(ink_rows)}")


if __name__ == "__main__":
    main()
