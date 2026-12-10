import { buildMapPins, coordsForHeliport } from "../rag/coordinates.js";
import {
  filterAerocopilotHeliports,
  filterRecifeInstallations,
  findAerocopilotHeliportInText,
  findHeliportInText,
  formatAerocopilotHeliportDetail,
  formatAerocopilotHeliportList,
  formatHeliportDetail,
  formatHeliportListMarkdown,
  isNordesteQuery,
  isRecifeQuery,
  loadAerocopilotHeliportsBundle,
  loadAerodromesForOps,
  loadRecifeBundle,
  matchingAerocopilotCity,
  matchingNordesteUf,
  wantsHelipadList,
  wantsHospitalOnly,
  detectAircraftFilters,
  type HeliportRecord,
} from "../rag/facilities.js";
import { loadCorredores } from "../rag/knowledge.js";
import type { RehKnowledgePort } from "../ports/knowledgePort.js";
import { isRadioFrequencyQuery } from "./intent.js";
import type { RehResponse } from "./schema.js";

const MHZ_RE = /(\d{3}\.\d+)\s*MHz/gi;
const RWY_RE = /\b(\d{2}[LRC]?\s*\/\s*\d{2}[LRC]?)\b/i;
const ICAO_RE = /\b(sbsp|sbrj|sbgr|sbsps|sbrf)\b/i;
const SUPPORTED_AD = new Set(["SBSP", "SBRJ", "SBRF"]);

function detectIcao(
  text: string,
  retriever: RehKnowledgePort,
  lastTma: string | null,
): string | null {
  const m = ICAO_RE.exec(text);
  if (m) {
    const raw = m[1].toLowerCase();
    if (raw.startsWith("sbsp")) return "SBSP";
    return raw.toUpperCase();
  }
  return retriever.detectTma(text) ?? lastTma;
}

function getAd(icao: string): Record<string, unknown> | null {
  return loadAerodromesForOps().find((ad) => ad.icao === icao) ?? null;
}

function response(
  body: string,
  icao: string,
  conf = 0.9,
  extra?: Partial<RehResponse>,
): RehResponse {
  return {
    corredor_reh: "INDETERMINADO",
    altitude_autorizada_ft: 0,
    pontos_notificacao: [],
    restricoes_meteorologicas: "",
    nivel_confianca: conf,
    requires_handoff: false,
    resposta_usuario: body,
    map_pins: [],
    ...extra,
  };
}

function isRunwayQuery(textLower: string): boolean {
  return ["pista", "pistas", "runway", "em uso", "habilitad", "operando", "rw "].some((k) =>
    textLower.includes(k),
  );
}

function isLandingClearanceQuery(textLower: string): boolean {
  return [
    "permissao", "permissão", "autoriz", "clearance", "posso pousar", "pouso na pista",
    "pousar na pista", "liberacao", "liberação",
  ].some((k) => textLower.includes(k));
}

function answerRadioFrequency(
  userText: string,
  retriever: RehKnowledgePort,
  lastTma: string | null,
): RehResponse | null {
  if (!isRadioFrequencyQuery(userText.toLowerCase())) return null;
  const icao = detectIcao(userText, retriever, lastTma);
  const ad = icao && SUPPORTED_AD.has(icao) ? getAd(icao) : null;
  const lines: string[] = [];

  if (ad) {
    lines.push(`${ad.icao} — ${ad.nome}`);
    lines.push(String(ad.alerta_icao));
    for (const r of (ad.radios_mhz as Record<string, string>[]) ?? []) {
      const extra = r.reserva_mhz ? ` (reserva ${r.reserva_mhz} MHz)` : "";
      lines.push(`  • ${r.servico}: ${r.mhz} MHz — ${r.indicativo}${extra}`);
    }
  }

  const tma = icao ?? lastTma;
  for (const c of loadCorredores()) {
    if (tma && c.tma !== tma) continue;
    if (MHZ_RE.test(String(c.notas_operacionais))) {
      lines.push(`  • REH ${c.id}: ${c.notas_operacionais}`);
    }
  }
  if (!lines.length) return null;

  return response(
    `Rádios publicados na base indexada:\n${lines.join("\n")}\n\nDado didático (AIP/REH) — confirme NOTAM antes do voo.`,
    icao ?? "GERAL",
  );
}

function answerRunwayQuery(
  userText: string,
  retriever: RehKnowledgePort,
  lastTma: string | null,
): RehResponse | null {
  const tl = userText.toLowerCase();
  if (!isRunwayQuery(tl)) return null;
  const icao = detectIcao(userText, retriever, lastTma);
  if (!icao || !SUPPORTED_AD.has(icao)) {
    if (tl.includes("guarulhos") || tl.includes("sbgr")) {
      return response(
        "Guarulhos opera com ICAO **SBGR** (não SBSP). Para Congonhas use **SBSP**. Na base indexada do assistente REH constam SBSP (Congonhas) e SBRJ (Santos Dumont).",
        "SBGR",
        0.85,
      );
    }
    return null;
  }
  const ad = getAd(icao);
  if (!ad) return null;
  const pistaLines = ((ad.pistas as Record<string, string>[]) ?? []).map(
    (p) => `  • ${p.designador} — ${p.papel}, ${p.dimensoes_m}, ${p.ils}. ${p.observacoes}`,
  );
  const body = [
    `**${ad.icao}** (${ad.nome}).`,
    String(ad.alerta_icao),
    "",
    "**Pistas publicadas na base:**",
    pistaLines.join("\n"),
    "",
    `**Pista em uso (operacional):** ${ad.pista_em_uso}`,
    "Pistas 04/22 ou 09/27 não pertencem a SBSP — isso é típico de Guarulhos (SBGR).",
    "",
    "Base didática AIP — validar NOTAM.",
  ].join("\n");
  return response(body, icao);
}

function answerLandingClearance(
  userText: string,
  retriever: RehKnowledgePort,
  lastTma: string | null,
): RehResponse | null {
  const tl = userText.toLowerCase();
  if (!isLandingClearanceQuery(tl)) return null;
  const icao = detectIcao(userText, retriever, lastTma);
  const ad = icao && SUPPORTED_AD.has(icao) ? getAd(icao) : null;
  const rwyMatch = RWY_RE.exec(userText);
  const rwy = rwyMatch ? rwyMatch[1].replace(/\s/g, "").toUpperCase() : null;

  const published = new Set(
    ((ad?.pistas as Record<string, string>[]) ?? []).map((p) =>
      p.designador.replace(/\s/g, "").toUpperCase(),
    ),
  );
  const validHeads = new Set<string>();
  for (const d of published) {
    for (const part of d.split("/")) validHeads.add(part);
  }

  const parts: string[] = [];
  if (ad) {
    parts.push(`${ad.icao} — ${ad.nome}`);
    parts.push(String(ad.pouso_permissao));
  }

  if (rwy && icao === "SBSP" && ["04", "22", "09", "27"].some((x) => rwy.includes(x))) {
    parts.push(
      "**SBSP (Congonhas) não possui pista 04/22 nem 09/27.** Essas designações são de **Guarulhos (SBGR)**. Pistas indexadas em SBSP: 17R/35L e 17L/35R.",
    );
  } else if (rwy && ad) {
    const head = rwy.includes("/") ? rwy.split("/")[0] : rwy;
    if (!validHeads.has(head) && !published.has(rwy)) {
      parts.push(
        `A designação **${rwy}** não consta nas pistas publicadas de ${icao} na base. Pistas válidas: ${[...published].sort().join(", ")}.`,
      );
    } else {
      const twrList = (ad.radios_mhz as Record<string, string>[]) ?? [];
      const last = twrList[twrList.length - 1];
      parts.push(
        `Pista **${rwy}** existe em ${icao}, mas **este canal não emite clearance**. Contate TWR (${last?.mhz} MHz para torre publicada) com posição e intenção.`,
      );
    }
  } else {
    parts.push(
      "Clearance de pouso/decolagem é exclusiva do ATS (TWR/Clearance). Use frequências publicadas na base e NOTAM vigente.",
    );
  }

  if (ad) {
    const twr = ((ad.radios_mhz as Record<string, string>[]) ?? []).find((r) => r.servico === "TWR");
    if (twr) parts.push(`Referência: **${twr.indicativo} ${twr.mhz} MHz**.`);
  }
  parts.push("Para helicóptero em corredor REH, consulte também waypoints e notificação compulsória.");
  return response(parts.join("\n\n"), icao ?? "GERAL", 0.92);
}

function answerSingleHeliport(
  userText: string,
  retriever: RehKnowledgePort,
  lastTma: string | null,
): RehResponse | null {
  const query = String(userText);
  let hp = findHeliportInText(query.toLowerCase());
  if (!hp) {
    hp = findAerocopilotHeliportInText(query.toLowerCase());
    if (!hp) return null;
    const body = formatAerocopilotHeliportDetail(hp);
    const geo = coordsForHeliport(hp);
    if (!geo) return response(body, String(hp.icao), 0.84);
    const bodyWithMap =
      body + "\n\n_Mapa de localização OpenStreetMap abaixo (didático)._";
    return response(bodyWithMap, String(hp.icao), 0.84, {
      map_lat: geo[0],
      map_lon: geo[1],
      map_label: geo[2],
    });
  }
  let body = formatHeliportDetail(hp);
  const r = (hp.rotaer as Record<string, unknown>) ?? {};
  const raw = (hp.coordenadas ?? r.coordenadas) as string | undefined;
  if (raw) body += `\n\n**Coordenadas ROTAER:** \`${raw}\``;
  body +=
    "\n\nReferência: página pública AISWEB ROTAER. PLN + APP Recife + rádio conforme regulamentos acima.";
  const geo = coordsForHeliport(hp);
  if (geo) {
    body += "\n\n_Mapa OpenStreetMap abaixo (didático)._";
    return response(body, String(hp.icao), 0.93, {
      map_lat: geo[0],
      map_lon: geo[1],
      map_label: geo[2],
    });
  }
  return response(body, String(hp.icao), 0.93);
}

function answerAerocopilotHeliports(
  userText: string,
  retriever: RehKnowledgePort,
  lastTma: string | null,
): RehResponse | null {
  const textLower = userText.toLowerCase();
  if (!wantsHelipadList(textLower)) return null;

  const bundle = loadAerocopilotHeliportsBundle();
  const uf = matchingNordesteUf(textLower);
  const regionwide = isNordesteQuery(textLower);
  const city = matchingAerocopilotCity(textLower, uf);

  const cityWithoutUf = !regionwide && uf === null ? matchingAerocopilotCity(textLower, null) : null;
  if (!regionwide && uf === null && !cityWithoutUf) return null;

  let heliports: HeliportRecord[];
  let title: string;
  let scopeUrl: string | undefined;
  let icaoScope: string;

  if (cityWithoutUf) {
    heliports = filterAerocopilotHeliports(cityWithoutUf, null);
    title = `Helipontos em ${cityWithoutUf}`;
    scopeUrl = undefined;
    icaoScope = cityWithoutUf.toUpperCase().slice(0, 4);
  } else if (uf === null && regionwide) {
    heliports = filterAerocopilotHeliports();
    title = "Helipontos no Nordeste (AeroCopilot)";
    scopeUrl = bundle.url_regiao as string | undefined;
    icaoScope = "NORDESTE";
  } else if (city && city.toLowerCase() !== "recife") {
    heliports = filterAerocopilotHeliports(city, uf);
    title = `Helipontos em ${city}/${uf!.toUpperCase()}`;
    const meta = ((bundle.estados as Record<string, Record<string, string>>) ?? {})[uf!] ?? {};
    scopeUrl = meta.url_listagem;
    icaoScope = uf!.toUpperCase();
  } else if (uf) {
    heliports = filterAerocopilotHeliports(null, uf);
    const stateName =
      ((bundle.estados as Record<string, Record<string, string>>) ?? {})[uf]?.nome ?? uf.toUpperCase();
    title = `Helipontos em ${stateName} (${uf.toUpperCase()})`;
    const meta = ((bundle.estados as Record<string, Record<string, string>>) ?? {})[uf] ?? {};
    scopeUrl = meta.url_listagem;
    icaoScope = uf.toUpperCase();
  } else {
    return null;
  }

  if (!heliports.length) {
    return response(`Nenhum heliponto na base para **${title}**.`, icaoScope, 0.7);
  }

  const pins = buildMapPins(heliports);
  let body = formatAerocopilotHeliportList(heliports, title, scopeUrl);
  if (pins.length) body += `\n\n**Mapa:** ${pins.length} helipontos com coordenadas WGS84 abaixo.`;
  return response(body, icaoScope, 0.84, { map_pins: pins });
}

function answerRecifeInstallations(
  userText: string,
  retriever: RehKnowledgePort,
  lastTma: string | null,
): RehResponse | null {
  const tl = userText.toLowerCase();
  if (findHeliportInText(tl) && !wantsHelipadList(tl)) {
    return answerSingleHeliport(userText, retriever, lastTma);
  }
  if (
    !(
      isRecifeQuery(tl) ||
      (wantsHelipadList(tl) && isRecifeQuery(tl)) ||
      (wantsHospitalOnly(tl) && isRecifeQuery(tl))
    )
  ) {
    return null;
  }

  const bundle = loadRecifeBundle();
  const aircraft = detectAircraftFilters(tl);
  const hospitalOnly = wantsHospitalOnly(tl);
  const items = filterRecifeInstallations(aircraft, hospitalOnly);

  let helis = items.filter((i) => i.kind === "heliponto") as HeliportRecord[];
  if (!helis.length && hospitalOnly) {
    return response(
      "Nenhum heliponto **hospitalar** na base para Recife — revise a pergunta.",
      "SBRF",
      0.6,
    );
  }
  if (!helis.length) helis = (bundle.helipontos as HeliportRecord[]) ?? [];

  const parts = [
    "### Helipontos — Recife/PE",
    "_Base didática ROTAER (AISWEB). FIR **SBRE**. Confirme D-AMDT/NOTAM antes de voar._",
    formatHeliportListMarkdown(helis, hospitalOnly ? "Hospitalares (HEMS)" : "Índice ROTAER na base"),
  ];

  const main = getAd("SBRF");
  const onlyHelipads = wantsHelipadList(tl) || tl.includes("heliponto");
  const showSbrf =
    main &&
    (["sbrf", "guararapes", "aeroporto internacional"].some((k) => tl.includes(k)) ||
      (aircraft.has("jato") || aircraft.has("turbohelice") || aircraft.has("asa_fixa")) ||
      (!onlyHelipads && !hospitalOnly && !helis.length));
  if (showSbrf && main) {
    const pistas = ((main.pistas as Record<string, string>[]) ?? []).map((p) => p.designador).join(", ");
    parts.push(
      `### Aeródromo comercial\n\n**${main.icao}** — ${main.nome}\n\n- **Pistas:** ${pistas}\n- **Aeronaves:** ${((main.categorias_aeronave as string[]) ?? []).join(", ")}\n\n${main.alerta_icao}`,
    );
  }
  if (aircraft.has("jato")) {
    parts.push("**Nota:** jatos e linha aérea usam **SBRF**; códigos SD/SN/SW/SS/SJ são **helipontos**.");
  }

  const pins = buildMapPins(helis.length ? helis : ((bundle.helipontos as HeliportRecord[]) ?? []));
  if (pins.length) {
    parts.push(`\n**Mapa:** ${pins.length} helipontos com coordenadas ROTAER — visualização OpenStreetMap abaixo.`);
  }
  const body = parts.join("\n\n");
  const conf = helis.length ? 0.88 : 0.7;
  const extra: Partial<RehResponse> = { map_pins: pins };
  if (pins.length === 1) {
    extra.map_lat = pins[0].lat as number;
    extra.map_lon = pins[0].lon as number;
    extra.map_label = pins[0].label as string;
  }
  return response(body, "SBRF", conf, extra);
}

export function tryOperationalFact(
  userText: string,
  retriever: RehKnowledgePort,
  lastTma: string | null,
): RehResponse | null {
  if (typeof userText !== "string") return null;
  const direct = answerSingleHeliport(userText, retriever, lastTma);
  if (direct) return direct;
  const fns = [
    answerLandingClearance,
    answerRunwayQuery,
    answerRadioFrequency,
    answerAerocopilotHeliports,
    answerRecifeInstallations,
  ];
  for (const fn of fns) {
    const out = (fn as typeof answerSingleHeliport)(userText, retriever, lastTma);
    if (out) return out;
  }
  return null;
}