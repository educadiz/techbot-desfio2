function stripAccents(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "");
}

function tokenize(text: string): string[] {
  const normalized = stripAccents(text.toLowerCase());
  const words = normalized.match(/[\p{L}\p{N}_]{2,}/gu) ?? [];
  const tokens: string[] = [];
  for (let i = 0; i < words.length; i++) {
    tokens.push(words[i]);
    if (i + 1 < words.length) {
      tokens.push(`${words[i]} ${words[i + 1]}`);
    }
  }
  return tokens;
}

export class TfidfIndex {
  private readonly vocab = new Map<string, number>();
  private readonly docFreq = new Map<number, number>();
  private readonly vectors: Map<number, Map<number, number>> = new Map();
  private readonly docCount: number;

  constructor(private readonly documents: string[]) {
    this.docCount = documents.length;
    const docTokens = documents.map((d) => tokenize(d));

    for (const tokens of docTokens) {
      const seen = new Set<number>();
      for (const tok of tokens) {
        if (!this.vocab.has(tok)) {
          this.vocab.set(tok, this.vocab.size);
        }
        const idx = this.vocab.get(tok)!;
        if (!seen.has(idx)) {
          this.docFreq.set(idx, (this.docFreq.get(idx) ?? 0) + 1);
          seen.add(idx);
        }
      }
    }

    for (let docIdx = 0; docIdx < docTokens.length; docIdx++) {
      const tf = new Map<number, number>();
      for (const tok of docTokens[docIdx]) {
        const idx = this.vocab.get(tok)!;
        tf.set(idx, (tf.get(idx) ?? 0) + 1);
      }
      const vec = new Map<number, number>();
      let normSq = 0;
      for (const [idx, count] of tf) {
        const idf = Math.log((1 + this.docCount) / (1 + (this.docFreq.get(idx) ?? 0))) + 1;
        const weight = count * idf;
        vec.set(idx, weight);
        normSq += weight * weight;
      }
      const norm = Math.sqrt(normSq) || 1;
      for (const [idx, w] of vec) {
        vec.set(idx, w / norm);
      }
      this.vectors.set(docIdx, vec);
    }
  }

  similarity(query: string): number[] {
    const tokens = tokenize(query);
    const tf = new Map<number, number>();
    for (const tok of tokens) {
      const idx = this.vocab.get(tok);
      if (idx !== undefined) {
        tf.set(idx, (tf.get(idx) ?? 0) + 1);
      }
    }
    const qVec = new Map<number, number>();
    let normSq = 0;
    for (const [idx, count] of tf) {
      const idf = Math.log((1 + this.docCount) / (1 + (this.docFreq.get(idx) ?? 0))) + 1;
      const weight = count * idf;
      qVec.set(idx, weight);
      normSq += weight * weight;
    }
    const qNorm = Math.sqrt(normSq) || 1;
    for (const [idx, w] of qVec) {
      qVec.set(idx, w / qNorm);
    }

    const scores: number[] = [];
    for (let i = 0; i < this.docCount; i++) {
      const dVec = this.vectors.get(i)!;
      let dot = 0;
      for (const [idx, qw] of qVec) {
        const dw = dVec.get(idx);
        if (dw !== undefined) dot += qw * dw;
      }
      scores.push(dot);
    }
    return scores;
  }
}