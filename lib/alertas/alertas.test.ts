import { describe, expect, it } from "vitest";

import type { AgentInboxItem } from "@/hooks/ai/useAgentInbox";

import { agruparAlertas, type Alerta } from "./alertas";
import { alertaDaCentral } from "./da-central";
import { partesDaNotificacao } from "./da-pessoa";

const alerta = (p: Partial<Alerta>): Alerta => ({
  id: "1",
  chave: "1",
  assunto: "pessoa:a",
  titulo: "Maria",
  rotulo: "IA passou para humano",
  rotuloDoGrupo: "Verificar lead",
  tom: "media",
  textos: [],
  botoes: [{ rotulo: "Abrir conversa", href: "/conversa" }],
  ...p,
});
const ficha = { rotulo: "Abrir ficha do lead", href: "/app/leads/l1" };

describe("agruparAlertas", () => {
  it("um alerta: a linha leva aonde se resolve", () => {
    const [g] = agruparAlertas([alerta({ ficha })]);
    expect(g).toMatchObject({
      titulo: "Maria",
      rotulo: "IA passou para humano",
      href: "/conversa",
    });
  });

  it("vários do mesmo lead viram um item: rótulo do grupo, o tom mais grave e a ficha", () => {
    const grupos = agruparAlertas([
      alerta({ ficha }),
      alerta({ id: "2", assunto: "pessoa:b", titulo: "João" }),
      alerta({ id: "3", rotulo: "Mensagem não enviada", tom: "alta" }),
    ]);
    expect(grupos.map((g) => [g.titulo, g.itens.length])).toEqual([
      ["Maria", 2],
      ["João", 1],
    ]);
    expect(grupos[0]).toMatchObject({ rotulo: "Verificar lead", tom: "alta", href: ficha.href });
  });

  it("mesmo tipo repetido mantém o rótulo; sem destino, a linha não vira link", () => {
    const [g] = agruparAlertas([alerta({ botoes: [] }), alerta({ id: "2", botoes: [] })]);
    expect(g).toMatchObject({ rotulo: "IA passou para humano", href: null });
  });
});

describe("alertaDaCentral", () => {
  const item: AgentInboxItem = {
    id: "a1",
    kind: "handoff",
    severity: "critical",
    title: "Cliente pediu uma pessoa",
    body: "Motivo: preço",
    ref_kind: "conversation",
    ref_id: "c1",
    status: "open",
    created_at: "2026-12-25T10:00:00Z",
    destination: { estado: "disponivel", rotulo: "Abrir conversa", href: "/app/inbox/c1" },
    orientacao: "Abra a conversa.",
    assunto: {
      chave: "pessoa:p1",
      tipo: "pessoa",
      nome: "Maria Souza",
      telefone: "(11) 98888-7777",
      negocio: { titulo: "Maria Souza", onde: "Vendas › Novo" },
      ficha,
    },
  };

  it("a linha diz quem é e o que aconteceu; ao abrir, os dados do lead e o cliente", () => {
    const a = alertaDaCentral(item, "Clínica Rio");
    expect(a).toMatchObject({
      titulo: "Maria Souza",
      rotulo: "IA passou para humano",
      tom: "alta",
      ficha,
      frase: "Cliente pediu uma pessoa",
    });
    // A oportunidade com o mesmo nome do lead não se repete.
    expect(a.dados).toEqual([
      { rotulo: "Lead", valor: "Maria Souza" },
      { rotulo: "Telefone", valor: "(11) 98888-7777" },
      { rotulo: "Etapa", valor: "Vendas › Novo" },
      { rotulo: "Cliente", valor: "Clínica Rio" },
    ]);
    expect(a.textos.slice(1)).toEqual(["Motivo: preço", "Abra a conversa."]);
  });

  it("aviso avulso: o título gravado é o que aconteceu; sem dono, é o próprio nome da linha", () => {
    const avulso = { ...item, kind: "other", title: "Negócio entrou em «Proposta»" };
    expect(alertaDaCentral(avulso)).toMatchObject({
      titulo: "Maria Souza",
      rotulo: "Negócio entrou em «Proposta»",
    });
    expect(alertaDaCentral({ ...avulso, assunto: null })).toMatchObject({
      titulo: "Negócio entrou em «Proposta»",
      rotulo: "Conferir",
    });
  });

  it("aviso reescrito ganha chave nova: o que estava oculto volta a aparecer", () => {
    expect(alertaDaCentral({ ...item, body: "outro" }).chave).not.toBe(alertaDaCentral(item).chave);
    expect(alertaDaCentral({ ...item }).chave).toBe(alertaDaCentral(item).chave);
  });
});

describe("partesDaNotificacao", () => {
  it.each([
    ["lead_novo", "Novo lead: Maria", "Maria", "Novo lead"],
    ["mensagem", "Novo lead: Maria · (11) 9", "Maria · (11) 9", "Novo lead"],
    ["mensagem", "Maria", "Maria", "Nova mensagem"],
    ["atendimento", "Maria quer falar com uma pessoa", "Maria", "Quer falar com uma pessoa"],
    ["atendimento", "Mensagem não entregue a Maria", "Maria", "Mensagem não entregue"],
    ["mencao", "Ana mencionou você · Maria", "Maria", "Ana mencionou você"],
    ["crm", "Maria entrou em «Proposta»", "Maria", "Entrou em «Proposta»"],
    ["sistema", "Cobrança da Meta recusada", "Cobrança da Meta recusada", "Aviso do sistema"],
  ] as const)("%s: %s", (categoria, titulo, nome, rotulo) => {
    expect(partesDaNotificacao({ categoria, titulo })).toEqual({ titulo: nome, rotulo });
  });
});
