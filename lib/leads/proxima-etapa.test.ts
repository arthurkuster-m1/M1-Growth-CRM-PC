import { describe, expect, it } from "vitest";

import { etapaDoResultado, proximaEtapa, type EtapaDoCaminho } from "./proxima-etapa";

const e = (id: string, position: number, extra: Partial<EtapaDoCaminho> = {}): EtapaDoCaminho => ({
  id,
  name: id,
  pipeline_id: "f1",
  position,
  ...extra,
});
const funil = [
  e("Fechado", 4, { is_won: true }),
  e("Novo", 1),
  e("Desqualificado", 2, { qualification: "disqualified" }),
  e("Em contato", 3),
  e("Perdido", 5, { is_lost: true }),
  e("Outro funil", 2, { pipeline_id: "f2" }),
];

describe("proximaEtapa", () => {
  it("anda pela ordem do funil, pulando desqualificação e perda", () => {
    expect(proximaEtapa(funil, "Novo")?.id).toBe("Em contato");
    expect(proximaEtapa(funil, "Em contato")?.id).toBe("Fechado");
  });
  it("não há próxima depois do ganho, da perda ou de uma etapa desconhecida", () => {
    expect(proximaEtapa(funil, "Fechado")).toBeNull();
    expect(proximaEtapa(funil, "Perdido")).toBeNull();
    expect(proximaEtapa(funil, "x")).toBeNull();
  });
});

describe("etapaDoResultado", () => {
  const etapas = [
    { id: "a", nome: "Abordagem" },
    { id: "b", nome: "Em Contato" },
  ];
  it("a etapa escolhida vale pelo id, mesmo renomeada", () => {
    expect(etapaDoResultado({ ids: ["a"], nomes: ["Em contato"] }, etapas)?.id).toBe("a");
  });
  it("sem o id neste funil, vale o nome (sem acento nem caixa), na ordem de preferência", () => {
    expect(etapaDoResultado({ ids: ["z"], nomes: ["em contato", "Abordagem"] }, etapas)?.id).toBe(
      "b",
    );
  });
  it("funil sem a etapa não muda nada", () => {
    expect(etapaDoResultado({ ids: [], nomes: ["Qualificado"] }, etapas)).toBeNull();
    expect(etapaDoResultado(undefined, etapas)).toBeNull();
  });
});
