export interface RetrievalHit {
  docId: string;
  text: string;
  score: number;
  tma: string;
}

export interface CorridorRecord {
  id: string;
  nome_curto: string;
  tma: string;
  altitude_min_ft: number;
  altitude_max_ft: number;
  altitude_autorizada_padrao_ft: number;
  pontos_notificacao: string[];
  restricoes_meteorologicas: string;
  notas_operacionais: string;
  aliases?: string[];
  [key: string]: unknown;
}

export interface RehKnowledgePort {
  semanticSearch(query: string, topK?: number): RetrievalHit[];
  contextBlock(hits: RetrievalHit[]): string;
  matchCorridorByAlias(text: string): CorridorRecord | null;
  detectTma(text: string): string | null;
  getCorridorById(corridorId: string): CorridorRecord | null;
}