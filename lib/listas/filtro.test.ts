import { describe, expect, it } from "vitest";

import {
  FILTRO_VAZIO,
  deveDisparar,
  filtroEstaVazio,
  lerGatilhoDeClientes,
  passaNoFiltro,
  ultimoContato,
  type FatosDoCliente,
  type Filtro,
} from "./filtro";

const AGORA = new Date("2027-01-31T12:00:00Z");
const cliente = (p: Partial<FatosDoCliente> = {}): FatosDoCliente => ({
  id: "c1",
  tags: [],
  criado_em: "2026-01-01T00:00:00Z",
  compras: 0,
  ultima_compra: null,
  ultima_mensagem_dele: null,
  ultima_visita: null,
  tem_agendamento: false,
  atrasada_desde: null,
  ...p,
});
const passa = (c: Partial<FatosDoCliente>, f: Partial<Filtro>) =>
  passaNoFiltro(cliente(c), { ...FILTRO_VAZIO, ...f }, AGORA);

describe("filtro de clientes", () => {
  it("o último contato é o mais novo entre mensagem, visita e compra", () => {
    const c = cliente({ ultima_compra: "2027-01-02", ultima_visita: "2027-01-20T10:00:00Z" });
    expect(ultimoContato(c)).toBe("2027-01-20T10:00:00Z");
    expect(ultimoContato(cliente())).toBe("2026-01-01T00:00:00Z");
  });

  it("sumido conta da última aparição, inclusive de quem já comprou", () => {
    expect(passa({ compras: 1, ultima_compra: "2026-06-01" }, { sumido_ha_dias: 150 })).toBe(true);
    expect(passa({ ultima_mensagem_dele: "2027-01-25T00:00:00Z" }, { sumido_ha_dias: 30 })).toBe(
      false,
    );
  });

  it("quem tem horário marcado fica de fora", () => {
    expect(passa({ tem_agendamento: true }, { agendamento: "sem_marcado" })).toBe(false);
    expect(passa({ tem_agendamento: false }, { agendamento: "sem_marcado" })).toBe(true);
  });

  it("compra: já comprou, nunca comprou e prazos", () => {
    const recente = { compras: 2, ultima_compra: "2027-01-21" };
    expect(passa(recente, { comprou_ate_dias: 30 })).toBe(true);
    expect(passa(recente, { sem_compra_ha_dias: 30 })).toBe(false);
    expect(passa(recente, { compra: "nunca_comprou" })).toBe(false);
    expect(passa({}, { compra: "ja_comprou" })).toBe(false);
    expect(passa({}, { sem_compra_ha_dias: 30 })).toBe(true);
  });

  it("parcela atrasada pede os dias mínimos", () => {
    expect(passa({ atrasada_desde: "2027-01-25" }, { parcela_atrasada_ha_dias: 3 })).toBe(true);
    expect(passa({ atrasada_desde: "2027-01-30" }, { parcela_atrasada_ha_dias: 3 })).toBe(false);
    expect(passa({}, { parcela_atrasada_ha_dias: 1 })).toBe(false);
  });

  it("tags sem diferenciar maiúscula", () => {
    expect(passa({ tags: ["VIP"] }, { com_alguma_tag: ["vip"] })).toBe(true);
    expect(passa({ tags: ["VIP"] }, { sem_tags: ["vip"] })).toBe(false);
  });

  it("filtro vazio é reconhecido e o gatilho incompleto é recusado", () => {
    expect(filtroEstaVazio(FILTRO_VAZIO)).toBe(true);
    expect(lerGatilhoDeClientes("contact.in_list", { lista_id: null, filtro: {} })).toBeNull();
    expect(lerGatilhoDeClientes("contact.inactive", { filtro: {} })).toBeNull();
    expect(
      lerGatilhoDeClientes("contact.inactive", { filtro: { sumido_ha_dias: 30 } }),
    ).not.toBeNull();
  });
});

describe("quando repetir", () => {
  const anterior = { ancora: "a", em: "2027-01-01T12:00:00Z" };
  it("primeira vez sempre", () => expect(deveDisparar(undefined, "a", 0, AGORA)).toBe(true));
  it("uma vez só, salvo se sumir de novo", () => {
    expect(deveDisparar(anterior, "a", 0, AGORA)).toBe(false);
    expect(deveDisparar(anterior, "b", 0, AGORA)).toBe(true);
  });
  it("repete depois do prazo", () => {
    expect(deveDisparar(anterior, "a", 30, AGORA)).toBe(true);
    expect(deveDisparar(anterior, "a", 31, AGORA)).toBe(false);
  });
});
