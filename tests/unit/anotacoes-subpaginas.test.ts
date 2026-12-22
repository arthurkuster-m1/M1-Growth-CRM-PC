import { describe, expect, it, vi } from "vitest";

import type { ResumoDaNota } from "@/lib/anotacoes/paginas";
import { acoesDasSubpaginas } from "@/lib/anotacoes/subpaginas";

const nota = (id: string, position: number): ResumoDaNota => ({
  id,
  parent_id: "mae",
  title: id,
  icon: null,
  position,
  visible_to_client: false,
  kind: null,
  tags: [],
  deleted_at: null,
  updated_at: "2026-12-22T00:00:00Z",
});

describe("ações das subpáginas no editor", () => {
  const arvore = {
    notas: [nota("a", 1), nota("b", 2), nota("c", 3)],
    criar: vi.fn(async () => nota("nova", 4)),
    mudar: vi.fn(async () => true),
    restaurar: vi.fn(async () => true),
  };
  const acoes = acoesDasSubpaginas(arvore, "mae", vi.fn(), vi.fn());

  it("cria a subpágina dentro da página aberta", async () => {
    expect(await acoes.aoCriarSubpagina()).toBe("nova");
    expect(arvore.criar).toHaveBeenCalledWith("mae");
  });

  it("mudar a ordem dos cartões grava só quem mudou de lugar", () => {
    acoes.aoReordenarSubpaginas(["b", "a", "c"]);
    expect(arvore.mudar.mock.calls).toEqual([
      ["b", { position: 1 }],
      ["a", { position: 2 }],
    ]);
  });

  it("um cartão colado aqui traz a subpágina para dentro desta página", () => {
    acoes.aoAdotarSubpagina("c");
    expect(arvore.mudar).toHaveBeenLastCalledWith("c", { parent_id: "mae" });
  });
});
