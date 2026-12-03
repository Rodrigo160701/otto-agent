"""
Web API for the agent. The TypeScript interface (web/) talks to it.

    python server.py            # http://localhost:8000

Endpoints:
    GET  /api/status     is the default model loaded yet?
    GET  /api/models     installed Ollama models
    GET  /api/personas   available personas
    GET  /api/snapshot   latest rates for the ticker
    GET  /api/benchmark  results of benchmark.py (if it was run)
    POST /api/chat       {session, message, model, persona} -> NDJSON stream of agent events
    POST /api/reset      {session} -> forget that conversation
"""

import json
import threading
from pathlib import Path

import ollama
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from core import DEFAULT_MODEL, PERSONAS, READY, Agent, warm_up
from tools import market_snapshot

HERE = Path(__file__).resolve().parent
WEB_DIST = HERE / "web" / "dist"
BENCHMARK_FILE = HERE / "benchmark_results.json"

app = FastAPI(title="FinStruct Agent")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
sessions: dict[str, Agent] = {}


class ChatRequest(BaseModel):
    session: str
    message: str
    model: str = DEFAULT_MODEL
    persona: str = "otto"


class ResetRequest(BaseModel):
    session: str


@app.get("/api/status")
def status():
    return {"ready": READY.is_set(), "model": DEFAULT_MODEL}


@app.get("/api/models")
def models():
    try:
        names = sorted(m.model for m in ollama.list().models if "embed" not in m.model)
    except Exception:
        names = []
    return {"models": names, "default": DEFAULT_MODEL}


@app.get("/api/personas")
def personas():
    return [{"id": key, "name": p["name"]} for key, p in PERSONAS.items()]


@app.get("/api/snapshot")
def snapshot():
    return market_snapshot()


@app.get("/api/benchmark")
def benchmark():
    if not BENCHMARK_FILE.exists():
        return {"results": []}
    return json.loads(BENCHMARK_FILE.read_text(encoding="utf-8"))


@app.post("/api/chat")
def chat(req: ChatRequest):
    agent = sessions.setdefault(req.session, Agent(req.model, req.persona))
    agent.model = req.model
    if agent.persona != req.persona:
        agent.set_persona(req.persona)

    def events():
        for event in agent.stream(req.message):
            yield json.dumps(event, ensure_ascii=False) + "\n"

    return StreamingResponse(events(), media_type="application/x-ndjson")


@app.post("/api/reset")
def reset(req: ResetRequest):
    sessions.pop(req.session, None)
    return {"ok": True}


# Serve the built interface (npm run build) so the demo is a single process.
if WEB_DIST.exists():
    app.mount("/assets", StaticFiles(directory=WEB_DIST / "assets"), name="assets")

    @app.get("/{path:path}")
    def index(path: str):
        file = WEB_DIST / path
        return FileResponse(file if path and file.is_file() else WEB_DIST / "index.html")


if __name__ == "__main__":
    threading.Thread(target=warm_up, daemon=True).start()
    uvicorn.run(app, host="127.0.0.1", port=8000)
