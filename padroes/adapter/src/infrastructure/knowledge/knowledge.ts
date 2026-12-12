import fs from "node:fs";
import path from "node:path";

import { DATA_DIR } from "../../paths.js";
import {
  loadAerocopilotHeliports,
  loadRecifeBundle,
  type HeliportRecord,
} from "./facilities.js";

export interface RagDocument {
  id: string;
  text: string;
  tma: string;
}

export const CORREDOR_MENU: Record<string, string[]> = {
  SBSP: ["REH-SP-VISUAL-NORTE", "REH-SP-VISUAL-SUL"],
  SBRJ: ["REH-RJ-GUANABARA", "REH-RJ-LITORAL"],
};

export function loadCorredores(): Record<string, unknown>[] {
  const raw = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "corredores.json"), "utf-8"),
  ) as { corredores: Record<string, unknown>[] };
  return raw.corredores;
}

function loadRegulamentoText(): string {
  return fs.readFileSync(path.join(DATA_DIR, "regulamentacao_reh.md"), "utf-8");
}

function loadAerodromes(): Record<string, unknown>[] {
  const raw = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "aerodromos.json"), "utf-8"),
  ) as { aerodromos: Record<string, unknown>[] };
  return raw.aerodromos;
}

function loadAerodromesMarkdown(): string {
  return fs.readFileSync(path.join(DATA_DIR, "aerodromos_operacionais.md"), "utf-8");
}

export function buildRagDocuments(): RagDocument[] {
  const docs: RagDocument[] = [];

  for (const c of loadCorredores()) {
    const body = [
      `Corredor ${c.id} (${c.nome_curto}) TMA ${c.tma}.`,
      `Altitudes ${c.altitude_min_ft}-${c.altitude_max_ft} ft,`,
      `padrão ${c.altitude_autorizada_padrao_ft} ft.`,
      `Pontos: ${(c.pontos_notificacao as string[]).join(", ")}.`,
      `Meteorologia: ${c.restricoes_meteorologicas}.`,
      `${c.notas_operacionais}`,
    ].join(" ");
    docs.push({ id: String(c.id), text: body, tma: String(c.tma) });
  }

  for (const ad of loadAerodromes()) {
    const pistas = (ad.pistas as Record<string, string>[]).map(
      (p) => `${p.designador} (${p.papel}, ${p.dimensoes_m})`,
    );
    const radios = (ad.radios_mhz as Record<string, string>[]).map(
      (r) => `${r.servico} ${r.mhz} MHz (${r.indicativo})`,
    );
    const cats = (ad.categorias_aeronave as string[] | undefined)?.join(", ") ?? "asa_fixa, helicoptero";
    const body = [
      `Aeródromo ${ad.icao} — ${ad.nome}. ${ad.alerta_icao}`,
      `Categorias aeronave: ${cats}. Pistas: ${pistas.join("; ")}.`,
      `Pista em uso: ${ad.pista_em_uso}. Rádios: ${radios.join("; ")}.`,
      `Pouso: ${ad.pouso_permissao}`,
    ].join(" ");
    docs.push({
      id: `AD-${ad.icao}`,
      text: body,
      tma: String(ad.tma_reh),
    });
  }

  const recife = loadRecifeBundle();
  for (const hp of (recife.helipontos as HeliportRecord[]) ?? []) {
    const r = (hp.rotaer as Record<string, unknown>) ?? {};
    const regChunks: string[] = [];
    for (const key of [
      "regulamentos_trafego_local",
      "regulamentos_locais_aerodromo",
      "procedimentos_voo",
      "informacao_adicional",
      "dados_geograficos_administrativos",
    ]) {
      regChunks.push(...((r[key] as string[]) ?? []));
    }
    const regs =
      regChunks.length > 0
        ? regChunks.slice(0, 8).join("; ")
        : ((hp.regulamentos_locais as string[]) ?? []).join("; ");
    const body = [
      `Heliponto ${hp.icao} — ${hp.nome}, ${hp.cidade}/${hp.uf}.`,
      `CIAD ${hp.ciad ?? r.ciad ?? ""} ${hp.rotaer_damdt ?? r.damdt ?? ""}.`,
      `Coords ${hp.coordenadas ?? r.coordenadas ?? ""}.`,
      `HELPN ${r.utilizacao ?? "PRIV"} ${r.operacao_iluminacao ?? hp.classificacao_rotaer ?? ""}.`,
      `Elev ${r.elevacao_texto ?? hp.elevacao_m_ft ?? ""}.`,
      `Plataforma: ${r.plataforma ?? hp.plataforma ?? ""}.`,
      `CMB ${r.combustivel_servicos ?? ""}.`,
      `Peso máx ~${hp.peso_max_pouso_t ?? r.peso_max_pouso_t ?? "?"}t.`,
      `Uso indexado: ${hp.uso ?? "n/d"}.`,
      `Texto ROTAER: ${regs}`,
    ].join(" ");
    docs.push({ id: `HP-${hp.icao}`, text: body, tma: "SBRF" });
  }

  for (const hp of loadAerocopilotHeliports()) {
    const pistas = (hp.pistas as Record<string, unknown>[]) ?? [];
    const plataforma =
      pistas
        .filter((p) => p.comprimento_m != null)
        .map((p) => `${String(p.designador ?? "?")}: ${p.comprimento_m}m`)
        .join("; ") || "n/d";
    docs.push({
      id: `AC-HP-${hp.icao}`,
      text: [
        `Heliponto ${hp.icao} — ${hp.nome},`,
        `${hp.cidade}/${hp.uf}, Nordeste.`,
        `Elevação: ${hp.elevacao_ft} ft. FIR ${hp.fir}.`,
        `Plataforma: ${plataforma}.`,
        `Coordenadas WGS84: ${hp.latitude}, ${hp.longitude}.`,
        `AISWEB: ${hp.aisweb_url ?? ""}.`,
        "Fonte: AeroCopilot snapshot Nordeste.",
      ].join(" "),
      tma: String(hp.uf ?? "NORDESTE"),
    });
  }

  for (const block of loadAerodromesMarkdown().split("\n\n")) {
    const trimmed = block.trim();
    if (trimmed.length > 40) {
      docs.push({ id: `AD-MD-${docs.length}`, text: trimmed, tma: "GERAL" });
    }
  }

  for (const [i, block] of loadRegulamentoText().split("\n\n").entries()) {
    const trimmed = block.trim();
    if (trimmed.length > 40) {
      docs.push({ id: `REG-${i}`, text: trimmed, tma: "GERAL" });
    }
  }

  return docs;
}