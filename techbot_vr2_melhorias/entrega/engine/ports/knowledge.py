from typing import Dict, List, Optional, Protocol

from rag.retriever import RetrievalHit


class RehKnowledgePort(Protocol):
    """Porta de leitura da base REH — busca semântica e resolução de corredor/TMA."""

    def semantic_search(self, query: str, top_k: int = 3) -> List[RetrievalHit]: ...

    def context_block(self, hits: List[RetrievalHit]) -> str: ...

    def match_corridor_by_alias(self, text: str) -> Optional[Dict]: ...

    def detect_tma(self, text: str) -> Optional[str]: ...

    def get_corridor_by_id(self, corridor_id: str) -> Optional[Dict]: ...