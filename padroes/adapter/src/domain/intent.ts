import type { RetrievalHit } from "../application/ports/output/knowledgeGatewayPort.js";

const REH_SIGNALS = [
  "reh", "corredor", "rota", "waypoint", "altitude", "notifica", "notificação", "notificacao",
  "helicopter", "helicópter", "helí", "heli", "visual norte", "visual sul", "guanabara", "litoral",
  "sbsp", "sbrj", "tma", "congonhas", "santos dumont", "vmc", "ifr", "notam", "meteo", "neblina",
  "visibilidade", "teto ", "pouso", "pista", "torre", "atc",
];

const AVIATION_WEATHER = ["meteo", "neblina", "cb", "vento", "visibilidade", "teto", "vmc", "ifr", "cavok", "temporal"];

const HANDOFF_PHRASES = [
  "falar com humano", "quero humano", "operador humano", "transferir para", "transferir ao",
  "transferir p", "transferir sess", "handoff", "falar com torre agora", "preciso do atc agora",
  "me passa para o controle", "passa para o cta", "passar para o cta", "conectar com atc",
  "quero falar com o controle",
];

const RADIO_QUERY_MARKERS = [
  "frequencia", "frequência", "mhz", " rádio", " radio", "escuta", "torre de controle", "torre sbsp", "twr",
];

export function normalizeText(text: string): string {
  let t = text.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  t = t.replace(/[^\w\s?]/g, " ").replace(/\s+/g, " ").trim();
  return t;
}

export function hasRehOperationalIntent(
  text: string,
  opts: {
    tma: string | null;
    corridorMatched: boolean;
    hits: RetrievalHit[];
    topScore: number;
  },
): boolean {
  const t = normalizeText(text);
  if (!t) return false;
  if (opts.corridorMatched || opts.tma) return true;
  if (REH_SIGNALS.some((sig) => t.includes(sig))) return true;
  if (opts.topScore >= 0.18 && opts.hits[0]?.docId.startsWith("REH-")) return true;
  return false;
}

export function hasAviationWeatherIntent(
  textLower: string,
  tma: string | null,
  corridorMatched: boolean,
): boolean {
  const explicit = AVIATION_WEATHER.some((k) => textLower.includes(k));
  if (explicit && (tma || corridorMatched || REH_SIGNALS.some((s) => textLower.includes(s)))) {
    return true;
  }
  if (
    ["meteo", "neblina", "vmc", "ifr"].some((k) => textLower.includes(k)) &&
    (tma || corridorMatched)
  ) {
    return true;
  }
  return false;
}

export function explicitHandoffIntent(textLower: string): boolean {
  if (HANDOFF_PHRASES.some((p) => textLower.includes(p))) return true;
  if (/\b(atc|cta)\b/.test(textLower)) {
    return ["transfer", "humano", "operador", "falar", "handoff", "conectar"].some((w) =>
      textLower.includes(w),
    );
  }
  return false;
}

export function isRadioFrequencyQuery(textLower: string): boolean {
  return RADIO_QUERY_MARKERS.some((m) => textLower.includes(m));
}

export function isLlmGenericSuccess(
  corredor: string,
  nivelConfianca: number,
  respostaUsuario: string,
): boolean {
  if (corredor !== "INDETERMINADO") return false;
  if (nivelConfianca >= 0.65) return true;
  const low = respostaUsuario.toLowerCase();
  return !low.startsWith("l1") && !low.includes("l1 —") && !low.includes("l2 —");
}