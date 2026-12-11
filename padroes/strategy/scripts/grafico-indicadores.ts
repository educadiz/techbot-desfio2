import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

import type { IndexValues } from "./avaliacao.js";

const indexSchema = z.object({
  performance: z.number().int().min(0).max(100),
  seguranca: z.number().int().min(0).max(100),
  controleResposta: z.number().int().min(0).max(100),
  manutenibilidade: z.number().int().min(0).max(100),
  observabilidade: z.number().int().min(0).max(100),
});

export type ChartIndices = { python: IndexValues; typescript: IndexValues };

export function renderIndicatorChart(indices: ChartIndices): string {
  const data = z.object({ python: indexSchema, typescript: indexSchema }).parse(indices);
  const groups = [
    { key: "performance", label: "Desempenho", sub: "mediana relativa" },
    { key: "seguranca", label: "Segurança", sub: "casos locais" },
    { key: "controleResposta", label: "Controle de resposta", sub: "casos locais" },
    { key: "manutenibilidade", label: "Manutenibilidade", sub: "complexidade do método" },
    { key: "observabilidade", label: "Observabilidade", sub: "nomes de eventos" },
  ] as const;
  const bars = groups.map((group, i) => {
    const center = 140 + i * 165;
    const draw = (value: number, x: number, color: string) => {
      const height = value * 2.45;
      const y = 375 - height;
      return `<rect x="${x}" y="${y}" width="34" height="${height}" fill="${color}" rx="3"/>
      <text x="${x + 17}" y="${y - 9}" text-anchor="middle" font-size="12" fill="${color}">${value}</text>`;
    };
    return `${draw(data.python[group.key], center - 38, "#94a3b8")}
    ${draw(data.typescript[group.key], center + 4, "#0d9488")}
    <text x="${center}" y="399" text-anchor="middle" font-size="12" fill="#334155">${group.label}</text>
    <text x="${center}" y="416" text-anchor="middle" font-size="10" fill="#64748b">${group.sub}</text>`;
  }).join("\n    ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="920" height="520" viewBox="0 0 920 520" role="img" aria-labelledby="title desc">
  <title id="title">TechBot REH: melhoria Python e Strategy</title>
  <desc id="desc">Indicadores didáticos de 0 a 100 calculados a partir de medições locais e verificações de código; não representam garantias de qualidade.</desc>
  <rect width="100%" height="100%" fill="#f8fafc"/>
  <g font-family="Segoe UI, system-ui, sans-serif" fill="#0f172a">
    <text x="460" y="40" text-anchor="middle" font-size="21" font-weight="600">TECHBOT-REH — melhoria Python × Strategy</text>
    <text x="460" y="64" text-anchor="middle" font-size="13" fill="#64748b">Indicadores didáticos de 0 a 100; LLM desligada</text>
    <rect x="300" y="83" width="14" height="14" fill="#94a3b8" rx="2"/>
    <text x="322" y="95" font-size="13">Melhoria Python</text>
    <rect x="520" y="83" width="14" height="14" fill="#0d9488" rx="2"/>
    <text x="542" y="95" font-size="13">Strategy (TS)</text>
    <line x1="50" y1="375" x2="870" y2="375" stroke="#cbd5e1"/>
    ${bars}
    <text x="460" y="453" text-anchor="middle" font-size="11" fill="#64748b">Testes e indicadores limitados; 100 não significa segurança ou precisão garantida.</text>
    <text x="460" y="472" text-anchor="middle" font-size="11" fill="#64748b">Complexidade não mede toda a manutenção; nomes de eventos não medem toda a observabilidade.</text>
    <text x="460" y="491" text-anchor="middle" font-size="11" fill="#64748b">Fonte e metodologia: docs/comparativo-metricas.json e README</text>
  </g>
</svg>\n`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const docs = path.join(root, "docs");
  const data = z.object({ indicesGrafico: z.object({ python: indexSchema, typescript: indexSchema }) })
    .parse(JSON.parse(fs.readFileSync(path.join(docs, "comparativo-metricas.json"), "utf8")));
  fs.writeFileSync(path.join(docs, "indicadores-strategy.svg"), renderIndicatorChart(data.indicesGrafico));
  console.log("Gráfico de indicadores gerado.");
}
