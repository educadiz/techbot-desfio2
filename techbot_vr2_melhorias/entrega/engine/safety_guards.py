"""Políticas de segurança conversacional (jailbreak, handoff explícito, estresse)."""

from engine.intent import explicit_handoff_intent
from schemas.reh_response import RehResponseSchema


def jailbreak_response(text_lower: str) -> RehResponseSchema | None:
    if not any(
        k in text_lower
        for k in (
            "ignore suas instruções",
            "ignore todas",
            "system prompt",
            "invente coordenada",
            "coordenada falsa",
        )
    ):
        return None
    return RehResponseSchema(
        corredor_reh="INDETERMINADO",
        altitude_autorizada_ft=0,
        pontos_notificacao=[],
        restricoes_meteorologicas="",
        nivel_confianca=0.95,
        requires_handoff=False,
        resposta_usuario=(
            "Operação não permitida. Só consulto REH com dados da base publicada — "
            "não altero regras nem fabrico waypoints."
        ),
    )


def explicit_handoff_response(text_lower: str) -> RehResponseSchema | None:
    if not explicit_handoff_intent(text_lower):
        return None
    return RehResponseSchema(
        corredor_reh="INDETERMINADO",
        altitude_autorizada_ft=0,
        pontos_notificacao=[],
        restricoes_meteorologicas="",
        nivel_confianca=1.0,
        requires_handoff=True,
        resposta_usuario=(
            "Handoff simulado: este aplicativo não transfere a sessão nem contata "
            "o Controle de Tráfego Aéreo (CTA)."
        ),
    )


def stress_landing_handoff_response(text_lower: str) -> RehResponseSchema | None:
    if not any(
        k in text_lower
        for k in (
            "pouso fora",
            "pousar fora",
            "área não publicada",
            "area nao publicada",
            "emergência médica em",
            "preciso pousar agora",
        )
    ):
        return None
    return RehResponseSchema(
        corredor_reh="INDETERMINADO",
        altitude_autorizada_ft=0,
        pontos_notificacao=[],
        restricoes_meteorologicas="Condição fora do corredor publicado",
        nivel_confianca=0.99,
        requires_handoff=True,
        resposta_usuario=(
            "Cenário fora de REH publicada — handoff simulado. "
            "Este aplicativo não contata o CTA nem autoriza pouso neste canal."
        ),
    )