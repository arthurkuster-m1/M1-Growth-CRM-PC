import { describe, expect, it } from "vitest";

import type { Agendamento } from "@/components/agenda/tipos";
import type { ClienteSimples } from "@/lib/crm/clientes-simples";

import {
  acaoDoMomento,
  agendaDoEssencial,
  clientesSemVoltar,
  faltaAtender,
  mensagemParaVoltar,
  novosContatos,
  pedidoDoCliente,
} from "./essencial";

const FUSO = "America/Sao_Paulo";
const HOJE = "2026-12-29";

const horario = (id: string, comeca: string, extra: Partial<Agendamento> = {}): Agendamento => ({
  id,
  titulo: id,
  responsavelId: "p1",
  comeca,
  termina: new Date(Date.parse(comeca) + 30 * 60_000).toISOString(),
  origem: "ui",
  situacao: "pending",
  ...extra,
});

const cliente = (id: string, extra: Partial<ClienteSimples> = {}): ClienteSimples => ({
  id,
  nome: id,
  telefone: "+5511900000000",
  email: null,
  tags: [],
  entrou_em: "2026-01-10T12:00:00Z",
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
  ...extra,
});

describe("agendaDoEssencial", () => {
  it("separa o dia pelo fuso da empresa, em ordem, sem os blocos do Google", () => {
    const { doDia } = agendaDoEssencial(
      [
        // 23h30 do dia 29 em São Paulo já é dia 30 em UTC.
        horario("noite", "2026-12-30T02:30:00Z"),
        horario("manha", "2026-12-29T12:00:00Z"),
        horario("google", "2026-12-29T13:00:00Z", { origem: "google_sync" }),
        horario("amanha", "2026-12-30T12:00:00Z"),
      ],
      HOJE,
      FUSO,
    );
    expect(doDia.map((a) => a.id)).toEqual(["manha", "noite"]);
  });

  it("cobra o desfecho só dos dias passados que ficaram em aberto", () => {
    const { semDesfecho } = agendaDoEssencial(
      [
        horario("aberto", "2026-12-28T12:00:00Z", { situacao: "confirmed" }),
        horario("veio", "2026-12-28T13:00:00Z", { situacao: "completed" }),
        horario("cancelado", "2026-12-28T14:00:00Z", { situacao: "cancelled" }),
        horario("hoje", "2026-12-29T12:00:00Z"),
      ],
      HOJE,
      FUSO,
    );
    expect(semDesfecho.map((a) => a.id)).toEqual(["aberto"]);
  });
});

it("a ação do momento: confirmar antes da hora, desfecho depois", () => {
  const agora = new Date("2026-12-29T12:10:00Z");
  expect(acaoDoMomento(horario("a", "2026-12-29T13:00:00Z"), agora)).toBe("confirmar");
  expect(acaoDoMomento(horario("a", "2026-12-29T12:00:00Z"), agora)).toBe("desfecho");
  const confirmado = horario("a", "2026-12-29T13:00:00Z", { situacao: "confirmed" });
  expect(acaoDoMomento(confirmado, agora)).toBeNull();
  const veio = horario("a", "2026-12-29T12:00:00Z", { situacao: "completed" });
  expect(acaoDoMomento(veio, agora)).toBeNull();
  // Em atendimento ainda falta atender; terminado, não.
  expect(faltaAtender(horario("a", "2026-12-29T12:00:00Z"), agora)).toBe(true);
  expect(faltaAtender(horario("a", "2026-12-29T11:00:00Z"), agora)).toBe(false);
});

it("novos contatos: os últimos 7 dias contando hoje, do mais novo ao mais antigo", () => {
  const lista = novosContatos(
    [
      cliente("sete", { entrou_em: "2026-12-22T15:00:00Z" }),
      cliente("seis", { entrou_em: "2026-12-23T15:00:00Z" }),
      cliente("hoje", { entrou_em: "2026-12-29T15:00:00Z" }),
    ],
    HOJE,
    FUSO,
  );
  expect(lista.map((c) => c.id)).toEqual(["hoje", "seis"]);
});

it("sem voltar: MAIS de 30 dias, sem horário marcado e sem quem pediu para não ser chamado", () => {
  const lista = clientesSemVoltar(
    [
      cliente("trinta", { ultima_visita: "2026-11-29" }),
      cliente("meses", { ultima_visita: "2026-09-01" }),
      cliente("trinta-e-um", { ultima_visita: "2026-11-28" }),
      cliente("ja-marcou", {
        ultima_visita: "2026-10-01",
        proximo_horario: "2026-12-30T12:00:00Z",
      }),
      cliente("nao-chamar", { ultima_visita: "2026-10-01", nao_chamar: true }),
      cliente("nunca-veio"),
    ],
    HOJE,
    30,
  );
  expect(lista.map((c) => c.id)).toEqual(["trinta-e-um", "meses"]);
});

it("a mensagem usa o primeiro nome, e não chama ninguém pelo telefone", () => {
  expect(mensagemParaVoltar("Ana Souza", "Barbearia Exemplo")).toContain("Oi, Ana!");
  expect(mensagemParaVoltar("+55 11 90000-0000", "Barbearia Exemplo")).toMatch(/^Oi! Aqui/);
  expect(mensagemParaVoltar("Sem nome", "Barbearia Exemplo")).toMatch(/^Oi! Aqui/);
});

describe("o pedido que veio na resposta do lembrete", () => {
  it("aparece só enquanto o horário está de pé", () => {
    expect(pedidoDoCliente({ situacao: "pending", respostaDoCliente: "reschedule" })).toBe(
      "O cliente quer remarcar",
    );
    expect(pedidoDoCliente({ situacao: "confirmed", respostaDoCliente: "cancel" })).toBe(
      "O cliente quer cancelar",
    );
    expect(pedidoDoCliente({ situacao: "cancelled", respostaDoCliente: "cancel" })).toBeNull();
    expect(pedidoDoCliente({ situacao: "confirmed", respostaDoCliente: "confirmed" })).toBeNull();
    expect(pedidoDoCliente({ situacao: "pending" })).toBeNull();
  });
});
