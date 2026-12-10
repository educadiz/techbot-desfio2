"""Montagem de respostas estruturadas a partir de corredor indexado."""

from typing import Dict, List

from engine.ports.knowledge import RehKnowledgePort
from rag.knowledge import CORREDOR_MENU
from rag.retriever import RetrievalHit
from schemas.reh_response import RehResponseSchema


def response_from_corridor(
    corridor: Dict,
    weather: bool,
    text_lower: str,
    rag_score: float,
) -> RehResponseSchema:
    alt = corridor["altitude_autorizada_padrao_ft"]
    if "máxima" in text_lower or "maxima" in text_lower or "teto" in text_lower:
        alt = corridor["altitude_max_ft"]
    elif "mínima" in text_lower or "minima" in text_lower:
        alt = corridor["altitude_min_ft"]

    rest = corridor["restricoes_meteorologicas"]
    resp = (
        f"{corridor['id']}: altitude de referência {alt} ft. "
        f"Notifique em {', '.join(corridor['pontos_notificacao'])}. "
        f"{corridor['notas_operacionais']}"
    )
    if weather:
        resp += f" Restrições meteo publicadas: {rest}"
        if any(k in text_lower for k in ["neblina", "cb", "ifr", "vento"]):
            resp += (
                " Se condição relatada viola estes limites, não inicie/desvie e acione CTA."
            )

    conf = min(0.98, 0.65 + rag_score + (0.15 if corridor else 0))
    return RehResponseSchema(
        corredor_reh=corridor["id"],
        altitude_autorizada_ft=alt,
        pontos_notificacao=list(corridor["pontos_notificacao"]),
        restricoes_meteorologicas=rest,
        nivel_confianca=round(conf, 2),
        requires_handoff=False,
        resposta_usuario=resp,
    )


def weather_without_corridor(
    knowledge: RehKnowledgePort,
    tma: str,
    hits: List[RetrievalHit],
    rag_score: float,
) -> RehResponseSchema:
    ids = CORREDOR_MENU.get(tma, [])
    lines = []
    for cid in ids:
        c = knowledge.get_corridor_by_id(cid)
        if c:
            lines.append(f"{c['id']}: {c['restricoes_meteorologicas']}")
    ctx = "\n".join(lines) if lines else hits[0].text if hits else ""
    return RehResponseSchema(
        corredor_reh="INDETERMINADO",
        altitude_autorizada_ft=0,
        pontos_notificacao=[],
        restricoes_meteorologicas=ctx[:500],
        nivel_confianca=round(min(0.75, 0.5 + rag_score), 2),
        requires_handoff=False,
        resposta_usuario=(
            f"Meteorologia TMA {tma} (somente base indexada):\n{ctx}\n"
            "Informe o corredor para amarrar altitude e waypoints."
        ),
    )