"""
Benchmark: which local model makes the best agent?

Asks every model the same questions with a known answer and measures:
- tool accuracy:   did it call (one of) the right tool(s)?
- answer accuracy: does the correct number appear in its final answer?
- speed:           average seconds per question (model already loaded).

Expected answers are computed with the tools themselves, so they stay right
if the data is updated. Results go to benchmark_results.json, which the web
interface shows (trophy button).

    python benchmark.py                          # all installed chat models
    python benchmark.py qwen2.5:7b qwen3:4b      # only these
"""

import datetime
import json
import re
import sys
import time
from pathlib import Path

import ollama

from core import OPTIONS, Agent
from tools import CURVES, compare_curves, find_inversions, get_rate, price_bond

OUT = Path(__file__).resolve().parent / "benchmark_results.json"


def number(text: str, pattern: str) -> str:
    """Extract a number from a tool result, e.g. number(text, r'price ([\\d.]+)')."""
    return re.search(pattern, text).group(1)


def build_questions() -> list[dict]:
    latest_10y = number(get_rate("latest", "10Y")["text"], r": ([\d.]+)%")
    bond_today = number(price_bond(4.5, 10)["text"], r"price ([\d.]+)")
    return [
        {"q": "What is the 10-year yield today?",
         "tools": {"get_rate", "get_curve"}, "answer": [latest_10y]},
        {"q": "What was the 2-year yield on October 19, 2023?",
         "tools": {"get_rate", "get_curve"}, "answer": [number(get_rate("2023-10-19", "2Y")["text"], r": ([\d.]+)%")]},
        {"q": "What was the 3-month bill yield on March 15, 2020?",
         "tools": {"get_rate", "get_curve"}, "answer": [number(get_rate("2020-03-15", "3M")["text"], r": ([\d.]+)%")]},
        {"q": "What was the 8-year yield on June 14, 2024?",
         "tools": {"get_rate"}, "answer": [number(get_rate("2024-06-14", "8Y")["text"], r": ([\d.]+)%")]},
        {"q": "Show me the full curve on July 3, 2023. What did the 10-year yield?",
         "tools": {"get_curve", "get_rate"}, "answer": [number(get_rate("2023-07-03", "10Y")["text"], r": ([\d.]+)%")]},
        {"q": "By how many basis points did the 10-year yield rise between January 3, 2022 and October 19, 2023?",
         "tools": {"compare_curves", "rate_history", "get_rate"},
         "answer": [number(compare_curves("2022-01-03", "2023-10-19")["text"], r"10Y: \+(\d+)bp")]},
        {"q": "What was the highest 10-year yield between 2020 and 2024?",
         "tools": {"rate_history"}, "answer": ["4.98"]},
        {"q": "What was the deepest 10Y-2Y inversion since 2022?",
         "tools": {"find_inversions"},
         "answer": [number(find_inversions("2022-01-01")["text"], r"deepest -(\d+)bp")]},
        {"q": "What is a 10-year bond with a 4.5% coupon worth today?",
         "tools": {"price_bond"}, "answer": [bond_today]},
        {"q": "What was the modified duration of a 30-year bond with a 2% coupon on August 4, 2020?",
         "tools": {"price_bond"},
         "answer": [number(price_bond(2, 30, "2020-08-04")["text"], r"modified duration ([\d.]+)")]},
        {"q": "What is a basis point?",
         "tools": {"explain_concept"}, "answer": ["0.01"]},
        {"q": "What was the 10-year yield in 1985?",
         "tools": {"get_rate", "get_curve", "list_available_data", "rate_history"},
         "answer": [str(CURVES.index.min().year)]},
    ]


def normalise(text: str) -> str:
    """'4,96 %' -> '4.96 %' in case the model uses decimal commas."""
    return re.sub(r"(\d),(\d)", r"\1.\2", text)


def contains_number(answer: str, expected: str) -> bool:
    answer = normalise(answer)
    if expected in answer:
        return True
    # Accept the same value written with fewer decimals: 4.20 -> 4.2
    short = expected.rstrip("0").rstrip(".") if "." in expected else expected
    return re.search(rf"(?<![\d.]){re.escape(short)}(?![\d])", answer) is not None


def run_model(model: str, questions: list[dict]) -> dict:
    ollama.chat(model=model, messages=[{"role": "user", "content": "hi"}], options=OPTIONS)   # load model into memory
    details, tool_hits, answer_hits, seconds = [], 0, 0, 0.0
    for item in questions:
        agent = Agent(model, "otto")
        called, text, error = [], "", None
        start = time.time()
        for event in agent.stream(item["q"]):
            if event["type"] == "tool_call":
                called.append(event["name"])
            elif event["type"] == "token":
                text += event["content"]
            elif event["type"] == "error":
                error = event["message"]
        elapsed = time.time() - start
        tool_ok = bool(set(called) & item["tools"])
        answer_ok = any(contains_number(text, a) for a in item["answer"])
        tool_hits += tool_ok
        answer_hits += answer_ok
        seconds += elapsed
        mark = lambda ok: "✔" if ok else "✘"
        print(f"  {mark(tool_ok)}{mark(answer_ok)} {elapsed:5.1f}s  {item['q'][:60]}  tools={called}")
        details.append({"question": item["q"], "expected": item["answer"], "tools_called": called,
                        "tool_ok": tool_ok, "answer_ok": answer_ok, "seconds": round(elapsed, 1),
                        "answer": text.strip(), "error": error})
    n = len(questions)
    return {"model": model, "questions": n, "tool_accuracy": round(tool_hits / n, 3),
            "answer_accuracy": round(answer_hits / n, 3), "avg_seconds": round(seconds / n, 2),
            "details": details}


def main():
    models = sys.argv[1:] or sorted(m.model for m in ollama.list().models if "embed" not in m.model)
    questions = build_questions()
    # Keep earlier results of other models, so models can be benchmarked one at a time.
    results = json.loads(OUT.read_text(encoding="utf-8"))["results"] if OUT.exists() else []
    for model in models:
        print(f"\n=== {model} ===")
        r = run_model(model, questions)
        results = [old for old in results if old["model"] != model] + [r]
        print(f"  tool {r['tool_accuracy']:.0%} · answer {r['answer_accuracy']:.0%} · {r['avg_seconds']:.1f}s/question")
        OUT.write_text(json.dumps({"date": str(datetime.date.today()), "persona": "otto",
                                   "results": results}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nSaved to {OUT}")


if __name__ == "__main__":
    main()
