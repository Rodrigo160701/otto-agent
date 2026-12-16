"""
Tools the agent can call.

Every tool returns a dict {"text": ..., "chart": ...}:
- "text" goes back to the LLM so it can answer the user.
- "chart" (optional) is sent only to the web interface to draw a chart.

Tools never raise: errors come back as text so the LLM can explain them
instead of crashing the demo. The docstrings are what Ollama sends to the
model as the tool description, so keep them short and precise.
"""

import json
import re
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.optimize import brentq

DATA_DIR = Path(__file__).resolve().parent / "data"
KNOWLEDGE_PATH = Path(__file__).resolve().parent / "knowledge" / "glossary.md"
EMBED_MODEL = "nomic-embed-text"
MAX_CHART_POINTS = 600
# Words the model may use instead of a date.
LATEST_WORDS = ("", "none", "null", "latest", "last", "today", "now", "present", "current")
EARLIEST_WORDS = ("", "none", "null", "earliest", "first", "start", "beginning")


def _load_curves() -> pd.DataFrame:
    """Load the rates as a Date x Term table (rates in %), full history if downloaded."""
    path = DATA_DIR / "us_treasury_curves.csv"
    if not path.exists():
        path = DATA_DIR / "treasury_rates.csv"
    df = pd.read_csv(path, parse_dates=["Date"])
    df["Term"] = df["Term"].astype(float).round(4)
    return df.pivot_table(index="Date", columns="Term", values="Rate").sort_index()


CURVES = _load_curves()


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #

def _ok(text: str, chart: dict | None = None) -> dict:
    return {"text": text, "chart": chart}


def _error(exc: Exception) -> dict:
    return {"text": f"Error: {exc}", "chart": None}


def _term_label(term: float) -> str:
    if term < 1:
        return f"{round(term * 12, 1):g}M"
    return f"{term:g}Y"


def _parse_term(term) -> float:
    """Accept 10, '10', '10Y', '10 años', '3M', '6 meses', '1.5 months'..."""
    if isinstance(term, (int, float)):
        return float(term)
    text = str(term).strip().lower().replace(",", ".")
    match = re.match(r"^([\d.]+)\s*([a-zñ]*)", text)
    if not match:
        raise ValueError(f"Could not understand the term '{term}'. Use e.g. '10Y' or '3M'.")
    value, unit = float(match.group(1)), match.group(2)
    if unit.startswith(("m", "mo")) and not unit.startswith("mil"):
        return value / 12
    if unit.startswith(("w", "sem")):
        return value / 52
    return value


def _resolve_date(date) -> tuple[pd.Timestamp, str]:
    """Return the requested date, or the closest earlier date with data."""
    text = str(date).strip().lower()
    last = CURVES.index.max()
    if text in LATEST_WORDS:
        return last, ""
    requested = pd.Timestamp(text)
    first = CURVES.index.min()
    if requested < first or requested > last:
        raise ValueError(
            f"No data for {requested.date()}. Available range: {first.date()} to {last.date()}."
        )
    available = CURVES.index[CURVES.index <= requested][-1]
    note = ""
    if available != requested:
        note = f" (no data on {requested.date()}, using previous business day {available.date()})"
    return available, note


def _curve(day: pd.Timestamp) -> pd.Series:
    """The curve on one day, without the terms that were not quoted then."""
    return CURVES.loc[day].dropna()


def _interpolate(day: pd.Timestamp, term: float) -> float:
    curve = _curve(day)
    terms = curve.index.to_numpy(dtype=float)
    if term < terms.min() - 1e-9 or term > terms.max() + 1e-9:
        raise ValueError(
            f"Term {_term_label(term)} is outside the terms quoted on {day.date()} "
            f"({_term_label(terms.min())} to {_term_label(terms.max())}); "
            "extrapolation is not supported."
        )
    return float(np.interp(term, terms, curve.to_numpy(dtype=float)))


def _curve_series(day: pd.Timestamp) -> dict:
    return {
        "name": str(day.date()),
        "points": [[float(t), float(r)] for t, r in _curve(day).items()],
    }


def _downsample(series: pd.Series) -> pd.Series:
    series = series.dropna()
    if len(series) > MAX_CHART_POINTS:
        step = int(np.ceil(len(series) / MAX_CHART_POINTS))
        series = series.iloc[::step]
    return series


def _timeseries(name: str, series: pd.Series) -> dict:
    return {
        "name": name,
        "points": [[str(d.date()), round(float(v), 4)] for d, v in _downsample(series).items()],
    }


def _period(start_date, end_date) -> tuple[pd.Timestamp, pd.Timestamp]:
    """Period boundaries; empty or words like 'latest' / 'earliest' mean the data limits."""
    start_text, end_text = str(start_date).strip().lower(), str(end_date).strip().lower()
    start = CURVES.index.min() if start_text in EARLIEST_WORDS or start_text in LATEST_WORDS else pd.Timestamp(start_text)
    end = CURVES.index.max() if end_text in LATEST_WORDS else pd.Timestamp(end_text)
    if start > end:
        start, end = end, start
    return start, end


# --------------------------------------------------------------------------- #
# Tools
# --------------------------------------------------------------------------- #

def list_available_data() -> dict:
    """
    Describe which dates and terms (maturities) are available in the US Treasury rates dataset.

    Returns:
        A summary of the available dates and terms.
    """
    terms = ", ".join(_term_label(t) for t in CURVES.columns)
    return _ok(
        f"US Treasury par yield curves: {len(CURVES)} business days from "
        f"{CURVES.index.min().date()} to {CURVES.index.max().date()} (latest date). "
        f"Terms: {terms}. Rates are in percent."
    )


def get_rate(date: str, term: str) -> dict:
    """
    Get the interest rate for ONE date and one term (maturity).
    Terms between the quoted maturities are linearly interpolated.

    Args:
        date: The date in YYYY-MM-DD format, or 'latest' for the most recent data.
        term: The maturity, for example '10Y', '2Y', '3M' (months) or a number of years like 7.5.

    Returns:
        The rate in percent.
    """
    try:
        years = _parse_term(term)
        day, note = _resolve_date(date)
        rate = _interpolate(day, years)
        method = "quoted" if years in _curve(day).index else "linearly interpolated"
        return _ok(
            f"{_term_label(years)} rate on {day.date()}: {rate:.2f}% ({method}){note}",
            {"kind": "curve", "title": f"Treasury curve {day.date()}",
             "series": [_curve_series(day)], "highlight": [years, rate]},
        )
    except Exception as exc:
        return _error(exc)


def get_curve(date: str) -> dict:
    """
    Get the full US Treasury yield curve (all maturities) for one date.

    Args:
        date: The date in YYYY-MM-DD format, or 'latest' for the most recent data.

    Returns:
        The rate for every maturity on that date and whether the curve is inverted.
    """
    try:
        day, note = _resolve_date(date)
        curve = _curve(day)
        points = ", ".join(f"{_term_label(t)}: {r:.2f}%" for t, r in curve.items())
        shape = ""
        if 2.0 in curve.index and 10.0 in curve.index:
            spread = (curve[10.0] - curve[2.0]) * 100
            shape = f" 10Y-2Y spread: {spread:+.0f}bp ({'INVERTED' if spread < 0 else 'normal'} curve)."
        return _ok(
            f"Curve on {day.date()}{note}: {points}.{shape}",
            {"kind": "curve", "title": f"Treasury curve {day.date()}", "series": [_curve_series(day)]},
        )
    except Exception as exc:
        return _error(exc)


def compare_curves(date1: str, date2: str) -> dict:
    """
    Compare the yield curves of two dates: change per maturity in basis points (bp)
    and the average shift. Use it for "how much did rates change between date A and date B".

    Args:
        date1: The earlier date in YYYY-MM-DD format.
        date2: The later date in YYYY-MM-DD format, or 'latest'.

    Returns:
        The change per maturity in basis points and the average shift.
    """
    try:
        d1, note1 = _resolve_date(date1)
        d2, note2 = _resolve_date(date2)
        c1, c2 = _curve(d1), _curve(d2)
        common = c1.index.intersection(c2.index)
        diff_bp = (c2[common] - c1[common]) * 100
        changes = ", ".join(f"{_term_label(t)}: {c:+.0f}bp" for t, c in diff_bp.items())
        return _ok(
            f"Change from {d1.date()}{note1} to {d2.date()}{note2}: {changes}. "
            f"Average shift: {diff_bp.mean():+.0f}bp. "
            f"Biggest move: {_term_label(diff_bp.abs().idxmax())} ({diff_bp[diff_bp.abs().idxmax()]:+.0f}bp).",
            {"kind": "curve", "title": f"{d1.date()} vs {d2.date()}",
             "series": [_curve_series(d1), _curve_series(d2)]},
        )
    except Exception as exc:
        return _error(exc)


def rate_history(term: str, start_date: str = "", end_date: str = "") -> dict:
    """
    Get how one maturity's rate moved over a period: highest, lowest, average, start and end
    values and total change. Use it for questions like "highest/lowest 10-year yield between
    2020 and 2024" or "show me the 10-year since 2007".

    Args:
        term: The maturity, for example '10Y', '2Y' or '3M'.
        start_date: Start of the period in YYYY-MM-DD format (empty for the first available date).
        end_date: End of the period in YYYY-MM-DD format (empty for the latest date).

    Returns:
        Summary statistics of the rate over the period.
    """
    try:
        years = _parse_term(term)
        if years not in CURVES.columns:
            raise ValueError(f"History is only available for quoted terms: "
                             f"{', '.join(_term_label(t) for t in CURVES.columns)}.")
        start, end = _period(start_date, end_date)
        series = CURVES.loc[start:end, years].dropna()
        if series.empty:
            raise ValueError(f"No {_term_label(years)} data between {start.date()} and {end.date()}.")
        label = _term_label(years)
        return _ok(
            f"{label} rate from {series.index[0].date()} to {series.index[-1].date()}: "
            f"started at {series.iloc[0]:.2f}%, ended at {series.iloc[-1]:.2f}% "
            f"(change {(series.iloc[-1] - series.iloc[0]) * 100:+.0f}bp). "
            f"Max {series.max():.2f}% on {series.idxmax().date()}, "
            f"min {series.min():.2f}% on {series.idxmin().date()}. "
            f"Average {series.mean():.2f}%.",
            {"kind": "timeseries", "title": f"{label} yield ({series.index[0].year}-{series.index[-1].year})",
             "unit": "%", "series": [_timeseries(label, series)]},
        )
    except Exception as exc:
        return _error(exc)


def find_inversions(start_date: str = "", end_date: str = "",
                    short_term: str = "2Y", long_term: str = "10Y") -> dict:
    """
    Find the periods when the yield curve was inverted (long rate below short rate),
    a classic recession signal. By default compares the 10Y and 2Y rates.

    Args:
        start_date: Start of the period in YYYY-MM-DD format (empty for the first available date).
        end_date: End of the period in YYYY-MM-DD format (empty for the latest date).
        short_term: The short maturity, default '2Y'.
        long_term: The long maturity, default '10Y'.

    Returns:
        The inversion periods with their length and deepest spread.
    """
    try:
        short, long = _parse_term(short_term), _parse_term(long_term)
        start, end = _period(start_date, end_date)
        data = CURVES.loc[start:end, [short, long]].dropna()
        if data.empty:
            raise ValueError("No data for those maturities in that period.")
        spread = (data[long] - data[short]) * 100
        negative = spread[spread < 0]
        # A new period starts when the previous inverted day is more than a month away,
        # so short "un-inversions" do not split one episode into many.
        period_id = (negative.index.to_series().diff() > pd.Timedelta(days=30)).cumsum()
        periods = []
        for _, days in negative.groupby(period_id.to_numpy()):
            if len(days) >= 10:   # ignore one-off blips
                periods.append(
                    f"{days.index[0].date()} to {days.index[-1].date()} "
                    f"({len(days)} inverted days, deepest {days.min():+.0f}bp on {days.idxmin().date()})"
                )
        name = f"{_term_label(long)}-{_term_label(short)}"
        text = (f"{name} spread from {data.index[0].date()} to {data.index[-1].date()}. "
                f"Current spread: {spread.iloc[-1]:+.0f}bp. ")
        text += ("Inversion periods: " + "; ".join(periods) + ".") if periods else "No inversion periods found."
        return _ok(text, {"kind": "timeseries", "title": f"{name} spread (bp)", "unit": "bp",
                          "zeroLine": True, "series": [_timeseries(name, spread)]})
    except Exception as exc:
        return _error(exc)


def price_bond(coupon_rate: float, maturity_years: float, date: str = "latest",
               face_value: float = 100) -> dict:
    """
    Price a fixed-coupon bond (semiannual coupons) by discounting its cash flows with the
    zero curve bootstrapped from the Treasury curve of the given date. Also returns yield
    to maturity and duration.

    Args:
        coupon_rate: The annual coupon in percent, for example 4.5.
        maturity_years: Years until maturity, for example 10.
        date: The pricing date in YYYY-MM-DD format, or 'latest'.
        face_value: The nominal amount repaid at maturity, default 100.

    Returns:
        The price, yield to maturity, Macaulay and modified duration.
    """
    try:
        coupon_rate, maturity_years = float(coupon_rate), float(maturity_years)
        face_value = float(face_value)
        day, note = _resolve_date(date)
        curve = _curve(day)
        n = max(1, int(round(maturity_years * 2)))
        if n / 2 > curve.index.max():
            raise ValueError(f"Maximum maturity on {day.date()} is {curve.index.max():g} years.")

        # Bootstrap discount factors on the semiannual grid from par yields.
        times = np.arange(1, n + 1) / 2
        par = np.interp(times, curve.index, curve.to_numpy()) / 100
        dfs = np.zeros(n)
        for i, y in enumerate(par):
            c = y / 2
            dfs[i] = (1 - c * dfs[:i].sum()) / (1 + c)
        cashflows = np.full(n, face_value * coupon_rate / 100 / 2)
        cashflows[-1] += face_value
        pv = cashflows * dfs
        price = pv.sum()

        def price_at(ytm):
            return (cashflows / (1 + ytm / 2) ** (2 * times)).sum() - price

        ytm = brentq(price_at, -0.5, 1.0)
        macaulay = (times * pv).sum() / price
        modified = macaulay / (1 + ytm / 2)
        rounded = "" if abs(n / 2 - maturity_years) < 1e-9 else f" (maturity rounded to {n / 2:g} years)"
        return _ok(
            f"Bond with {coupon_rate:g}% coupon, {n / 2:g} years{rounded}, face {face_value:g}, "
            f"priced on {day.date()}{note}: price {price:.2f} "
            f"({'premium' if price > face_value else 'discount' if price < face_value else 'par'}), "
            f"yield to maturity {ytm * 100:.2f}%, Macaulay duration {macaulay:.2f} years, "
            f"modified duration {modified:.2f} (a +1% rate move changes the price by about "
            f"{-modified:.1f}%).",
            {"kind": "bar", "title": f"Present value of each cash flow (price {price:.2f})",
             "bars": [{"label": f"{t:g}y", "value": round(float(v), 3)} for t, v in zip(times, pv)]},
        )
    except Exception as exc:
        return _error(exc)


# --------------------------------------------------------------------------- #
# Knowledge (RAG over a small glossary)
# --------------------------------------------------------------------------- #

def _load_knowledge() -> list[str]:
    text = KNOWLEDGE_PATH.read_text(encoding="utf-8")
    return [s.strip() for s in text.split("\n## ") if s.strip() and not s.startswith("# ")]


KNOWLEDGE = _load_knowledge()
_EMBEDDINGS = None


def _search_knowledge(question: str, k: int = 2) -> list[str]:
    """Semantic search with Ollama embeddings; keyword search if the model is missing."""
    global _EMBEDDINGS
    try:
        import ollama
        if _EMBEDDINGS is None:
            _EMBEDDINGS = np.array(ollama.embed(model=EMBED_MODEL, input=KNOWLEDGE, options={"num_gpu": 0}).embeddings)
        query = np.array(ollama.embed(model=EMBED_MODEL, input=[question], options={"num_gpu": 0}).embeddings[0])
        scores = _EMBEDDINGS @ query / (np.linalg.norm(_EMBEDDINGS, axis=1) * np.linalg.norm(query))
    except Exception:
        words = set(re.findall(r"\w+", question.lower()))
        scores = np.array([len(words & set(re.findall(r"\w+", s.lower()))) for s in KNOWLEDGE])
    return [KNOWLEDGE[i] for i in np.argsort(scores)[::-1][:k]]


def explain_concept(question: str) -> dict:
    """
    Look up a finance concept in the knowledge base (for example: basis point, yield curve
    inversion, duration, par yield, Treasury bills vs bonds, recession signal).
    Use this whenever the user asks what something means.

    Args:
        question: The concept or question to look up.

    Returns:
        The most relevant knowledge base entries.
    """
    try:
        return _ok("Knowledge base:\n\n" + "\n\n".join(_search_knowledge(question)))
    except Exception as exc:
        return _error(exc)


# --------------------------------------------------------------------------- #
# Not a tool: data for the ticker in the web interface.
# --------------------------------------------------------------------------- #

def market_snapshot() -> list[dict]:
    last, prev = CURVES.index[-1], CURVES.index[-2]
    return [
        {"term": _term_label(t), "rate": float(CURVES.at[last, t]),
         "change": round(float((CURVES.at[last, t] - CURVES.at[prev, t]) * 100), 1),
         "date": str(last.date())}
        for t in CURVES.columns if pd.notna(CURVES.at[last, t]) and pd.notna(CURVES.at[prev, t])
    ]


# --------------------------------------------------------------------------- #
# Long-term memory: facts about the user that survive restarts (memory.json)
# --------------------------------------------------------------------------- #

MEMORY_PATH = Path(__file__).resolve().parent / "memory.json"   # OTTO's memory
MAX_MEMORIES = 30
_memory_owner = "otto"   # each persona has its own long-term memory: they never share facts


def use_memory_of(persona: str):
    """Select whose long-term memory remember/forget/load_memories work on."""
    global _memory_owner
    _memory_owner = persona or "otto"


def _memory_path(persona: str | None = None) -> Path:
    owner = persona or _memory_owner
    return MEMORY_PATH if owner == "otto" else MEMORY_PATH.with_name(f"memory_{owner}.json")


def load_memories(persona: str | None = None) -> list[str]:
    try:
        return json.loads(_memory_path(persona).read_text(encoding="utf-8"))
    except Exception:
        return []


def _save_memories(memories: list[str]):
    _memory_path().write_text(json.dumps(memories[-MAX_MEMORIES:], indent=2, ensure_ascii=False), encoding="utf-8")


def remember(fact: str) -> dict:
    """
    Save a fact about the user in long-term memory, so it is remembered in future
    conversations, even after a restart. Use it when the user tells you their name, their
    preferences (for example favourite maturities) or asks you to remember something.

    Args:
        fact: A short fact in the third person, for example "The user's name is Rodrigo".

    Returns:
        Confirmation that the fact was saved.
    """
    try:
        fact = str(fact).strip()
        if not fact:
            raise ValueError("Nothing to remember.")
        memories = load_memories()
        if fact not in memories:
            memories.append(fact)
            _save_memories(memories)
        return _ok(f"Saved to long-term memory: {fact}")
    except Exception as exc:
        return _error(exc)


def forget(fact: str = "") -> dict:
    """
    Remove facts from long-term memory. Use it when the user asks you to forget something.

    Args:
        fact: Words of the fact to forget; empty to forget everything.

    Returns:
        How many facts were removed.
    """
    try:
        memories = load_memories()
        words = str(fact).strip().lower()
        kept = [m for m in memories if words and words not in m.lower()]
        _save_memories(kept)
        return _ok(f"Forgot {len(memories) - len(kept)} fact(s).")
    except Exception as exc:
        return _error(exc)


TOOLS = {
    fn.__name__: fn
    for fn in (list_available_data, get_rate, get_curve, compare_curves,
               rate_history, find_inversions, price_bond, explain_concept,
               remember, forget)
}
