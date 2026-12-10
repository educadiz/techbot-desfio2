from typing import Dict, List, Optional

from engine.llm_client import generate_reh_response, llm_configured, llm_provider_label
from schemas.reh_response import RehResponseSchema


class EnvLlmAdapter:
    """Adaptador que lê chaves de API do ambiente (Groq / OpenAI)."""

    def is_configured(self) -> bool:
        return llm_configured()

    def provider_label(self) -> str:
        return llm_provider_label()

    def generate(
        self,
        user_text: str,
        rag_context: str,
        pruned_messages: List[Dict[str, str]],
        consecutive_fallbacks: int,
        last_tma: Optional[str],
    ) -> Optional[RehResponseSchema]:
        return generate_reh_response(
            user_text=user_text,
            rag_context=rag_context,
            pruned_messages=pruned_messages,
            consecutive_fallbacks=consecutive_fallbacks,
            last_tma=last_tma,
        )