import json
import os
import statistics
import sys
import time
from pathlib import Path

original = Path(os.environ["TECHBOT_BASELINE"]).resolve()
sys.path.insert(0, str(original))

from engine.conversation import ConversationManager
import engine.reh_engine as processor
from rag.retriever import RehRetriever

if Path(processor.__file__).resolve() != original / "engine" / "reh_engine.py":
    raise RuntimeError("O motor carregado não é o reh_engine.py da melhoria integrada")


class DisabledLlm:
    def is_configured(self):
        return False

    def provider_label(self):
        return "OFF (comparativo)"

    def generate(self, *args, **kwargs):
        raise RuntimeError("A LLM deve permanecer desligada no comparativo")


engine = processor.RehEngine(knowledge=RehRetriever(), llm=DisabledLlm())
requests = json.load(sys.stdin)
scenarios = requests["scenarios"]
results = []
for scenario in scenarios:
    query = scenario["query"]
    for _ in range(10):
        engine.process(query, ConversationManager(), [])
    timings = []
    for _ in range(80):
        manager = ConversationManager()
        start = time.perf_counter_ns()
        response = engine.process(query, manager, [])
        timings.append((time.perf_counter_ns() - start) / 1_000_000)
    timings.sort()
    results.append({
        "name": scenario["name"],
        "response": response.model_dump(),
        "state": {
            "consecutiveFallbacks": manager.consecutive_fallbacks,
            "handoffActive": manager.handoff_active,
            "lastTma": manager.last_tma,
        },
        "medianMs": statistics.median(timings),
        "p95Ms": timings[75],
    })
conversations = []
for conversation in requests["conversations"]:
    manager = ConversationManager()
    turns = []
    for query in conversation["queries"]:
        response = engine.process(query, manager, [])
        turns.append({
            "response": response.model_dump(),
            "state": {
                "consecutiveFallbacks": manager.consecutive_fallbacks,
                "handoffActive": manager.handoff_active,
                "lastTma": manager.last_tma,
            },
        })
    conversations.append({"name": conversation["name"], "turns": turns})
json.dump({"python": sys.version.split()[0], "results": results, "conversations": conversations}, sys.stdout, ensure_ascii=False)
