import { createRehResponse, type RehResponse } from "./schema.js";

export function fallbackL1(): RehResponse {
  return createRehResponse({
    nivel_confianca: 0.45,
    resposta_usuario:
      "L1 — Preciso do TMA (SBSP ou SBRJ) e do corredor ou waypoint. Ex.: «Visual Norte SBSP» ou «pontos de notificação Guanabara».",
  });
}

export function fallbackL2(tmaMenu: string, corridorIds: string[]): RehResponse {
  const ids = corridorIds.length ? corridorIds : ["REH-SP-VISUAL-NORTE", "REH-SP-VISUAL-SUL"];
  const menu = ids.map((cid) => `  • ${cid}`).join("\n");
  return createRehResponse({
    nivel_confianca: 0.35,
    resposta_usuario: `L2 — Escolha um corredor fechado na TMA ${tmaMenu}:\n${menu}\nOu informe SBRJ/SBSP para trocar a TMA.`,
  });
}

export function fallbackL3Handoff(): RehResponse {
  return createRehResponse({
    nivel_confianca: 0.1,
    requires_handoff: true,
    resposta_usuario:
      "L3 — Múltiplas tentativas sem rota clara. Handoff simulado: este aplicativo não transfere a sessão nem contata o CTA.",
  });
}