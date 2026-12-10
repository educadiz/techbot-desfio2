import { CORREDOR_MENU } from "../rag/knowledge.js";
import type { RehResponse } from "./schema.js";

export function fallbackL1(): RehResponse {
  return {
    corredor_reh: "INDETERMINADO",
    altitude_autorizada_ft: 0,
    pontos_notificacao: [],
    restricoes_meteorologicas: "",
    nivel_confianca: 0.45,
    requires_handoff: false,
    resposta_usuario:
      "L1 — Preciso do TMA (SBSP ou SBRJ) e do corredor ou waypoint. Ex.: «Visual Norte SBSP» ou «pontos de notificação Guanabara».",
    map_pins: [],
  };
}

export function fallbackL2(tmaMenu: string): RehResponse {
  const ids = CORREDOR_MENU[tmaMenu] ?? CORREDOR_MENU.SBSP;
  const menu = ids.map((cid) => `  • ${cid}`).join("\n");
  return {
    corredor_reh: "INDETERMINADO",
    altitude_autorizada_ft: 0,
    pontos_notificacao: [],
    restricoes_meteorologicas: "",
    nivel_confianca: 0.35,
    requires_handoff: false,
    resposta_usuario: `L2 — Escolha um corredor fechado na TMA ${tmaMenu}:\n${menu}\nOu informe SBRJ/SBSP para trocar a TMA.`,
    map_pins: [],
  };
}

export function fallbackL3Handoff(): RehResponse {
  return {
    corredor_reh: "INDETERMINADO",
    altitude_autorizada_ft: 0,
    pontos_notificacao: [],
    restricoes_meteorologicas: "",
    nivel_confianca: 0.1,
    requires_handoff: true,
    resposta_usuario:
      "L3 — Múltiplas tentativas sem rota clara. Handoff simulado: este aplicativo não transfere a sessão nem contata o CTA.",
    map_pins: [],
  };
}