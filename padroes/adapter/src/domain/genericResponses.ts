import { normalizeText } from "./intent.js";
import type { RehResponse } from "./schema.js";

const PERSONA = "Comandante Gabriel Medeiros — REH-Assistant";

const GREETING_RE =
  /^(ola|oi|oie|e ai|eai|hey|hi|hello|bom dia|boa tarde|boa noite|salve|tudo bem|td bem)(\s|$|\?)/;

const IDENTITY_RE =
  /(quem (e|é) voce|quem (e|é) você|o que (e|é) voce|o que (e|é) você|o que voce faz|o que você faz|como funciona|me apresenta|sua função|sua funcao)/;

const THANKS_RE = /(obrigad|valeu|agradeço|agradeco|brigad)/;
const BYE_RE = /(tchau|ate logo|até logo|ate mais|até mais|flw|falou)/;

function neutralJson(resposta: string, conf = 0.72): RehResponse {
  return {
    corredor_reh: "INDETERMINADO",
    altitude_autorizada_ft: 0,
    pontos_notificacao: [],
    restricoes_meteorologicas: "",
    nivel_confianca: conf,
    requires_handoff: false,
    resposta_usuario: resposta,
    map_pins: [],
  };
}

function trySimpleMath(text: string): string | null {
  let m = text.replace(/\s/g, "").match(/^(\d+(?:[.,]\d+)?)([+\-*/])(\d+(?:[.,]\d+)?)$/);
  let a: string;
  let op: string;
  let b: string;
  if (!m) {
    m = text.match(/quanto (e|é)\s+(\d+(?:[.,]\d+)?)\s*([+\-*/])\s*(\d+(?:[.,]\d+)?)/);
    if (!m) return null;
    a = m[2];
    op = m[3];
    b = m[4];
  } else {
    [, a, op, b] = m;
  }
  const aF = parseFloat(a.replace(",", "."));
  const bF = parseFloat(b.replace(",", "."));
  let result: number;
  if (op === "/") {
    if (bF === 0) return "Divisão por zero não é válida.";
    result = aF / bF;
  } else if (op === "+") result = aF + bF;
  else if (op === "-") result = aF - bF;
  else if (op === "*") result = aF * bF;
  else return null;
  return Number.isInteger(result) ? String(result) : result.toPrecision(4);
}

function tryTrivia(normalized: string, original: string): string | null {
  const t = normalized;
  if (t.includes("capital") && (t.includes("franca") || original.toLowerCase().includes("frança"))) {
    return "A capital da França é Paris.";
  }
  if (t.includes("capital") && (t.includes("brasil") || t.includes("brazil"))) {
    return "A capital do Brasil é Brasília.";
  }
  if (t.includes("capital") && t.includes("portugal")) {
    return "A capital de Portugal é Lisboa.";
  }
  if (["o que e reh", "o que é reh", "defina reh", "significa reh"].some((k) => t.includes(k))) {
    return (
      "REH significa Rotas Especiais de Helicóptero: corredores publicados em TMA para operação VFR/operacional com altitudes, pontos de notificação e restrições meteo. " +
      "Neste assistente consulto a base indexada de SBSP e SBRJ — informe TMA e nome do corredor."
    );
  }
  if (["gabriel medeiros", "comandante gabriel"].some((k) => t.includes(k))) {
    return `Sou o ${PERSONA}, copiloto conversacional para planejamento e consulta de REH em São Paulo (SBSP) e Rio (SBRJ). Direto e operacional.`;
  }
  let hum = trySimpleMath(normalized.replace(/ /g, ""));
  if (hum == null) hum = trySimpleMath(original.trim());
  if (hum != null) return `Resultado: ${hum}.`;
  return null;
}

export function buildGenericResponse(userText: string): RehResponse {
  const raw = userText.trim();
  const normalized = normalizeText(raw);
  if (!normalized) return neutralJson("Pode repetir sua mensagem? Estou na escuta.");

  if (GREETING_RE.test(normalized) || ["ola", "oi", "oie"].includes(normalized)) {
    return neutralJson(
      `Olá. ${PERSONA} na linha — copiloto para REH em SBSP e SBRJ. Pergunte à vontade: cumprimentos, curiosidades ou consulta operacional (ex.: «Visual Norte SBSP», altitude, meteo Guanabara).`,
    );
  }
  if (IDENTITY_RE.test(normalized)) {
    return neutralJson(
      `Sou o REH-Assistant (${PERSONA}). Consulto corredores, altitudes em pés, pontos de notificação e restrições meteorológicas da base publicada — e também respondo perguntas gerais por conversa. Para REH, diga TMA e corredor.`,
    );
  }
  if (THANKS_RE.test(normalized)) {
    return neutralJson("Por nada. Seguimos na escuta — REH ou qualquer outra dúvida.");
  }
  if (BYE_RE.test(normalized)) {
    return neutralJson("Até logo. Mantenha escuta e voo seguro.");
  }
  const trivia = tryTrivia(normalized, raw);
  if (trivia) {
    return neutralJson(`${trivia} Se quiser, na sequência monto consulta REH com TMA e corredor.`, 0.75);
  }
  return neutralJson(
    `Recebi sua pergunta: «${raw.slice(0, 200)}». Como ${PERSONA}, respondo em geral e, no operacional, só uso dados da base REH. Se for consulta de rota, envie TMA (SBSP/SBRJ) e corredor ou waypoint. Se for outro assunto, reformule com mais detalhe que atendo igualmente.`,
  );
}