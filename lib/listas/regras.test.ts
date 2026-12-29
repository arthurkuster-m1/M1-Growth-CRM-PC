import { describe, expect, it } from "vitest";

import {
  FILTRO_VAZIO,
  filtroEstaVazio,
  paraRegras,
  passaNoFiltro,
  type FatosDoCliente,
} from "./filtro";
import { DADOS_VAZIOS, grupoSchema, novaRegra, passaNoGrupo, type Regra } from "./regras";

const AGORA = new Date("2027-01-31T12:00:00Z");
const cliente = (p: Partial<FatosDoCliente> = {}): FatosDoCliente => ({
  id: "c1",
  tags: [],
  criado_em: "2027-01-01T00:00:00Z",
  compras: 0,
  ultima_compra: null,
  ultima_mensagem_dele: null,
  ultima_visita: null,
  tem_agendamento: false,
  atrasada_desde: null,
  ...p,
});
const r = (campo: Parameters<typeof novaRegra>[0], p: Partial<Regra>): Regra => ({
  ...novaRegra(campo),
  ...p,
});
const grupo = (itens: unknown[], juncao = "todas") => grupoSchema.parse({ juncao, itens });
const passa = (p: Partial<FatosDoCliente>, itens: unknown[], juncao?: string) =>
  passaNoGrupo(cliente(p), grupo(itens, juncao), AGORA);

describe("regras livres", () => {
  const semCompra = (dias: number) => [
    r("cadastro", { op: "ha_mais", dias }),
    r("compras_qtd", { op: "igual", numero: 0 }),
  ];

  it("cadastrado há N dias e ainda não comprou", () => {
    expect(passa({}, semCompra(30))).toBe(true);
    expect(passa({}, semCompra(31))).toBe(false);
    expect(passa({ compras: 1 }, semCompra(7))).toBe(false);
  });

  it("qualquer uma e grupo dentro", () => {
    const tagA = r("tag", { op: "um_de", valores: ["VIP"] });
    const nunca = r("compras_qtd", { op: "igual", numero: 0 });
    expect(passa({ tags: ["vip"], compras: 2 }, [tagA, nunca], "qualquer")).toBe(true);
    expect(passa({ compras: 2 }, [tagA, nunca], "qualquer")).toBe(false);
    expect(passa({}, [nunca, { juncao: "qualquer", itens: [tagA] }])).toBe(false);
  });

  it("compras no período e valor gasto em reais", () => {
    const dados = {
      ...DADOS_VAZIOS,
      compras: [
        { em: "2027-01-20", cents: 15000 },
        { em: "2026-01-01", cents: 5000 },
      ],
    };
    expect(passa({ dados }, [r("compras_qtd", { op: "igual", numero: 1, dias: 30 })])).toBe(true);
    expect(passa({ dados }, [r("total_gasto", { op: "pelo_menos", numero: 200 })])).toBe(true);
    expect(passa({ dados }, [r("total_gasto", { op: "pelo_menos", numero: 201 })])).toBe(false);
  });

  it("anúncio e horário marcado", () => {
    const dados = {
      ...DADOS_VAZIOS,
      anuncios: ["111"],
      atendimentos: [
        { em: "2027-02-03T10:00:00Z", status: "confirmed", tipo: null, profissional: null },
      ],
    };
    expect(passa({ dados }, [r("anuncio", { op: "um_de", valores: ["111", "222"] })])).toBe(true);
    expect(passa({ dados }, [r("anuncio", { op: "nenhum_de", valores: ["111"] })])).toBe(false);
    expect(passa({ dados }, [r("horario_marcado", { op: "proximos", dias: 7 })])).toBe(true);
    expect(passa({ dados }, [r("horario_marcado", { op: "nenhum" })])).toBe(false);
  });

  it("aniversário nos próximos dias, virando o ano", () => {
    const em = (nascimento: string) =>
      passa({ dados: { ...DADOS_VAZIOS, nascimento } }, [
        r("aniversario", { op: "proximos", dias: 7 }),
      ]);
    expect(em("02-03")).toBe(true);
    expect(em("01-20")).toBe(false);
  });

  it("regra pela metade não conta", () => {
    const meia = novaRegra("compras_qtd");
    expect(filtroEstaVazio({ ...FILTRO_VAZIO, regras: grupo([meia]) })).toBe(true);
    expect(passa({}, [meia])).toBe(true);
  });

  it("filtro antigo vira regras com o mesmo resultado", () => {
    const antigo = {
      ...FILTRO_VAZIO,
      compra: "ja_comprou" as const,
      sem_compra_ha_dias: 10,
      sem_tags: ["x"],
    };
    const novo = paraRegras(antigo);
    expect(novo.compra).toBe("qualquer");
    for (const c of [
      cliente({ compras: 1, ultima_compra: "2026-01-01" }),
      cliente({ compras: 1, ultima_compra: "2027-01-30" }),
      cliente({ compras: 1, tags: ["x"] }),
      cliente(),
    ]) {
      const dados = {
        ...DADOS_VAZIOS,
        compras: c.ultima_compra ? [{ em: c.ultima_compra, cents: 1 }] : [],
      };
      expect(passaNoFiltro({ ...c, dados }, novo, AGORA)).toBe(passaNoFiltro(c, antigo, AGORA));
    }
  });
});
