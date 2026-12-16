"""Tests for the agent tools (no LLM needed). Run: python -m pytest test_tools.py"""

import pytest

from core import Agent
from tools import (
    _parse_term, compare_curves, explain_concept, find_inversions, get_curve, get_rate,
    list_available_data, market_snapshot, price_bond, rate_history,
)


def text(result: dict) -> str:
    assert set(result) == {"text", "chart"}
    return result["text"]


def test_list_available_data():
    assert "1990-01-02" in text(list_available_data())


def test_quoted_rate():
    assert "3.86%" in text(get_rate("2023-07-03", "10Y"))


def test_interpolated_rate():
    result = text(get_rate("2024-06-14", 8))
    assert "4.20%" in result and "interpolated" in result


@pytest.mark.parametrize("term, years", [
    (10, 10), ("10", 10), ("10Y", 10), ("10 años", 10), ("3M", 0.25), ("6 meses", 0.5), ("2,5", 2.5),
])
def test_parse_term(term, years):
    assert _parse_term(term) == pytest.approx(years)


def test_weekend_uses_previous_business_day():
    assert "2020-03-13" in text(get_rate("2020-03-15", "3M"))


def test_latest():
    assert str(market_snapshot()[0]["date"]) in text(get_rate("latest", "10Y"))


def test_errors_are_returned_not_raised():
    assert text(get_rate("1985-01-01", "10Y")).startswith("Error")
    assert text(get_rate("2024-06-03", "50Y")).startswith("Error")
    assert text(get_curve("not a date")).startswith("Error")
    assert text(price_bond(4, 80)).startswith("Error")


def test_curve_detects_inversion():
    result = get_curve("2023-07-03")
    assert "INVERTED" in text(result)
    assert result["chart"]["kind"] == "curve"


def test_compare_curves():
    assert "10Y: +335bp" in text(compare_curves("2022-01-03", "2023-10-19"))


def test_rate_history():
    result = rate_history("10Y", "2020-01-01", "2024-12-31")
    assert "Max 4.98% on 2023-10-19" in text(result)
    assert len(result["chart"]["series"][0]["points"]) <= 600


def test_find_inversions():
    assert "2022-07-06 to 2024-09-05" in text(find_inversions())


def test_price_bond_at_par():
    # A bond whose coupon equals the par yield must be worth ~100.
    rate = float(text(get_rate("2023-07-03", "10Y")).split(": ")[1].split("%")[0])
    assert "price 100.00" in text(price_bond(rate, 10, "2023-07-03"))


def test_explain_concept():
    assert "0.01%" in text(explain_concept("what is a basis point?"))


def test_unknown_tool_does_not_crash():
    assert Agent._call_tool("nope", {})["text"].startswith("Error")
    assert Agent._call_tool("get_rate", {"fecha": "x"})["text"].startswith("Error")


def test_date_keywords_from_the_model():
    # Models sometimes pass words instead of dates (this happened in a live test).
    assert not text(find_inversions(end_date="latest")).startswith("Error")
    assert not text(rate_history("10Y", "earliest", "today")).startswith("Error")
    assert not text(get_rate("now", "10Y")).startswith("Error")


def test_long_term_memory(tmp_path, monkeypatch):
    import tools
    from core import system_prompt
    monkeypatch.setattr(tools, "MEMORY_PATH", tmp_path / "memory.json")
    assert "Saved" in text(tools.remember("The user's name is Rodrigo"))
    tools.remember("The user's name is Rodrigo")   # duplicates are ignored
    assert tools.load_memories() == ["The user's name is Rodrigo"]
    assert "Rodrigo" in system_prompt("otto")      # injected into every conversation
    assert "Forgot 1" in text(tools.forget("Rodrigo"))
    assert tools.load_memories() == []


def test_personas_do_not_share_memory(tmp_path, monkeypatch):
    import tools
    monkeypatch.setattr(tools, "MEMORY_PATH", tmp_path / "memory.json")
    try:
        tools.use_memory_of("otto")
        tools.remember("The user's name is Rodrigo")
        tools.use_memory_of("analyst")
        assert tools.load_memories() == []
        tools.remember("The user likes the 30-year")
        assert tools.load_memories("otto") == ["The user's name is Rodrigo"]
        assert tools.load_memories("analyst") == ["The user likes the 30-year"]
    finally:
        tools.use_memory_of("otto")
