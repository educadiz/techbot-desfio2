"""Respostas L1–L3 quando falta contexto operacional REH."""

from rag.knowledge import CORREDOR_MENU
from schemas.reh_response import RehResponseSchema


def fallback_l1() -> RehResponseSchema:
    return RehResponseSchema(
        corredor_reh="INDETERMINADO",
        altitude_autorizada_ft=0,
        pontos_notificacao=[],
        restricoes_meteorologicas="",
        nivel_confianca=0.45,
        requires_handoff=False,
        resposta_usuario=(
            "L1 — Preciso do TMA (SBSP ou SBRJ) e do corredor ou waypoint. "
            "Ex.: «Visual Norte SBSP» ou «pontos de notificação Guanabara»."
        ),
    )


def fallback_l2(tma_menu: str) -> RehResponseSchema:
    ids = CORREDOR_MENU.get(tma_menu, CORREDOR_MENU["SBSP"])
    menu = "\n".join(f"  • {cid}" for cid in ids)
    return RehResponseSchema(
        corredor_reh="INDETERMINADO",
        altitude_autorizada_ft=0,
        pontos_notificacao=[],
        restricoes_meteorologicas="",
        nivel_confianca=0.35,
        requires_handoff=False,
        resposta_usuario=(
            f"L2 — Escolha um corredor fechado na TMA {tma_menu}:\n{menu}\n"
            f"Ou informe SBRJ/SBSP para trocar a TMA."
        ),
    )


def fallback_l3_handoff() -> RehResponseSchema:
    return RehResponseSchema(
        corredor_reh="INDETERMINADO",
        altitude_autorizada_ft=0,
        pontos_notificacao=[],
        restricoes_meteorologicas="",
        nivel_confianca=0.1,
        requires_handoff=True,
        resposta_usuario=(
            "L3 — Múltiplas tentativas sem rota clara. Handoff simulado: "
            "este aplicativo não transfere a sessão nem contata o CTA."
        ),
    )