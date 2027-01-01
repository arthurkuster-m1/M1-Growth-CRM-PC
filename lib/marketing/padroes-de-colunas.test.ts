import { describe, expect, it } from "vitest";

import { COLUNAS_DE_RESULTADO } from "./colunas-de-resultado";
import {
  ETAPAS_DO_FUNIL,
  PADRAO_COMPLETO,
  PADRAO_SIMPLES,
  colunasNaTela,
  configDaEscolha,
  escolhaDaConfig,
  escolhaDeFabrica,
  lerGuardado,
  ordemDoFunil,
} from "./padroes-de-colunas";

const simples = escolhaDeFabrica(PADRAO_SIMPLES, COLUNAS_DE_RESULTADO);

describe("padrões de colunas", () => {
  it("o Simples são as oito colunas de sempre", () => {
    expect(colunasNaTela(simples)).toEqual([
      "impressoes",
      "cliques",
      "visitas",
      "leads",
      "investido",
      "cpl",
      "vendas",
      "recebido",
    ]);
  });
  it("o Completo mostra todas, na ordem do funil e com as parentes juntas", () => {
    const completo = colunasNaTela(escolhaDeFabrica(PADRAO_COMPLETO, COLUNAS_DE_RESULTADO));
    expect([...completo].sort()).toEqual(COLUNAS_DE_RESULTADO.map((c) => c.id).sort());
    const texto = completo.join(" ");
    expect(texto).toContain("impressoes cpm");
    expect(texto).toContain("cliques ctr cpc");
    expect(texto).toContain("visitas conexao_lp cpv");
    expect(completo.indexOf("leads")).toBeLessThan(completo.indexOf("agendamentos"));
    expect(completo.indexOf("agendamentos")).toBeLessThan(completo.indexOf("vendas"));
  });
  it("toda coluna do catálogo tem etapa declarada (coluna nova precisa entrar no funil)", () => {
    const declaradas = ETAPAS_DO_FUNIL.flatMap((e) => e.colunas);
    expect(COLUNAS_DE_RESULTADO.filter((c) => !declaradas.includes(c.id))).toEqual([]);
  });
  it("as métricas próprias do canal entram antes dos leads", () => {
    expect(ordemDoFunil(["leads", "vendas", "x:abordagens", "x:reunioes_feitas"])).toEqual([
      "x:abordagens",
      "leads",
      "x:reunioes_feitas",
      "vendas",
    ]);
  });
  it("salvar e ler de volta mantém as colunas e a ordem", () => {
    const e = { visiveis: ["b", "a"], ordem: ["b", "c", "a"] };
    expect(colunasNaTela(escolhaDaConfig(configDaEscolha(e)))).toEqual(["b", "a"]);
  });
  it("a escolha antiga do navegador vira mudança não salva do Simples", () => {
    const antigo = JSON.stringify({ visiveis: ["leads", "cpm"], ordem: ["cpm", "leads"] });
    const lido = lerGuardado(null, antigo, simples);
    expect(colunasNaTela(lido.rascunhos[PADRAO_SIMPLES]!)).toEqual(["cpm", "leads"]);
  });
  it("sem nada guardado, igual ao padrão ou com lixo, abre o Simples limpo", () => {
    const igual = JSON.stringify({ visiveis: null, ordem: [] });
    for (const antigo of [null, igual, "{quebrado"]) {
      expect(lerGuardado("lixo", antigo, simples)).toEqual({ ativo: "simples", rascunhos: {} });
    }
  });
});
