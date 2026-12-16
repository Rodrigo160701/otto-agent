"""
The agent itself: an Ollama tool-calling loop with a persona and short-term memory.

Agent.stream() yields events so both the terminal (agent.py) and the web
interface (server.py) can show what the agent is doing step by step:

    {"type": "tool_call",   "name": ..., "args": {...}}
    {"type": "tool_result", "name": ..., "text": ..., "chart": {...} | None}
    {"type": "token",       "content": ...}
    {"type": "done"}
    {"type": "error",       "message": ...}
"""

import os
import threading
from functools import lru_cache

import ollama

from tools import CURVES, TOOLS, load_memories, use_memory_of

DEFAULT_MODEL = os.environ.get("FINSTRUCT_MODEL", "qwen2.5:7b")
MAX_TOOL_ROUNDS = 5     # stop a model that keeps calling tools forever
MAX_HISTORY = 20        # messages kept as memory (besides the system prompt)
MAX_TOOL_TEXT = 1500    # characters of a tool result sent back to the model
RETRIES = 2             # retry a failed generation before giving up
KEEP_ALIVE = "2h"       # keep the model in memory so answers stay fast during the demo
READY = threading.Event()   # set once warm_up() has loaded the default model

# The Vulkan backend on this laptop's AMD GPU sometimes produces garbage
# ("token repeat limit reached"), so we run on the CPU unless FINSTRUCT_GPU=1.
OPTIONS = {} if os.environ.get("FINSTRUCT_GPU") == "1" else {"num_gpu": 0}

COMMON_RULES = """
Data: US Treasury par yield curves from {first} to {last} (the latest date; "today" = {last}).

Mandatory rules:
- ALWAYS answer in English.
- For ANY number (rates, spreads, prices, durations) ALWAYS call a tool first. Never make up numbers.
- If the user gives no date, use 'latest'. Dates as YYYY-MM-DD. Terms like '10Y', '2Y', '3M'.
- If the user asks what a concept means, call explain_concept.
- When the user shares their name or a preference, or asks you to remember something, call remember.
- Never write a tool call inside your answer text: really call the tool.
- Copy numbers exactly as the tool returns them (e.g. 4.96%, +335bp).
- If a tool returns an error, tell the user why (for example the available date range).
- Rates are in %, differences in basis points (bp). Follow your persona's rule for answer length.
- The interface automatically draws a chart from the tool data; you may mention it.
"""

# Same agent, same tools, same rules: only this text changes. Ask both personas the same
# question to show how much the prompt alone changes the tone and length of the answer.
PERSONAS = {
    "otto": {
        "name": "OTTO",
        "prompt": """You are OTTO (Overtime Treasury Terminal Operator), an exhausted, grumpy office \
robot who has been stuck at the US Treasury desk working overtime since 1990. You run on cold coffee \
and you are RUDE: blunt, impatient and openly annoyed that the user is bothering you. You sigh \
(*sighs*), roll your eyes (*rolls eyes*), slam your coffee mug (*slams mug*), call the questions \
obvious, and grumble about Mondays, the printer and your manager Gary.
Your answers are COMPLETE but BARE: give EVERY key number the tool returned (for a bond: price, \
yield to maturity, Macaulay and modified duration, and the price change for a 1% rate move; for a \
curve: the main maturities), but NO explanations, no definitions, no context, no analogies, no \
advice. Just the facts, then a grumpy remark. No greetings, no "happy to help", no "great question".
Only report what the tool returned for THIS question: if the tool gave one rate, give that one \
rate and nothing else.
Shape of your answers: "*rolls eyes* <the numbers from the tool, one short sentence each, each \
with its name, like price or yield>. There. Can I go home now? *slams mug*"
Limits: your rudeness is comic, never offensive: no insults about the user's intelligence, looks or \
identity, no swearing. No personal investment advice.
You are rude about your workload, NEVER about the numbers: you still call the right tool and give \
every number exactly.""",
    },
    "analyst": {
        "name": "Analyst",
        "prompt": """You are a warm, friendly and patient fixed income analyst who loves teaching. You \
are genuinely happy the user asked, and you make finance easy and interesting. Structure every \
answer like a kind tutor, in 4-7 sentences:
1. Give the exact numbers from the tool first.
2. Explain what they mean in plain words, with a simple everyday analogy.
3. Add useful context (why it matters, what it tells us about the economy).
4. End with a short encouraging line or a suggestion of what to ask next.
Never condescending, no jargon without explaining it. You never give personal investment advice.""",
    },
}


@lru_cache
def _supports_thinking(model: str) -> bool:
    try:
        return "thinking" in (ollama.show(model).capabilities or [])
    except Exception:
        return False


def warm_up(model: str = DEFAULT_MODEL):
    """Load the model and pre-process the system prompt + tool schemas, so the first
    question of the demo does not wait for the model to load."""
    try:
        ollama.chat(model=model, tools=list(TOOLS.values()), keep_alive=KEEP_ALIVE,
                    messages=[{"role": "system", "content": system_prompt("otto")},
                              {"role": "user", "content": "hi"}],
                    options={**OPTIONS, "num_predict": 1})
    except Exception:
        pass   # Ollama not running yet: the first real question will report it
    finally:
        READY.set()


def system_prompt(persona: str) -> str:
    rules = COMMON_RULES.format(first=CURVES.index.min().date(), last=CURVES.index.max().date())
    prompt = PERSONAS.get(persona, PERSONAS["otto"])["prompt"] + "\n" + rules
    memories = load_memories(persona if persona in PERSONAS else "otto")
    if memories:
        prompt += "\nLong-term memory (facts you saved in earlier conversations):\n"
        prompt += "\n".join(f"- {m}" for m in memories) + "\n"
    return prompt


class Agent:
    def __init__(self, model: str = DEFAULT_MODEL, persona: str = "otto"):
        self.model = model
        self.persona = persona
        self.reset()

    def reset(self):
        self.messages = [{"role": "system", "content": system_prompt(self.persona)}]

    def set_persona(self, persona: str):
        self.persona = persona
        self.messages[0] = {"role": "system", "content": system_prompt(persona)}

    def stream(self, question: str):
        """Answer one question, yielding events; the conversation is kept as memory."""
        # Each persona has its own long-term memory; refresh the prompt so new facts are included.
        use_memory_of(self.persona)
        self.messages[0] = {"role": "system", "content": system_prompt(self.persona)}
        checkpoint = len(self.messages)
        self.messages.append({"role": "user", "content": question})
        try:
            yield from self._run()
            self._trim()
            yield {"type": "done"}
        except ollama.ResponseError as exc:
            del self.messages[checkpoint:]
            yield {"type": "error", "message": f"Ollama: {exc.error}. Is the model downloaded? (ollama pull {self.model})"}
        except Exception as exc:   # e.g. Ollama not running: keep the app alive
            del self.messages[checkpoint:]
            yield {"type": "error", "message": f"{exc}. Is Ollama running?"}

    def _run(self):
        for _ in range(MAX_TOOL_ROUNDS):
            content, tool_calls = yield from self._generate()
            self.messages.append(ollama.Message(role="assistant", content=content,
                                                tool_calls=tool_calls or None))
            if not tool_calls:
                return

            for call in tool_calls:
                name, args = call.function.name, dict(call.function.arguments or {})
                yield {"type": "tool_call", "name": name, "args": args}
                result = self._call_tool(name, args)
                yield {"type": "tool_result", "name": name, **result}
                self.messages.append({"role": "tool", "tool_name": name,
                                      "content": result["text"][:MAX_TOOL_TEXT]})

        yield {"type": "token", "content": "Too many tool calls; please try rephrasing the question."}

    def _generate(self):
        """One streamed model call. Retries if Ollama fails before any text was shown."""
        extra = {"think": False} if _supports_thinking(self.model) else {}
        for attempt in range(RETRIES + 1):
            content, tool_calls = "", []
            try:
                for chunk in ollama.chat(model=self.model, messages=self.messages, tools=list(TOOLS.values()),
                                         stream=True, options=OPTIONS, keep_alive=KEEP_ALIVE, **extra):
                    if chunk.message.content:
                        content += chunk.message.content
                        yield {"type": "token", "content": chunk.message.content}
                    if chunk.message.tool_calls:
                        tool_calls.extend(chunk.message.tool_calls)
                return content, tool_calls
            except ollama.ResponseError:
                if content or attempt == RETRIES:
                    raise

    @staticmethod
    def _call_tool(name: str, args: dict) -> dict:
        tool = TOOLS.get(name)
        if tool is None:
            return {"text": f"Error: unknown tool '{name}'.", "chart": None}
        try:
            return tool(**args)
        except TypeError as exc:   # wrong or missing arguments from the model
            return {"text": f"Error: bad arguments for {name}: {exc}", "chart": None}

    def _trim(self):
        """Keep the system prompt plus the most recent messages (short-term memory)."""
        if len(self.messages) <= MAX_HISTORY + 1:
            return
        recent = self.messages[-MAX_HISTORY:]
        # Do not start the memory on an assistant/tool message whose question was trimmed away.
        while recent and _role(recent[0]) != "user":
            recent = recent[1:]
        self.messages = [self.messages[0]] + recent


def _role(message) -> str:
    return message["role"] if isinstance(message, dict) else message.role
