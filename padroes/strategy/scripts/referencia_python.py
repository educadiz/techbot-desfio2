import ast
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


class DecisionCounter(ast.NodeVisitor):
    def __init__(self):
        self.count = 1

    def generic_visit(self, node):
        if isinstance(node, (ast.If, ast.IfExp, ast.For, ast.AsyncFor, ast.While, ast.ExceptHandler)):
            self.count += 1
        elif isinstance(node, ast.BoolOp):
            self.count += len(node.values) - 1
        super().generic_visit(node)

    def visit_FunctionDef(self, node):
        pass

    def visit_AsyncFunctionDef(self, node):
        pass

    def visit_Lambda(self, node):
        pass


def source_metrics(event_types):
    engine_dir = original / "engine"
    tree = ast.parse((engine_dir / "reh_engine.py").read_text(encoding="utf-8"))
    engine_class = next(node for node in tree.body if isinstance(node, ast.ClassDef) and node.name == "RehEngine")
    process = next(node for node in engine_class.body if isinstance(node, ast.FunctionDef) and node.name == "process")
    counter = DecisionCounter()
    for statement in process.body:
        counter.visit(statement)
    found = set()
    for filename in engine_dir.rglob("*.py"):
        module = ast.parse(filename.read_text(encoding="utf-8"))
        for node in ast.walk(module):
            if isinstance(node, ast.Constant) and isinstance(node.value, str) and node.value in event_types:
                found.add(node.value)
    return {"complexity": counter.count, "eventTypesReferenced": sorted(found)}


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
probes = [
    {"name": probe["name"], "response": engine.process(probe["query"], ConversationManager(), []).model_dump()}
    for probe in requests["probes"]
]
json.dump({
    "python": sys.version.split()[0],
    "results": results,
    "conversations": conversations,
    "probes": probes,
    "sourceMetrics": source_metrics(set(requests["eventTypes"])),
}, sys.stdout, ensure_ascii=False)
