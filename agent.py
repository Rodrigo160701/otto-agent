"""
Terminal version of the agent (the web version is server.py + web/).

Usage:
    python agent.py
    python agent.py --model llama3.2:3b --persona analyst

Chat commands:
    /reset   forget the conversation
    /model   show the model in use
    exit     quit
"""

import argparse
import json

from core import DEFAULT_MODEL, PERSONAS, Agent


def main():
    parser = argparse.ArgumentParser(description="FinStruct Agent")
    parser.add_argument("--model", default=DEFAULT_MODEL, help="Ollama model name")
    parser.add_argument("--persona", default="otto", choices=PERSONAS)
    args = parser.parse_args()

    agent = Agent(args.model, args.persona)
    print(f"{PERSONAS[args.persona]['name']} ({args.model}). Type 'exit' to quit, '/reset' to clear memory.\n")

    while True:
        try:
            question = input("You: ").strip()
        except (EOFError, KeyboardInterrupt):
            break
        if not question:
            continue
        if question.lower() in ("exit", "quit"):
            break
        if question == "/reset":
            agent.reset()
            print("Memory cleared.\n")
            continue
        if question == "/model":
            print(f"Model: {agent.model}\n")
            continue

        print("Agent: ", end="", flush=True)
        for event in agent.stream(question):
            if event["type"] == "token":
                print(event["content"], end="", flush=True)
            elif event["type"] == "tool_call":
                print(f"\n  [tool] {event['name']}({json.dumps(event['args'])})", flush=True)
            elif event["type"] == "error":
                print(f"[Error: {event['message']}]", end="")
        print("\n")

    print("Bye!")


if __name__ == "__main__":
    main()
