import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  CONFIG_PADRAO_DA_PROSPECCAO,
  TIPOS_DE_PROSPECCAO,
  carregarConfigDaProspeccao,
  salvarConfigDaProspeccao,
  resultadosAtivosDaConfig,
  resultadosPadraoDoTipo,
} from "./config-de-prospeccao";

describe("resultados da prospecção", () => {
  it("WhatsApp não traz Caixa postal nem Não atendeu", () => {
    const rotulos = resultadosPadraoDoTipo("whatsapp").map((r) => r.rotulo);
    expect(rotulos).not.toContain("Caixa postal");
    expect(rotulos).not.toContain("Não atendeu");
  });
  it("só os ativos e com nome entram, na ordem dos atalhos", () => {
    const c = {
      ...CONFIG_PADRAO_DA_PROSPECCAO,
      tipo: "whatsapp" as const,
      resultadosPorTipo: {
        ...CONFIG_PADRAO_DA_PROSPECCAO.resultadosPorTipo,
        whatsapp: [
          { id: "a", rotulo: "Visualizou", ativo: true },
          { id: "b", rotulo: "Oculto", ativo: false },
          { id: "c", rotulo: " ", ativo: true },
          { id: "d", rotulo: "Marcou call", ativo: true },
        ],
      },
    };
    expect(resultadosAtivosDaConfig(c).map((r) => r.rotulo)).toEqual(["Visualizou", "Marcou call"]);
  });
});

import { prioridadeDaFila } from "@/lib/leads/resultados-rapidos";

describe("fila Ligar hoje com a cadência", () => {
  const lead = {
    status: "open",
    proxima_acao_em: null,
    ultima_atividade: new Date().toISOString(),
    criado_em: new Date().toISOString(),
  };
  it("passo da cadência de hoje entra na fila e na frente de quem só tem ação vencida", () => {
    const agora = Date.now();
    const doDia = prioridadeDaFila(lead, "2026-10-28", agora, undefined, 0);
    const vencida = prioridadeDaFila(
      { ...lead, proxima_acao_em: "2026-10-20" },
      "2026-10-28",
      agora,
      undefined,
      null,
    );
    expect(doDia).not.toBeNull();
    expect(vencida).not.toBeNull();
    expect(doDia!).toBeLessThan(vencida!);
  });
  it("desligada nas configurações, a cadência não entra", () => {
    const fila = { ...CONFIG_PADRAO_DA_PROSPECCAO.fila, cadencia: false };
    expect(prioridadeDaFila(lead, "2026-10-28", Date.now(), fila, 0)).toBeNull();
  });
});

describe("Fazer agendamento na prospecção", () => {
  let guardado: string | null = null;
  beforeEach(() => {
    guardado = null;
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => guardado,
        setItem: (_k: string, v: string) => {
          guardado = v;
        },
      },
    });
  });
  const rotulos = () =>
    carregarConfigDaProspeccao().resultadosPorTipo.ligacao.map((r) => r.rotulo);

  it("é um dos resultados de todos os tipos", () => {
    for (const tipo of TIPOS_DE_PROSPECCAO)
      expect(resultadosPadraoDoTipo(tipo).filter((r) => r.agenda)).toHaveLength(1);
  });
  it("quem já tinha a lista guardada ganha o botão, sem perder a ordem dele", () => {
    guardado = JSON.stringify({
      resultadosPorTipo: {
        ligacao: [
          { id: "decisor", rotulo: "Decisor", ativo: true },
          { id: "retornar", rotulo: "Retorno", ativo: true },
        ],
      },
    });
    expect(rotulos()).toEqual(["Decisor", "Fazer agendamento", "Retorno"]);
  });
  it("quem apagou o botão depois fica sem ele", () => {
    const c = carregarConfigDaProspeccao();
    salvarConfigDaProspeccao({
      ...c,
      resultadosPorTipo: {
        ...c.resultadosPorTipo,
        ligacao: c.resultadosPorTipo.ligacao.filter((r) => !r.agenda),
      },
    });
    expect(rotulos()).not.toContain("Fazer agendamento");
  });
});
