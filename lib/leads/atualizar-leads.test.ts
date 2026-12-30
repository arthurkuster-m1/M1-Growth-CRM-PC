import { describe, expect, it } from "vitest";

import {
  planejarAtualizacao,
  type ContatoParaAtualizar,
  type NegocioParaAtualizar,
} from "./atualizar-leads";
import { lerLinhasDeClientes, type ReferenciaDoLead } from "./planilha-de-clientes";

const contato: ContatoParaAtualizar = {
  id: "c1",
  name: "Ana Souza",
  email: null,
  phone_number: "+5511988887777",
  tags: ["vip"],
  custom_fields: { idade: "30", _rotulos: { idade: "Idade" } },
  birthdate: null,
  source_metadata: { utm_source: "x" },
};
const negocio: NegocioParaAtualizar = {
  id: "n1",
  pipeline_id: "f1",
  stage_id: "e1",
  value_cents: 10000,
  expected_close_date: null,
  notes: "Ligou ontem",
  source: "Site",
  source_metadata: null,
  demand_campaign_id: null,
  demand_creative_id: null,
  demand_landing_page_id: null,
  created_at: "2026-12-20T15:00:00.000Z",
  temProdutos: false,
};
const etapas = [
  { id: "e1", name: "Novo lead", emAndamento: true },
  { id: "e2", name: "Qualificado", emAndamento: true },
  { id: "e3", name: "Fechado", emAndamento: false },
];

function plano(
  tabela: Record<string, string>,
  extra: Partial<Parameters<typeof planejarAtualizacao>[0]> = {},
  referencia: ReferenciaDoLead = "telefone",
) {
  const lido = lerLinhasDeClientes(
    [Object.keys(tabela), Object.values(tabela)],
    undefined,
    referencia,
  );
  if ("erro" in lido || !lido.linhas[0]) throw new Error(JSON.stringify(lido));
  return planejarAtualizacao({
    linha: lido.linhas[0],
    contato,
    negocio,
    etapas,
    preenchidos: "trocar",
    jaEDeOutro: { telefone: false, email: false },
    origem: { campanhaId: null, criativoId: null, paginaId: null },
    ...extra,
  });
}
const TEL = { Telefone: "(11) 98888-7777" };

describe("ler a tabela para atualizar", () => {
  it("só a coluna que acha o lead é obrigatória", () => {
    const ok = lerLinhasDeClientes([["Telefone", "Tags"], ["11988887777", "a"]], undefined, "telefone");
    expect("linhas" in ok && ok.linhas).toHaveLength(1);
    expect(lerLinhasDeClientes([["Tags"], ["a"]], undefined, "telefone")).toHaveProperty("erro");
    const semRef = lerLinhasDeClientes([["E-mail", "Tags"], ["", "a"]], undefined, "email");
    expect("erros" in semRef && semRef.erros).toHaveLength(1);
  });
  it("importar continua pedindo o nome", () => {
    expect(lerLinhasDeClientes([["Telefone"], ["11988887777"]])).toHaveProperty("erro");
  });
});

describe("planejarAtualizacao", () => {
  it("célula vazia e valor igual não mudam nada", () => {
    const p = plano({ ...TEL, Nome: "Ana Souza", "E-mail": "", Tags: "vip" });
    expect(p.mudancas).toEqual([]);
    expect(p.contato).toEqual({});
    expect(p.negocio).toEqual({});
  });
  it("preenche o vazio e troca o que mudou", () => {
    const p = plano({ ...TEL, Nome: "Ana Lima", "E-mail": "ana@exemplo.com" });
    expect(p.contato).toEqual({ name: "Ana Lima", email: "ana@exemplo.com" });
  });
  it("no modo de manter, só entra o que estava vazio", () => {
    const p = plano(
      { ...TEL, Nome: "Ana Lima", "E-mail": "ana@exemplo.com", Etapa: "Qualificado" },
      { preenchidos: "manter" },
    );
    expect(p.contato).toEqual({ email: "ana@exemplo.com" });
    expect(p.etapaId).toBeNull();
  });
  it("tag e observação somam, sem apagar e sem repetir", () => {
    const p = plano({ ...TEL, Tags: "vip; retorno", Observações: "Pediu proposta" });
    expect(p.tagsDepois).toEqual(["vip", "retorno"]);
    expect(p.negocio.notes).toBe("Ligou ontem\nPediu proposta");
    expect(plano({ ...TEL, Observações: "Ligou ontem" }).negocio).toEqual({});
  });
  it("campo personalizado entra sem perder os outros", () => {
    const p = plano({ ...TEL, Faturamento: "10 mil" });
    expect(p.contato.custom_fields).toEqual({
      idade: "30",
      faturamento: "10 mil",
      _rotulos: { idade: "Idade", faturamento: "Faturamento" },
    });
  });
  it("muda a etapa pelo nome; ganho e etapa inexistente viram aviso", () => {
    expect(plano({ ...TEL, Etapa: "qualificado" }).etapaId).toBe("e2");
    for (const Etapa of ["Fechado", "Outra"]) {
      const p = plano({ ...TEL, Etapa });
      expect(p.etapaId).toBeNull();
      expect(p.avisos).toHaveLength(1);
    }
  });
  it("e-mail de outro lead não é trocado", () => {
    const p = plano(
      { ...TEL, "E-mail": "bia@exemplo.com" },
      { jaEDeOutro: { telefone: false, email: true } },
    );
    expect(p.contato).toEqual({});
    expect(p.avisos).toHaveLength(1);
  });
  it("sem negócio aberto, só o cadastro muda, com aviso", () => {
    const p = plano({ ...TEL, Etapa: "Qualificado", "E-mail": "a@exemplo.com" }, { negocio: null });
    expect(p.contato).toEqual({ email: "a@exemplo.com" });
    expect(p.avisos).toHaveLength(1);
  });
  it("a origem liga o negócio à campanha e guarda o resto da origem", () => {
    const p = plano(
      { ...TEL, Campanha: "Verão" },
      { origem: { campanhaId: "camp", criativoId: null, paginaId: null } },
    );
    expect(p.negocio.demand_campaign_id).toBe("camp");
    expect(p.contato.source_metadata).toEqual({
      utm_source: "x",
      origem_manual: { campanha: "Verão", campanha_id: "camp" },
    });
  });
  it("valor que vem de produtos fica como está", () => {
    const p = plano({ ...TEL, Valor: "500,00" }, { negocio: { ...negocio, temProdutos: true } });
    expect(p.negocio).toEqual({});
    expect(p.avisos).toHaveLength(1);
  });
  it("a data de entrada igual não conta como mudança", () => {
    expect(plano({ ...TEL, "Data de entrada": "20/12/2026" }).mudancas).toEqual([]);
    expect(plano({ ...TEL, "Data de entrada": "19/12/2026" }).mudancas).toEqual([
      "Data de entrada",
    ]);
  });
});
