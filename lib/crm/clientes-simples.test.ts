import { describe, expect, it } from "vitest";

import {
  combinaComABusca,
  diaDaVisita,
  haQuantoTempo,
  ordenarClientes,
  passaNoFiltro,
  resumoDasVisitas,
  situacaoDoCliente,
  type ClienteSimples,
} from "@/lib/crm/clientes-simples";

const HOJE = "2026-12-28";
const cliente = (p: Partial<ClienteSimples>): ClienteSimples => ({
  id: "c",
  nome: "João",
  telefone: "+5511988887777",
  email: null,
  tags: [],
  entrou_em: "2026-01-01T12:00:00Z",
  ultima_visita: null,
  visitas: 0,
  pago_cents: 0,
  em_aberto_cents: 0,
  proximo_vencimento: null,
  ultimo_contato: null,
  ja_chamamos: false,
  conversa_id: null,
  proximo_horario: null,
  nao_chamar: false,
  ...p,
});

describe("CRM simples: visitas", () => {
  it("fiado pago depois não empurra a visita para o dia do pagamento", () => {
    expect(
      diaDaVisita(
        { atendida_em: "2026-11-02", paga_em: "2026-12-10", criada_em: "2026-11-02" },
        HOJE,
      ),
    ).toBe("2026-11-02");
  });
  it("data futura é previsão, não visita", () => {
    expect(
      diaDaVisita({ atendida_em: "2027-01-05", paga_em: null, criada_em: "2026-12-20" }, HOJE),
    ).toBe("2026-12-20");
  });
  it("duas vendas no mesmo dia são uma visita", () => {
    expect(resumoDasVisitas(["2026-12-01", "2026-12-01", "2026-11-01"])).toEqual({
      visitas: 2,
      ultima: "2026-12-01",
    });
    expect(resumoDasVisitas([])).toEqual({ visitas: 0, ultima: null });
  });
  it("sumido é só quem passou do limite", () => {
    expect(situacaoDoCliente({ ultima_visita: "2026-11-13" }, HOJE, 45)).toBe("em_dia");
    expect(situacaoDoCliente({ ultima_visita: "2026-11-12" }, HOJE, 45)).toBe("sumido");
    expect(situacaoDoCliente({ ultima_visita: null }, HOJE, 45)).toBe("nunca_veio");
  });
  it("fala o tempo como gente", () => {
    expect(haQuantoTempo(HOJE, HOJE)).toBe("hoje");
    expect(haQuantoTempo("2026-12-27", HOJE)).toBe("ontem");
    expect(haQuantoTempo("2026-12-16", HOJE)).toBe("há 12 dias");
    expect(haQuantoTempo("2026-09-20", HOJE)).toBe("há 3 meses");
    expect(haQuantoTempo("2025-01-05", HOJE)).toBe("há 24 meses".replace("24 meses", "2 anos"));
  });
});

describe("CRM simples: lista", () => {
  it("separa quem entrou em contato de quem só foi chamado", () => {
    const chamado = cliente({ ja_chamamos: true });
    expect(passaNoFiltro(chamado, "falaram", HOJE, 45)).toBe(false);
    expect(passaNoFiltro(chamado, "nao_falaram", HOJE, 45)).toBe(true);
    expect(
      passaNoFiltro(cliente({ ultimo_contato: "2026-12-01T10:00:00Z" }), "falaram", HOJE, 45),
    ).toBe(true);
  });
  it("busca sem acento e por pedaço do telefone", () => {
    expect(combinaComABusca(cliente({}), "joao")).toBe(true);
    expect(combinaComABusca(cliente({}), "8888-7777")).toBe(true);
    expect(combinaComABusca(cliente({}), "maria")).toBe(false);
  });
  it("na ordem dos sumidos, quem nunca veio fica no fim", () => {
    const lista = ordenarClientes(
      [
        cliente({ id: "nunca" }),
        cliente({ id: "novo", ultima_visita: "2026-12-20" }),
        cliente({ id: "antigo", ultima_visita: "2026-01-20" }),
      ],
      "sumidos",
    );
    expect(lista.map((c) => c.id)).toEqual(["antigo", "novo", "nunca"]);
  });
});
