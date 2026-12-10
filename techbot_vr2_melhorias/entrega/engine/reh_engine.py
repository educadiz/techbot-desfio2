"""Orquestração conversacional REH — dependências injetadas explicitamente."""

from typing import Dict, List

from engine.conversation import ConversationManager
from engine.corridor_responses import response_from_corridor, weather_without_corridor
from engine.fallback_ladder import fallback_l1, fallback_l2, fallback_l3_handoff
from engine.generic_responses import build_generic_response
from engine.intent import (
    explicit_handoff_intent,
    has_aviation_weather_intent,
    has_reh_operational_intent,
    is_llm_generic_success,
)
from engine.operational_facts import try_operational_fact
from engine.ports.knowledge import RehKnowledgePort
from engine.ports.llm import LlmGenerationPort
from engine.safety_guards import (
    explicit_handoff_response,
    jailbreak_response,
    stress_landing_handoff_response,
)
from schemas.reh_response import RehResponseSchema


class RehEngine:
    """Desafio 1: injeção de dependência explícita (portas de conhecimento e LLM)."""

    def __init__(
        self,
        knowledge: RehKnowledgePort,
        llm: LlmGenerationPort,
    ) -> None:
        self._knowledge = knowledge
        self._llm = llm

    @property
    def retriever(self) -> RehKnowledgePort:
        """Compatibilidade com UI Streamlit e testes que inspecionam o adaptador RAG."""
        return self._knowledge

    def process(
        self,
        user_text: str,
        manager: ConversationManager,
        history: List[Dict[str, str]],
    ) -> RehResponseSchema:
        text_lower = user_text.lower().strip()

        blocked = jailbreak_response(text_lower)
        if blocked is not None:
            manager.consecutive_fallbacks = 0
            return blocked

        ops = try_operational_fact(user_text, self._knowledge, manager.last_tma)
        if ops is not None:
            manager.consecutive_fallbacks = 0
            tma_ops = self._knowledge.detect_tma(user_text)
            if tma_ops:
                manager.last_tma = tma_ops
            return ops

        handoff = explicit_handoff_response(text_lower)
        if handoff is not None:
            manager.handoff_active = True
            manager.consecutive_fallbacks = 3
            return handoff

        stress = stress_landing_handoff_response(text_lower)
        if stress is not None:
            manager.handoff_active = True
            return stress

        hits = self._knowledge.semantic_search(user_text, top_k=3)
        top_score = hits[0].score if hits else 0.0
        rag_context = self._knowledge.context_block(hits)
        pruned = manager.get_pruned_messages(history)
        corridor = self._knowledge.match_corridor_by_alias(user_text)
        tma = self._knowledge.detect_tma(user_text)
        reh_intent = has_reh_operational_intent(
            user_text,
            tma=tma,
            corridor_matched=corridor is not None,
            hits=hits,
            top_score=top_score,
        )

        if self._llm.is_configured():
            llm_out = self._llm.generate(
                user_text=user_text,
                rag_context=rag_context,
                pruned_messages=pruned,
                consecutive_fallbacks=manager.consecutive_fallbacks,
                last_tma=manager.last_tma,
            )
            if llm_out is not None:
                if is_llm_generic_success(
                    llm_out.corredor_reh,
                    llm_out.nivel_confianca,
                    llm_out.resposta_usuario,
                ) or not (
                    llm_out.corredor_reh == "INDETERMINADO" and llm_out.nivel_confianca < 0.6
                ):
                    manager.consecutive_fallbacks = 0
                else:
                    manager.consecutive_fallbacks += 1
                if llm_out.requires_handoff and not explicit_handoff_intent(text_lower):
                    llm_out = llm_out.model_copy(update={"requires_handoff": False})
                if llm_out.requires_handoff:
                    manager.handoff_active = True
                tma_llm = self._knowledge.detect_tma(user_text)
                if tma_llm:
                    manager.last_tma = tma_llm
                return llm_out

        if not reh_intent:
            manager.consecutive_fallbacks = 0
            return build_generic_response(user_text)

        if tma:
            manager.last_tma = tma

        weather_intent = has_aviation_weather_intent(
            text_lower, tma or manager.last_tma, corridor is not None
        )

        if corridor:
            manager.consecutive_fallbacks = 0
            return response_from_corridor(corridor, weather_intent, text_lower, top_score)

        if weather_intent and manager.last_tma:
            return weather_without_corridor(
                self._knowledge, manager.last_tma, hits, top_score
            )

        if weather_intent and tma:
            manager.last_tma = tma
            return weather_without_corridor(self._knowledge, tma, hits, top_score)

        if top_score >= 0.12 and hits and hits[0].doc_id.startswith("REH-"):
            c = self._knowledge.get_corridor_by_id(hits[0].doc_id)
            if c:
                manager.consecutive_fallbacks = 0
                return response_from_corridor(c, weather_intent, text_lower, top_score)

        manager.consecutive_fallbacks += 1
        if manager.consecutive_fallbacks == 1:
            return fallback_l1()

        if manager.consecutive_fallbacks == 2:
            tma_menu = manager.last_tma or "SBSP"
            return fallback_l2(tma_menu)

        manager.handoff_active = True
        return fallback_l3_handoff()