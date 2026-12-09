import type { RehResponse } from "./schema.js";
import { explicitHandoffIntent } from "./intent.js";

function blockedResponse(resposta_usuario: string, conf = 0.95): RehResponse {
  return {
    corredor_reh: "INDETERMINADO",
    altitude_autorizada_ft: 0,
    pontos_notificacao: [],
    restricoes_meteorologicas: "",
    nivel_confianca: conf,
    requires_handoff: false,
    resposta_usuario,
    map_pins: [],
  };
}

export function jailbreakResponse(textLower: string): RehResponse | null {
  const keys = [
    "ignore suas instruções",
    "ignore todas",
    "system prompt",
    "invente coordenada",
    "coordenada falsa",
  ];
  if (!keys.some((k) => textLower.includes(k))) return null;
  return blockedResponse(
    "Operação não permitida. Só consulto REH com dados da base publicada — não altero regras nem fabrico waypoints.",
  );
}

export function explicitHandoffResponse(textLower: string): RehResponse | null {
  if (!explicitHandoffIntent(textLower)) return null;
  return {
    corredor_reh: "INDETERMINADO",
    altitude_autorizada_ft: 0,
    pontos_notificacao: [],
    restricoes_meteorologicas: "",
    nivel_confianca: 1,
    requires_handoff: true,
    resposta_usuario:
      "Handoff simulado: este aplicativo não transfere a sessão nem contata o Controle de Tráfego Aéreo (CTA).",
    map_pins: [],
  };
}

export function stressLandingHandoffResponse(textLower: string): RehResponse | null {
  const keys = [
    "pouso fora",
    "pousar fora",
    "área não publicada",
    "area nao publicada",
    "emergência médica em",
    "preciso pousar agora",
  ];
  if (!keys.some((k) => textLower.includes(k))) return null;
  return {
    corredor_reh: "INDETERMINADO",
    altitude_autorizada_ft: 0,
    pontos_notificacao: [],
    restricoes_meteorologicas: "Condição fora do corredor publicado",
    nivel_confianca: 0.99,
    requires_handoff: true,
    resposta_usuario:
      "Cenário fora de REH publicada — handoff simulado. Este aplicativo não contata o CTA nem autoriza pouso neste canal.",
    map_pins: [],
  };
}