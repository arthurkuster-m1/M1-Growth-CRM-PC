import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * O worker roda com `tsx`, fora do Next, e `server-only` só existe dentro do Next (não é
 * dependência). Um único arquivo com esse import no caminho do worker derruba o processo na
 * partida ("Cannot find module 'server-only'"). Aconteceu na VPS em 22/12/2026. Os outros testes
 * não pegam porque o `vitest.config.ts` aponta `server-only` para um módulo vazio.
 */
const RAIZ = process.cwd();

function resolver(de: string, alvo: string): string | null {
  const base = alvo.startsWith("@/")
    ? join(RAIZ, alvo.slice(2))
    : alvo.startsWith(".")
      ? resolve(dirname(de), alvo)
      : null;
  if (!base) return null;
  const tentativas = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    join(base, "index.ts"),
    join(base, "index.tsx"),
  ];
  return tentativas.find((c) => existsSync(c) && statSync(c).isFile()) ?? null;
}

/** O que o arquivo carrega de verdade: `import type` some na execução e fica de fora. */
function importados(arquivo: string): string[] {
  const fonte = ts.createSourceFile(
    arquivo,
    readFileSync(arquivo, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const alvos: string[] = [];
  const visitar = (no: ts.Node) => {
    if (ts.isImportDeclaration(no) && !no.importClause?.isTypeOnly) {
      alvos.push((no.moduleSpecifier as ts.StringLiteral).text);
    } else if (ts.isExportDeclaration(no) && !no.isTypeOnly && no.moduleSpecifier) {
      alvos.push((no.moduleSpecifier as ts.StringLiteral).text);
    } else if (ts.isCallExpression(no) && no.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const [primeiro] = no.arguments;
      if (primeiro && ts.isStringLiteralLike(primeiro)) alvos.push(primeiro.text);
    }
    ts.forEachChild(no, visitar);
  };
  visitar(fonte);
  return alvos;
}

describe("o worker sobe fora do Next", () => {
  it("nenhum arquivo que ele carrega importa server-only", () => {
    const entrada = join(RAIZ, "workers", "agent-worker", "main.ts");
    const vistos = new Set([entrada]);
    const culpados: string[] = [];
    for (const arquivo of vistos) {
      for (const alvo of importados(arquivo)) {
        if (alvo === "server-only") culpados.push(arquivo.slice(RAIZ.length + 1));
        const proximo = resolver(arquivo, alvo);
        if (proximo) vistos.add(proximo);
      }
    }
    expect(vistos.size, "o caminhador não andou pelo grafo").toBeGreaterThan(200);
    expect(culpados).toEqual([]);
  });
});
