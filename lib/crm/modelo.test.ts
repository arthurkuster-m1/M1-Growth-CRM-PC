import { describe, expect, it } from "vitest";

import {
  comModeloDeCrm,
  lerModeloDeCrm,
  MODELO_PADRAO,
  modeloDeCrmSchema,
  recursosDoTipo,
} from "@/lib/crm/modelo";
import { updateTenantSchema } from "@/lib/schemas/tenant-update";

describe("modelo de CRM da empresa", () => {
  it("sem configuração (ou malformada) é o completo com tudo ligado", () => {
    for (const s of [
      null,
      undefined,
      {},
      [],
      "x",
      { crm_modelo: 3 },
      { crm_modelo: { tipo: "z" } },
    ])
      expect(lerModeloDeCrm(s)).toEqual(MODELO_PADRAO);
  });

  it("lê o simples e só desliga o que foi desligado de propósito", () => {
    const m = lerModeloDeCrm({
      crm_modelo: {
        tipo: "simples",
        recursos: { importar: false, vendas: null },
        dias_para_sumido: 20,
      },
    });
    expect(m.tipo).toBe("simples");
    expect(m.recursos.importar).toBe(false);
    expect(m.recursos.vendas).toBe(true);
    expect(m.dias_para_sumido).toBe(20);
  });

  it("dias fora da faixa voltam ao padrão na leitura e são recusados na gravação", () => {
    expect(lerModeloDeCrm({ crm_modelo: { dias_para_sumido: 1 } }).dias_para_sumido).toBe(45);
    expect(modeloDeCrmSchema.safeParse({ tipo: "simples", dias_para_sumido: 1 }).success).toBe(
      false,
    );
  });

  it("gravar não toca no resto das configurações", () => {
    const novo = comModeloDeCrm({ branding: { app_name: "X" } }, MODELO_PADRAO);
    expect(novo.branding).toEqual({ app_name: "X" });
    expect(lerModeloDeCrm(novo)).toEqual(MODELO_PADRAO);
  });

  it("o PATCH da empresa aceita o modelo e recusa recurso desconhecido", () => {
    expect(updateTenantSchema.safeParse({ crm_modelo: MODELO_PADRAO }).success).toBe(true);
    expect(
      updateTenantSchema.safeParse({ crm_modelo: { tipo: "simples", recursos: { nada: true } } })
        .success,
    ).toBe(false);
  });

  it("a lista única nasce desligada e só o true escrito liga", () => {
    expect(MODELO_PADRAO.lista_unica).toBe(false);
    for (const v of [undefined, null, "true", 1, false])
      expect(lerModeloDeCrm({ crm_modelo: { tipo: "completo", lista_unica: v } }).lista_unica).toBe(
        false,
      );
    expect(lerModeloDeCrm({ crm_modelo: { lista_unica: true } }).lista_unica).toBe(true);
    expect(modeloDeCrmSchema.parse({ tipo: "completo" }).lista_unica).toBe(false);
  });

  it("prospecção é só do completo; sumidos, só do simples", () => {
    expect(recursosDoTipo("simples").some((r) => r.id === "prospeccao")).toBe(false);
    expect(recursosDoTipo("completo").some((r) => r.id === "sumidos")).toBe(false);
    // "Aba Avançado" só existe com a lista única ligada, e nasce ligada.
    expect(recursosDoTipo("completo").some((r) => r.id === "avancado")).toBe(false);
    expect(recursosDoTipo("completo", true)[0]?.id).toBe("avancado");
    expect(recursosDoTipo("simples", true).some((r) => r.id === "avancado")).toBe(false);
    expect(lerModeloDeCrm({ crm_modelo: { recursos: {} } }).recursos.avancado).toBe(true);
  });
});
