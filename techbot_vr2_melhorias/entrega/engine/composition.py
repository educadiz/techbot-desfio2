"""Composição (root) — único lugar que instancia adaptadores concretos."""

from engine.adapters.llm_adapter import EnvLlmAdapter
from engine.reh_engine import RehEngine
from rag.retriever import RehRetriever


def build_reh_engine() -> RehEngine:
    return RehEngine(
        knowledge=RehRetriever(),
        llm=EnvLlmAdapter(),
    )