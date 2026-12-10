/**
 * Complexidade ciclomática (McCabe) de funções/métodos TypeScript.
 * CC = 1 + (if, ?:, for, for-in, for-of, while, do, case, catch, &&, ||, ??)
 * Uso: npx tsx scripts/complexidade.ts <arquivo.ts> [...]
 */
import fs from "node:fs";
import ts from "typescript";

export interface FunctionCC {
  arquivo: string;
  nome: string;
  cc: number;
}

function decisionPoints(node: ts.Node): number {
  let n = 0;
  const visit = (child: ts.Node): void => {
    // funções aninhadas são medidas separadamente
    if (child !== node && ts.isFunctionLike(child)) return;
    switch (child.kind) {
      case ts.SyntaxKind.IfStatement:
      case ts.SyntaxKind.ConditionalExpression:
      case ts.SyntaxKind.ForStatement:
      case ts.SyntaxKind.ForInStatement:
      case ts.SyntaxKind.ForOfStatement:
      case ts.SyntaxKind.WhileStatement:
      case ts.SyntaxKind.DoStatement:
      case ts.SyntaxKind.CaseClause:
      case ts.SyntaxKind.CatchClause:
        n += 1;
        break;
      case ts.SyntaxKind.BinaryExpression: {
        const op = (child as ts.BinaryExpression).operatorToken.kind;
        if (
          op === ts.SyntaxKind.AmpersandAmpersandToken ||
          op === ts.SyntaxKind.BarBarToken ||
          op === ts.SyntaxKind.QuestionQuestionToken
        )
          n += 1;
        break;
      }
    }
    ts.forEachChild(child, visit);
  };
  visit(node);
  return n;
}

function functionName(node: ts.Node): string | null {
  if (ts.isMethodDeclaration(node) || ts.isFunctionDeclaration(node)) {
    const cls = ts.isClassDeclaration(node.parent) && node.parent.name ? node.parent.name.text + "." : "";
    return node.name ? cls + node.name.getText() : null;
  }
  if ((ts.isArrowFunction(node) || ts.isFunctionExpression(node)) && ts.isVariableDeclaration(node.parent)) {
    return node.parent.name.getText();
  }
  return null;
}

export function measureFile(file: string): FunctionCC[] {
  const src = ts.createSourceFile(file, fs.readFileSync(file, "utf-8"), ts.ScriptTarget.ES2022, true);
  const out: FunctionCC[] = [];
  const visit = (node: ts.Node): void => {
    const nome = functionName(node);
    if (nome) out.push({ arquivo: file, nome, cc: 1 + decisionPoints(node) });
    ts.forEachChild(node, visit);
  };
  visit(src);
  return out;
}

if (process.argv[1]?.endsWith("complexidade.ts")) {
  for (const file of process.argv.slice(2)) {
    for (const f of measureFile(file)) console.log(`${f.cc}\t${f.nome}\t${f.arquivo}`);
  }
}
