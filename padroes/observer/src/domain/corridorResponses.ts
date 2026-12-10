import type { CorridorRecord, RehKnowledgePort, RetrievalHit } from "../ports/knowledgePort.js";
import { CORREDOR_MENU } from "../rag/knowledge.js";
import type { RehResponse } from "./schema.js";

export function responseFromCorridor(
  corridor: CorridorRecord,
  weather: boolean,
  textLower: string,
  ragScore: number,
): RehResponse {
  let alt = corridor.altitude_autorizada_padrao_ft;
  if (["máxima", "maxima", "teto"].some((k) => textLower.includes(k))) {
    alt = corridor.altitude_max_ft;
  } else if (["mínima", "minima"].some((k) => textLower.includes(k))) {
    alt = corridor.altitude_min_ft;
  }

  const rest = corridor.restricoes_meteorologicas;
  let resp = `${corridor.id}: altitude de referência ${alt} ft. Notifique em ${corridor.pontos_notificacao.join(", ")}. ${corridor.notas_operacionais}`;
  if (weather) {
    resp += ` Restrições meteo publicadas: ${rest}`;
    if (["neblina", "cb", "ifr", "vento"].some((k) => textLower.includes(k))) {
      resp += " Se condição relatada viola estes limites, não inicie/desvie e acione CTA.";
    }
  }

  const conf = Math.min(0.98, 0.65 + ragScore + 0.15);
  return {
    corredor_reh: corridor.id,
    altitude_autorizada_ft: alt,
    pontos_notificacao: [...corridor.pontos_notificacao],
    restricoes_meteorologicas: rest,
    nivel_confianca: Math.round(conf * 100) / 100,
    requires_handoff: false,
    resposta_usuario: resp,
    map_pins: [],
  };
}

export function weatherWithoutCorridor(
  knowledge: RehKnowledgePort,
  tma: string,
  hits: RetrievalHit[],
  ragScore: number,
): RehResponse {
  const ids = CORREDOR_MENU[tma] ?? [];
  const lines: string[] = [];
  for (const cid of ids) {
    const c = knowledge.getCorridorById(cid);
    if (c) lines.push(`${c.id}: ${c.restricoes_meteorologicas}`);
  }
  const ctx = lines.length ? lines.join("\n") : hits[0]?.text ?? "";
  return {
    corredor_reh: "INDETERMINADO",
    altitude_autorizada_ft: 0,
    pontos_notificacao: [],
    restricoes_meteorologicas: ctx.slice(0, 500),
    nivel_confianca: Math.round(Math.min(0.75, 0.5 + ragScore) * 100) / 100,
    requires_handoff: false,
    resposta_usuario: `Meteorologia TMA ${tma} (somente base indexada):\n${ctx}\nInforme o corredor para amarrar altitude e waypoints.`,
    map_pins: [],
  };
}