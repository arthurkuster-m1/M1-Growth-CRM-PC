import { beforeEach, describe, expect, it, vi } from "vitest";

const post = vi.fn();
vi.mock("@/lib/api/client", () => ({ apiClient: { post: (...a: unknown[]) => post(...a) } }));

import { criarNegocio } from "./criar-negocio";

describe("criar o negócio sozinho", () => {
  beforeEach(() => post.mockReset());

  it("com a etapa escolhida, nasce nela", async () => {
    post.mockResolvedValue({ data: { id: "n1" } });
    const id = await criarNegocio({
      contactId: "c1",
      nome: "Ana Teste",
      responsavelId: "u1",
      etapa: { id: "e1", funilId: "f1" },
    });
    expect(id).toBe("n1");
    expect(post).toHaveBeenCalledWith("/api/v1/leads", {
      pipeline_id: "f1",
      stage_id: "e1",
      title: "Ana Teste",
      contact_id: "c1",
      owner_user_id: "u1",
    });
  });

  it("sem etapa, o servidor escolhe a primeira do funil", async () => {
    post.mockResolvedValue({ data: { venda: { id: "n2" } } });
    expect(await criarNegocio({ contactId: "c1", nome: "A", funilId: "f2" })).toBe("n2");
    expect(post).toHaveBeenCalledWith("/api/v1/vendas", { contact_id: "c1", pipeline_id: "f2" });
  });

  it("nome curto demais não trava a criação", async () => {
    post.mockResolvedValue({ data: { id: "n3" } });
    await criarNegocio({ contactId: "c1", nome: "A", etapa: { id: "e1", funilId: "f1" } });
    expect(post.mock.calls[0]![1]).toMatchObject({ title: "Novo negócio" });
  });
});
