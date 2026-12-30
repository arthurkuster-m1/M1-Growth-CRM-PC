import { expect, it, vi } from "vitest";

const banco = vi.hoisted(() => ({ linhas: [] as { id: string; texto: string }[] }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        like: () => ({ order: async () => ({ data: banco.linhas, error: null }) }),
      }),
    }),
  }),
}));

import { LICOES, textoDe } from "./metodos";
import { lerLicoesEditadas } from "./metodos-guardados";
import { TECNICAS, idDeTecnicaNova, tecnicasEmVigor, textoDaTecnica } from "./tecnicas";

it("separa lição, técnica editada e técnica criada; o que não vale fica de fora", async () => {
  const id = idDeTecnicaNova("00000000-0000-4000-8000-000000000001");
  const nova = { ...textoDaTecnica(TECNICAS[0]!), nome: "Minha", momento: "preco" as const };
  banco.linhas = [
    { id: LICOES[0]!.id, texto: JSON.stringify(textoDe(LICOES[0]!)) },
    { id: TECNICAS[0]!.id, texto: JSON.stringify(textoDaTecnica(TECNICAS[0]!)) },
    { id, texto: JSON.stringify(nova) },
    { id: id.replace(/1$/, "2"), texto: "{}" },
    { id: "vendas-licao-que-saiu", texto: JSON.stringify(textoDe(LICOES[0]!)) },
  ];
  const r = await lerLicoesEditadas();
  expect(Object.keys(r.editadas)).toEqual([LICOES[0]!.id]);
  expect(Object.keys(r.tecnicasEditadas)).toEqual([TECNICAS[0]!.id]);
  expect(r.tecnicasNovas).toEqual([{ id, ...nova }]);
  // Entra junto das outras do mesmo momento, por último.
  const doPreco = tecnicasEmVigor({}, r.tecnicasNovas).filter((t) => t.momento === "preco");
  expect(doPreco.at(-1)!.id).toBe(id);
  expect(tecnicasEmVigor({}, r.tecnicasNovas)).toHaveLength(TECNICAS.length + 1);
});
