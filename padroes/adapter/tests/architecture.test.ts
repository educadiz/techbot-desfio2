import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const DOMAIN_DIR = path.resolve(import.meta.dirname, "../src/domain");

const FORBIDDEN_IN_DOMAIN = [
  /from\s+["'].*\/adapters\//,
  /from\s+["']groq-sdk/,
  /from\s+["']openai/,
  /from\s+["'].*\/infrastructure\//,
  /from\s+["'].*\/rag\//,
  /from\s+["']node:fs/,
  /from\s+["'].*\/application\/(?!ports\/output)/,
];

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listTsFiles(full));
    else if (entry.name.endsWith(".ts")) out.push(full);
  }
  return out;
}

describe("fitness functions — domínio isolado", () => {
  it("domain/ não importa I/O, rag, adapters nem infrastructure", () => {
    const violations: string[] = [];
    for (const file of listTsFiles(DOMAIN_DIR)) {
      const content = fs.readFileSync(file, "utf-8");
      for (const rule of FORBIDDEN_IN_DOMAIN) {
        if (rule.test(content)) {
          violations.push(`${path.relative(DOMAIN_DIR, file)}: ${rule}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});