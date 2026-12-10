import json
import os
import statistics
import sys
import time
from pathlib import Path

original = Path(__file__).resolve().parents[3] / "techbot_vr2_melhorias" / "entrega"
complemento = Path(os.environ["TECHBOT_BASELINE"]).resolve()
sys.path[:0] = [str(original), str(complemento)]

from engine.conversation import ConversationManager
from engine.reh_engine import RehEngine
from rag.retriever import RehRetriever

if Path(sys.modules["engine.reh_engine"].__file__).resolve() != original / "engine" / "reh_engine.py":
    raise RuntimeError("O motor carregado não é o original de techbot_vr2_melhorias")


class LlmDesligada:
    def is_configured(self):
        return False


engine = RehEngine(RehRetriever(), LlmDesligada())
scenarios = json.load(sys.stdin)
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
json.dump({"python": sys.version.split()[0], "results": results}, sys.stdout, ensure_ascii=False)
