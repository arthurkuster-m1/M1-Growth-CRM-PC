import { readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { MIGRATIONS_DO_GUIA, resumirPorMigration } from "./verificar-migrations";

describe("verificar as migrations do Guia", () => {
  it("cobre as do Guia e cada número existe em supabase/migrations", () => {
    const numeros = [...new Set(MIGRATIONS_DO_GUIA.map((i) => i.migration))].sort();
    expect(numeros).toEqual([
      "0708",
      "0709",
      "0710",
      "0711",
      "0712",
      "0713",
      "0714",
      "0715",
      "0716",
      "0717",
      "0718",
      "0737",
      "0739",
    ]);
    const arquivos = readdirSync(path.join(process.cwd(), "supabase", "migrations"));
    for (const n of numeros) {
      expect(
        arquivos.some((a) => a.includes(`_${n}_`)),
        n,
      ).toBe(true);
    }
  });

  it("só conta como aplicada se TODOS os itens existem, e diz o que falta", () => {
    const r = resumirPorMigration([
      { migration: "0708", titulo: "a", tabela: "t1", existe: true },
      { migration: "0708", titulo: "a", tabela: "t2", existe: true },
      { migration: "0714", titulo: "b", tabela: "t3", coluna: "c", existe: false },
      { migration: "0714", titulo: "b", tabela: "t4", coluna: "d", existe: true },
    ]);
    expect(r).toEqual([
      { migration: "0708", titulo: "a", aplicada: true, faltando: [] },
      { migration: "0714", titulo: "b", aplicada: false, faltando: ["t3.c"] },
    ]);
  });
});
