import fs from "node:fs";
import path from "node:path";

import { DATA_DIR } from "../../paths.js";

const AEROCOPILOT_FILE = "helipontos_nordeste_aerocopilot.json";

const NORDESTE_UF_NAMES: Record<string, string> = {
  ma: "Maranhão",
  pi: "Piauí",
  ce: "Ceará",
  rn: "Rio Grande do Norte",
  pb: "Paraíba",
  pe: "Pernambuco",
  al: "Alagoas",
  se: "Sergipe",
  ba: "Bahia",
};

const STATE_QUERY_ALIASES: Record<string, string> = {
  "rio grande do norte": "rn",
  maranhao: "ma",
  pernambuco: "pe",
  paraiba: "pb",
  alagoas: "al",
  sergipe: "se",
  piaui: "pi",
  ceara: "ce",
  bahia: "ba",
};

const AVIATION_ALIASES: Record<string, string[]> = {
  helicoptero: ["helicoptero", "helicóptero", "helo", "rotor", "hélico", "esquilo", "bell", "r44", "r66", "h125", "h130", "aw139"],
  jato: ["jato", "jet", "b737", "a320", "e190", "e195", "boeing", "airbus", "embraer", "linha aerea", "comercial"],
  turbohelice: ["turbohelice", "turboélice", "atr", "dash", "q400", "c208", "caravan"],
  asa_fixa: ["asa fixa", "monomotor", "bimotor", "cessna", "pipistrel", "aviao", "avião"],
};

const RECIFE_HINTS = ["recife", "pernambuco", "guararapes", "sbrf", "pe ", "aeroporto de recife"];
const HOSPITAL_HINTS = ["hospital", "hems", "medico", "médico", "samu", "uti"];

export type HeliportRecord = Record<string, unknown>;
export type AerodromeRecord = Record<string, unknown>;

function normalizeFacilityText(text: string): string {
  const normalized = text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  return normalized.replace(/[^\w\s]/g, " ").replace(/\s+/g, " ").trim();
}

export function loadRecifeBundle(): Record<string, unknown> {
  return JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "instalacoes_recife.json"), "utf-8"),
  );
}

export function loadAerocopilotHeliportsBundle(): Record<string, unknown> {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, AEROCOPILOT_FILE), "utf-8"));
}

export function loadAerocopilotHeliports(): HeliportRecord[] {
  return (loadAerocopilotHeliportsBundle().helipontos as HeliportRecord[]) ?? [];
}

export function isNordesteQuery(textLower: string): boolean {
  return normalizeFacilityText(textLower).includes("nordeste");
}

export function matchingNordesteUf(textLower: string): string | null {
  const normalized = normalizeFacilityText(textLower);
  const aliases = Object.entries(STATE_QUERY_ALIASES).sort((a, b) => b[0].length - a[0].length);
  for (const [alias, uf] of aliases) {
    if (normalized.includes(alias)) return uf;
  }
  for (const uf of Object.keys(NORDESTE_UF_NAMES)) {
    if (new RegExp(`\\b${uf}\\b`).test(normalized)) return uf;
  }
  return null;
}

export function isPernambucoQuery(textLower: string): boolean {
  return matchingNordesteUf(textLower) === "pe";
}

export function findAerocopilotHeliportInText(textLower: string): HeliportRecord | null {
  const normalizedQuery = normalizeFacilityText(textLower);
  for (const hp of loadAerocopilotHeliports()) {
    if (new RegExp(`\\b${String(hp.icao).toLowerCase()}\\b`).test(normalizedQuery)) {
      return hp;
    }
    const normalizedName = normalizeFacilityText(String(hp.nome));
    if (normalizedName && normalizedQuery.includes(normalizedName)) return hp;
  }
  return null;
}

export function matchingAerocopilotCity(textLower: string, uf?: string | null): string | null {
  const normalizedQuery = normalizeFacilityText(textLower);
  let heliports = loadAerocopilotHeliports();
  if (uf) {
    heliports = heliports.filter((hp) => String(hp.uf).toLowerCase() === uf.toLowerCase());
  }
  const cities = [...new Set(heliports.map((hp) => String(hp.cidade)))];
  cities.sort((a, b) => b.length - a.length);
  for (const city of cities) {
    if (normalizedQuery.includes(normalizeFacilityText(city))) return city;
  }
  return null;
}

export function matchingPernambucoCity(textLower: string): string | null {
  return matchingAerocopilotCity(textLower, "pe");
}

export function filterAerocopilotHeliports(city?: string | null, uf?: string | null): HeliportRecord[] {
  let heliports = loadAerocopilotHeliports();
  if (uf) {
    heliports = heliports.filter((hp) => String(hp.uf).toLowerCase() === uf.toLowerCase());
  }
  if (city == null) return heliports;
  const normalizedCity = normalizeFacilityText(city);
  return heliports.filter((hp) => normalizeFacilityText(String(hp.cidade)) === normalizedCity);
}

export function isRecifeQuery(textLower: string): boolean {
  return RECIFE_HINTS.some((h) => textLower.includes(h)) || /\b(sd|sn|sw|ss|sj)[a-z0-9]{2}\b/.test(textLower);
}

export function detectAircraftFilters(textLower: string): Set<string> {
  const found = new Set<string>();
  for (const [category, keys] of Object.entries(AVIATION_ALIASES)) {
    if (keys.some((k) => textLower.includes(k))) found.add(category);
  }
  if (
    textLower.includes("asa fixa") ||
    ["turbohelice", "turboélice", "jato"].some((k) => textLower.includes(k))
  ) {
    found.add("asa_fixa");
  }
  return found;
}

export function wantsHospitalOnly(textLower: string): boolean {
  return HOSPITAL_HINTS.some((h) => textLower.includes(h));
}

export function wantsHelipadList(textLower: string): boolean {
  if (!["heliponto", "helipontos", "heliporto"].some((k) => textLower.includes(k))) {
    return false;
  }
  const listMarkers = [
    "lista", "quais", "principais", "dados", "onde posso", "instalacoes", "instalações",
    "preciso", "mostre", "mostra", "liste", "listar", "pesquisar", "buscar",
  ];
  return listMarkers.some((k) => textLower.includes(k)) || textLower.includes("helipontos em");
}

function loadAerodromesFile(): AerodromeRecord[] {
  const raw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "aerodromos.json"), "utf-8")) as {
    aerodromos: AerodromeRecord[];
  };
  return raw.aerodromos;
}

function getSbrf(): AerodromeRecord | null {
  return loadAerodromesFile().find((ad) => ad.icao === "SBRF") ?? null;
}

function hpMatchesAircraft(hp: HeliportRecord, aircraftFilters: Set<string>): boolean {
  if (aircraftFilters.size === 0) return true;
  const cats = new Set((hp.categorias_aeronave as string[] | undefined) ?? ["helicoptero"]);
  for (const c of aircraftFilters) {
    if (cats.has(c)) return true;
  }
  return false;
}

export function findHeliportInText(textLower: string): HeliportRecord | null {
  const bundle = loadRecifeBundle();
  for (const hp of (bundle.helipontos as HeliportRecord[]) ?? []) {
    if (textLower.includes(String(hp.icao).toLowerCase())) return hp;
    for (const alias of (hp.aliases as string[] | undefined) ?? []) {
      if (textLower.includes(alias)) return hp;
    }
  }
  return null;
}

function usoSortKey(hp: HeliportRecord): [number, string] {
  const order: Record<string, number> = {
    hospitalar: 0,
    operacional_privado: 1,
    corporativo: 2,
    institucional: 3,
    eventos: 4,
    privado: 5,
  };
  return [order[String(hp.uso ?? "")] ?? 9, String(hp.icao ?? "")];
}

function rotaerSections(hp: HeliportRecord): string[] {
  const r = (hp.rotaer as Record<string, unknown>) ?? {};
  const lines: string[] = [];
  if (r.aisweb_url) lines.push(`- **AISWEB:** ${r.aisweb_url}`);

  const addSection = (title: string, key: string) => {
    const items = (r[key] as string[]) ?? [];
    if (items.length) {
      lines.push(`\n**${title}**`);
      items.forEach((item, i) => lines.push(`  ${i + 1}. ${item}`));
    }
  };

  const meta = [
    `- **CIAD:** ${hp.ciad ?? r.ciad ?? "—"}`,
    `- **ROTAER:** ${hp.rotaer_damdt ?? r.damdt ?? "—"}`,
    `- **Coordenadas:** ${hp.coordenadas ?? r.coordenadas ?? "—"}`,
    `- **Tipo:** ${r.tipo_instalacao_rotaer ?? "HELPN"} · **Utilização:** ${r.utilizacao ?? "—"}`,
    `- **Operação / luzes:** ${r.operacao_iluminacao ?? hp.classificacao_rotaer ?? "—"}`,
    `- **Elevação:** ${r.elevacao_texto ?? hp.elevacao_m_ft ?? "—"} (m=${r.elevacao_m ?? "—"} ft=${r.elevacao_ft ?? "—"})`,
    `- **Plataforma:** ${r.plataforma ?? hp.plataforma ?? "—"}`,
    `- **Peso máx:** ~${hp.peso_max_pouso_t ?? r.peso_max_pouso_t ?? "?"} t`,
    `- **FIR / ATC:** ${r.fir ?? "SBRE"} · ${r.jurisdicao_atc ?? "CINDACTA 3"}`,
  ].join("\n");
  lines.unshift(meta);
  if (r.combustivel_servicos) lines.push(`- **CMB/Serviços:** ${r.combustivel_servicos}`);
  if ((r.complemento as string[] | undefined)?.length) {
    lines.push("\n**Complemento (COMPL)**");
    (r.complemento as string[]).forEach((c, i) => lines.push(`  ${i + 1}. ${c}`));
  }
  if ((r.contatos as string[] | undefined)?.length) {
    lines.push(`- **Contatos:** ${(r.contatos as string[]).join("; ")}`);
  }
  addSection("Regulamentos — tráfego local", "regulamentos_trafego_local");
  addSection("Regulamentos locais de aeródromo", "regulamentos_locais_aerodromo");
  addSection("Procedimentos de voo", "procedimentos_voo");
  addSection("Informação adicional", "informacao_adicional");
  addSection("Dados geográficos / administrativos", "dados_geograficos_administrativos");
  if (
    !["regulamentos_trafego_local", "regulamentos_locais_aerodromo", "procedimentos_voo"].some(
      (k) => ((r[k] as string[]) ?? []).length > 0,
    ) &&
    (hp.regulamentos_locais as string[] | undefined)?.length
  ) {
    lines.push("\n**Regulamentos (resumo)**");
    (hp.regulamentos_locais as string[]).forEach((item, i) => lines.push(`  ${i + 1}. ${item}`));
  }
  return lines;
}

export function formatHeliportDetail(hp: HeliportRecord): string {
  const blocks = [
    `### ${hp.icao} — ${hp.nome}`,
    `_Uso didático: ${hp.uso ?? "—"}. Aeronaves: ${((hp.categorias_aeronave as string[]) ?? ["helicoptero"]).join(", ")}_`,
    rotaerSections(hp).join("\n"),
  ];
  if (hp.endereco_referencia) {
    blocks.push(`**Endereço (base):** ${hp.endereco_referencia}`);
  }
  return blocks.join("\n\n");
}

export function formatHeliportListMarkdown(helis: HeliportRecord[], title: string): string {
  const sorted = [...helis].sort((a, b) => {
    const ka = usoSortKey(a);
    const kb = usoSortKey(b);
    return ka[0] - kb[0] || ka[1].localeCompare(kb[1]);
  });
  const rows = [
    "| ICAO | Nome | Uso | Peso máx | Elevação |",
    "| --- | --- | --- | --- | --- |",
    ...sorted.map((h) => {
      const elev = String(h.elevacao_m_ft ?? "—").split("(")[0].trim();
      return `| **${h.icao}** | ${h.nome} | ${h.uso ?? "—"} | ${h.peso_max_pouso_t ?? "?"} t | ${elev} |`;
    }),
  ];
  return [
    `### ${title}`,
    "",
    rows.join("\n"),
    "",
    "*Hospitais e HEMS aparecem primeiro. Para ficha completa (coords, plataforma, regulamentos),",
    "pergunte pelo código — ex.: **SDEC** ou **Real Hospital Português**.*",
  ].join("\n");
}

function formatAerocopilotPistas(hp: HeliportRecord): string {
  const rows = (hp.pistas as Record<string, unknown>[]) ?? [];
  if (!rows.length) return "—";
  return rows
    .map((rw) => {
      const des = rw.designador ?? "?";
      const comp = rw.comprimento_m;
      const larg = rw.largura_m;
      let text = comp != null ? `${des}: ${comp} m` : String(des);
      if (larg) text += ` × ${larg} m`;
      if (rw.superficie) text += ` (${rw.superficie})`;
      return text;
    })
    .join("; ");
}

export function formatAerocopilotHeliportDetail(hp: HeliportRecord): string {
  const bundle = loadAerocopilotHeliportsBundle();
  const ac = (hp.aerocopilot as Record<string, unknown>) ?? {};
  const elevFt = hp.elevacao_ft;
  const elevM = hp.elevacao_m;
  let elevLine = elevFt != null ? `${elevFt} ft` : "—";
  if (elevM != null) elevLine += ` (${elevM} m)`;
  const trans = hp.transition_altitude_ft;
  let coords = "—";
  if (hp.latitude != null && hp.longitude != null) {
    coords = `\`${hp.latitude}, ${hp.longitude}\` (WGS84)`;
  }
  const lines = [
    `### ${hp.icao} — ${hp.nome}`,
    `- **Município/UF:** ${hp.cidade}/${hp.uf}`,
    `- **FIR:** ${hp.fir ?? "—"} · **Transição:** ${trans != null ? `${trans} ft` : "—"}`,
    `- **Elevação:** ${elevLine}`,
    `- **Coordenadas:** ${coords}`,
    `- **Plataforma(s):** ${formatAerocopilotPistas(hp)}`,
  ];
  if (hp.aisweb_url) lines.push(`- **AISWEB (ROTAER):** ${hp.aisweb_url}`);
  lines.push(`- **Ficha pública:** [AeroCopilot](${hp.url})`);
  if (ac.citation_source || ac.citation_date) {
    lines.push(
      `- **Citação DECEA na ficha:** ${ac.citation_source ?? "—"} (${ac.citation_date ?? "—"})`,
    );
  }
  const faq = (ac.faq as Record<string, string>[]) ?? [];
  if (faq.length) {
    lines.push("\n**Respostas públicas (FAQ AeroCopilot)**");
    for (const item of faq.slice(0, 4)) {
      lines.push(`- *${item.pergunta ?? ""}* — ${item.resposta ?? ""}`);
    }
  }
  lines.push(
    `\n_Snapshot ${bundle.regiao} em ${bundle.capturado_em} (${bundle.criterio_heliponto ?? "critério heliponto"}). ` +
      "Não confirma disponibilidade nem autorização de pouso — use NOTAM/AIP vigente._",
  );
  return lines.join("\n");
}

export function formatAerocopilotHeliportList(
  heliports: HeliportRecord[],
  title: string,
  scopeUrl?: string | null,
): string {
  const bundle = loadAerocopilotHeliportsBundle();
  const ufs = new Set(heliports.map((hp) => hp.uf));
  const showUf = ufs.size > 1;
  let rows: string[];
  if (showUf) {
    rows = [
      "| Código | Heliponto | UF | Município | Elevação | FIR |",
      "| --- | --- | --- | --- | ---: | --- |",
      ...[...heliports]
        .sort((a, b) =>
          `${a.uf}${a.cidade}${a.nome}`.localeCompare(`${b.uf}${b.cidade}${b.nome}`),
        )
        .map(
          (hp) =>
            `| [${hp.icao}](${hp.url}) | ${hp.nome} | ${hp.uf} | ${hp.cidade} | ${hp.elevacao_ft ?? "—"} ft | ${hp.fir ?? "—"} |`,
        ),
    ];
  } else {
    rows = [
      "| Código | Heliponto | Município | Elevação | FIR |",
      "| --- | --- | --- | ---: | --- |",
      ...[...heliports]
        .sort((a, b) => `${a.cidade}${a.nome}`.localeCompare(`${b.cidade}${b.nome}`))
        .map(
          (hp) =>
            `| [${hp.icao}](${hp.url}) | ${hp.nome} | ${hp.cidade} | ${hp.elevacao_ft ?? "—"} ft | ${hp.fir ?? "—"} |`,
        ),
    ];
  }
  const fonteUrl = scopeUrl ?? bundle.url_regiao ?? "";
  return [
    `### ${title} — ${heliports.length} registros`,
    "",
    rows.join("\n"),
    "",
    `_Fonte: [AeroCopilot — ${bundle.regiao}](${fonteUrl}). Snapshot de ${bundle.capturado_em}; fichas públicas com coordenadas, FIR e plataforma. Não confirma disponibilidade nem autorização de pouso — consulte fontes oficiais._`,
  ].join("\n");
}

export function filterRecifeInstallations(
  aircraftFilters: Set<string> = new Set(),
  hospitalOnly = false,
): Record<string, unknown>[] {
  const bundle = loadRecifeBundle();
  const fixedOnly =
    aircraftFilters.size > 0 &&
    [...aircraftFilters].every((c) => ["jato", "turbohelice", "asa_fixa"].includes(c));

  const out: Record<string, unknown>[] = [];
  const sbrf = getSbrf();
  if (sbrf && !hospitalOnly) {
    const sbrfCats = new Set((sbrf.categorias_aeronave as string[]) ?? []);
    if (
      aircraftFilters.size === 0 ||
      [...aircraftFilters].some((c) => sbrfCats.has(c))
    ) {
      if (
        fixedOnly ||
        aircraftFilters.size === 0 ||
        !(aircraftFilters.size === 1 && aircraftFilters.has("helicoptero"))
      ) {
        out.push({ ...sbrf, kind: "aerodromo" });
      } else if (aircraftFilters.has("helicoptero") && sbrfCats.has("helicoptero")) {
        out.push({ ...sbrf, kind: "aerodromo" });
      }
    }
  }
  if (fixedOnly) return out;

  for (const hp of (bundle.helipontos as HeliportRecord[]) ?? []) {
    if (hospitalOnly && hp.uso !== "hospitalar") continue;
    if (!hpMatchesAircraft(hp, aircraftFilters)) continue;
    out.push({ ...hp, kind: "heliponto" });
  }
  return out;
}

export function loadAerodromesForOps(): AerodromeRecord[] {
  return loadAerodromesFile();
}