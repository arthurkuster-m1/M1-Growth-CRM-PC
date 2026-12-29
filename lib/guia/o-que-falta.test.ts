import { describe, expect, it } from "vitest";

import { chaveDeSubpagina, lerChaveDePagina } from "@/lib/marketing/modulos";

import { passoPorId } from "./catalogo";
import { diagnosticar } from "./diagnostico";
import { montarDossie, type DadosDoDossie } from "./dossie";
import { oQueFalta, PAGINAS_DA_ESTRATEGIA, type TrilhaParaDossie } from "./o-que-falta";
import { sinaisVazios } from "./sinais-de-teste";

const AGORA = new Date("2026-12-24T12:00:00Z");
const diagnostico = (comPerfil = true) =>
  diagnosticar({
    perfil: comPerfil ? { nicho: "clinica", modelos: ["agendamento"], jaTemOferta: false } : null,
    sinais: sinaisVazios(),
    agora: AGORA,
  });
const trilha: TrilhaParaDossie = {
  respostas: { C6: { valor: "comecando" }, G6: { valor: 500 } },
  feitas: [],
  tarefas: {},
  motores: [],
};

describe("o que falta", () => {
  it("cada página da lista existe na Estratégia e no mapa do Guia", () => {
    for (const p of PAGINAS_DA_ESTRATEGIA) {
      expect(passoPorId(p.passo), p.passo).toBeDefined();
      const [modulo = "", tipo] = p.chave.split("--");
      const valida =
        lerChaveDePagina(p.chave) ??
        lerChaveDePagina(chaveDeSubpagina(modulo, tipo ?? "", "abcd1234"));
      expect(valida, p.chave).not.toBeNull();
    }
  });

  it("cliente novo: todas as páginas faltam, com a chave, e as ações abertas aparecem", () => {
    const texto = oQueFalta(diagnostico(), [], trilha, true);
    for (const p of PAGINAS_DA_ESTRATEGIA) expect(texto).toContain(`\`${p.chave}\``);
    expect(texto).toContain("### Ações abertas da Trilha (fase 1: Estruturação)");
    expect(texto).toMatch(/^- \S+ .+ \((agência|cliente|agência e cliente); /m);
    expect(texto).toContain("### Caminho para a meta");
  });

  it("leva a meta combinada: o prazo, o que ela pede e de onde vêm os contatos", () => {
    const v = (valor: unknown) => ({ valor });
    const respostas = {
      C6: v("vende"),
      G0a: v(0),
      G0b: v(0),
      G0c: v(0),
      K10: v(0),
      K11: v(1_500_000),
      K12: v(2),
      K13: v("mensal"),
      K16: v(6),
      K18: v(150_000),
      K19: v(40),
      K20: v(25),
      K21: v(2_500),
      K9: v(20_000),
      K22: v(0),
      K24: v(5),
    };
    const texto = oQueFalta(diagnostico(), [], { ...trilha, respostas }, true);
    expect(texto).toContain("**Meta:** R$ 15.000 por mês (prazo de 5 meses");
    expect(texto).toContain("24 contatos, 8 MQL, 2 clientes novos e R$ 200 em anúncio");
    expect(texto).toContain(
      "Anúncios: 8, 50% MQL, R$ 200 por mês · Prospecção ativa: 5, 10% MQL · ainda sem fonte: 4 MQL",
    );
  });

  it("sem perfil, vale a página publicada: a persona pronta sai da lista do que falta", () => {
    const texto = oQueFalta(
      diagnostico(false),
      ["estudo-de-persona--persona-ab12cd"],
      trilha,
      true,
    );
    expect(texto).not.toContain("| `estudo-de-persona--persona` |");
    expect(texto).toContain("Já prontas (não refaça): Estudo de persona.");
  });

  it("ação marcada como feita sai da lista; a que já é tarefa é avisada", () => {
    const antes = oQueFalta(diagnostico(), [], trilha, true);
    const id = /^- (\S+) /m.exec(antes.split("### Ações abertas")[1]!)![1]!;
    expect(oQueFalta(diagnostico(), [], { ...trilha, feitas: [id] }, true)).not.toContain(
      `\n- ${id} `,
    );
    const comTarefa = { ...trilha, tarefas: { [id]: { taskId: "t1", status: "open" } } };
    expect(oQueFalta(diagnostico(), [], comTarefa, true)).toMatch(
      new RegExp(`^- ${id} .*já é tarefa`, "m"),
    );
  });

  it("no dossiê: o resumido traz só as páginas; sem a Trilha, o completo também", () => {
    const vazia = { ok: true as const, valor: [] };
    const dados: DadosDoDossie = {
      empresa: "Clínica Sorriso",
      perfil: null,
      diagnostico: diagnostico(),
      paginas: vazia,
      campanhas: vazia,
      criativos: vazia,
      aprendizados: vazia,
      trilha,
      geradoEm: AGORA,
    };
    const completo = montarDossie(dados, { tamanho: "completo" }).markdown;
    const resumido = montarDossie(dados, { tamanho: "resumido" }).markdown;
    const semTrilha = montarDossie({ ...dados, trilha: undefined }, { tamanho: "completo" });
    for (const t of [completo, resumido, semTrilha.markdown])
      expect(t).toContain("### Páginas da Estratégia que faltam");
    expect(completo).toContain("### Ações abertas da Trilha");
    expect(resumido).not.toContain("### Ações abertas da Trilha");
    expect(semTrilha.markdown).not.toContain("### Ações abertas da Trilha");
  });
});
