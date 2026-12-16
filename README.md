# OTTO — the Overtime Treasury Terminal Operator

An agentic AI application built with **Ollama**. You chat with *OTTO*, an exhausted office robot
(coffee mug, loosened tie, huge eye bags) who has been stuck at the US Treasury desk since 1990
and answers your questions about US interest rates. Behind the sarcasm every number comes from real data: the agent calls Python tools over 36 years
of official US Treasury yield curves (1990 – today) and the interface draws live charts.

Everything runs locally: no cloud APIs, no internet needed during the demo.

![OTTO](docs/screenshot.png)

## Features

| | |
|---|---|
| **Agent loop** | Ollama tool calling with streaming, max 5 tool rounds, automatic retries ([core.py](core.py)) |
| **10 tools** | rate lookup with interpolation, full curve, curve comparison, rate history, inversion detector, bond pricer (bootstrapped zero curve, YTM, duration), glossary search, data catalogue, long-term memory ([tools.py](tools.py)) |
| **Knowledge (RAG)** | finance glossary searched with `nomic-embed-text` embeddings ([knowledge/glossary.md](knowledge/glossary.md)) |
| **Memory** | short-term: the last 20 messages of the conversation, so follow-ups like "and the 30-year?" work · long-term: `remember` / `forget` tools save facts about the user (name, preferences) to `memory.json`, injected into every new conversation, even after a restart |
| **Context** | system prompt with the data range, strict "never invent numbers" rules and a persona |
| **Personas** | OTTO (rude and direct: every number, no explanations) and a friendly Analyst (explains everything in detail). Same model, same tools, same data — only the system prompt changes, so the same question gives the same numbers in two very different answers. Each persona has its own chat and its own long-term memory (`memory.json` / `memory_analyst.json`): they never share what they know about the user |
| **Model benchmark** | 12 questions with known answers, scored for tool choice, correct number and speed ([benchmark.py](benchmark.py)) |
| **Web interface** | TypeScript + React: animated SVG robot in a night-time office (dozes off, sips coffee, wakes up when it uses a tool), retro green-screen computer showing the tool being run, live rates ticker, streaming text, tool timeline, charts, text-to-speech that speaks each sentence as it is written, "Dig deeper" follow-up questions, conversation history ([web/](web/)) |
| **Robustness** | tools never raise, errors go back to the model as text, failed Ollama calls are retried, the UI never crashes |

## Lesson learned: prompts can cause hallucinations too

While tuning OTTO's prompt, an example answer with real bond numbers was copied by the model into an
unrelated answer, and a too-strict answer template made it skip the tools and invent everything.
Removing the numbers and keeping the instructions simple fixed both. Prompt changes need testing, just like code.

## Run it

Requirements: [Ollama](https://ollama.com), Python 3.11+, Node 20+ (only to rebuild the interface).

```bash
pip install -r requirements.txt
ollama pull qwen2.5:7b
ollama pull nomic-embed-text
python download_data.py          # optional: refresh the Treasury curves in data/
cd web && npm install && npm run build && cd ..
python server.py                 # open http://localhost:8000
```

Or just double-click **run.bat** (Windows).

Other entry points:

```bash
python agent.py --persona analyst --model llama3.2:3b   # terminal version
python benchmark.py                                     # compare all installed models
python -m pytest test_tools.py                          # tests (no LLM needed)
```

Environment variables: `FINSTRUCT_MODEL` (default model), `FINSTRUCT_GPU=1` (use the GPU; it is
off by default because the Vulkan backend on the demo laptop's AMD GPU produced corrupted output).

## Architecture

```
 Browser (TypeScript/React)                Python (FastAPI)                   Ollama
 ┌──────────────────────────┐  POST /api/chat  ┌──────────────┐  chat+tools  ┌──────────┐
 │ robot · chat · charts    │ ───────────────▶ │ server.py    │ ───────────▶ │ LLM      │
 │ ticker · voice · bench   │ ◀─── NDJSON ──── │ core.Agent   │ ◀─────────── │ (local)  │
 └──────────────────────────┘  events stream   │   └ tools.py │   embeddings └──────────┘
                                               │      └ data/ │
                                               └──────────────┘
```

The agent streams events (`tool_call`, `tool_result` + chart data, `token`, `done`, `error`),
so the interface can animate the robot (thinking / using a tool / talking) and draw the chart of
each tool result as it arrives.

## Example questions

- What does the yield curve look like today?
- When was the curve last inverted? How deep did it get?
- Show me the 10-year yield since 2007.
- Compare the curve of January 2022 with today.
- What is a 10-year bond with a 3% coupon worth? And its duration?
- What is a basis point?

## Data

Daily US Treasury par yield curve rates, from the U.S. Department of the Treasury
(home.treasury.gov), 1990 to today, maturities 1 month to 30 years.

*No robots were harmed in the making of this overtime. Nothing OTTO says is investment advice.*
