from typing import Dict, List, Optional, Protocol

from schemas.reh_response import RehResponseSchema


class LlmGenerationPort(Protocol):
    """Porta de geração estruturada via LLM (opcional na composição)."""

    def is_configured(self) -> bool: ...

    def provider_label(self) -> str: ...

    def generate(
        self,
        user_text: str,
        rag_context: str,
        pruned_messages: List[Dict[str, str]],
        consecutive_fallbacks: int,
        last_tma: Optional[str],
    ) -> Optional[RehResponseSchema]: ...