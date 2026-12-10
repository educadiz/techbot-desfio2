import {
  buildRagDocuments,
  loadCorredores,
  type RagDocument,
} from "../rag/knowledge.js";
import { TfidfIndex } from "../rag/tfidf.js";
import type {
  CorridorRecord,
  RehKnowledgePort,
  RetrievalHit,
} from "../ports/knowledgePort.js";

/**
 * Adaptador: JSON + TF-IDF local → contrato RehKnowledgePort.
 * Isola o motor de indexação concreta do domínio.
 */
export class JsonKnowledgeAdapter implements RehKnowledgePort {
  private readonly docs: RagDocument[];
  private readonly index: TfidfIndex;
  private readonly corredores: Map<string, CorridorRecord>;

  constructor() {
    this.docs = buildRagDocuments();
    this.index = new TfidfIndex(this.docs.map((d) => d.text));
    this.corredores = new Map();
    for (const c of loadCorredores()) {
      this.corredores.set(String(c.id), c as CorridorRecord);
    }
  }

  semanticSearch(query: string, topK = 3): RetrievalHit[] {
    const scores = this.index.similarity(query);
    const order = scores
      .map((score, idx) => ({ score, idx }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    return order.map(({ score, idx }) => {
      const d = this.docs[idx];
      return {
        docId: d.id,
        text: d.text,
        score,
        tma: d.tma,
      };
    });
  }

  contextBlock(hits: RetrievalHit[]): string {
    if (!hits.length) return "(Nenhum trecho recuperado da base REH.)";
    return hits
      .map((h) => `[${h.docId} score=${h.score.toFixed(2)}]\n${h.text}`)
      .join("\n---\n");
  }

  matchCorridorByAlias(text: string): CorridorRecord | null {
    const t = text.toLowerCase();
    for (const c of loadCorredores()) {
      const id = String(c.id).toLowerCase();
      const nome = String(c.nome_curto).toLowerCase();
      if (t.includes(id) || t.includes(nome)) return c as CorridorRecord;
      for (const alias of (c.aliases as string[] | undefined) ?? []) {
        if (t.includes(alias)) return c as CorridorRecord;
      }
    }
    return null;
  }

  detectTma(text: string): string | null {
    const t = text.toLowerCase();
    if (["sbsp", "congonhas", "são paulo", "sao paulo", "tma sp", "sp "].some((k) => t.includes(k))) {
      return "SBSP";
    }
    if (["sbrj", "santos dumont", "rio", "tma rj", "guanabara"].some((k) => t.includes(k))) {
      return "SBRJ";
    }
    if (["recife", "guararapes", "sbrf", "pernambuco"].some((k) => t.includes(k))) {
      return "SBRF";
    }
    const sbspMatch = t.match(/\bsbsp\w*\b/);
    if (sbspMatch && sbspMatch[0].toLowerCase().startsWith("sbsp")) return "SBSP";
    const rjMatch = t.match(/\b(sbrj|sbgr)\b/);
    if (rjMatch) return rjMatch[1].toUpperCase();
    return null;
  }

  getCorridorById(corridorId: string): CorridorRecord | null {
    return this.corredores.get(corridorId) ?? null;
  }
}