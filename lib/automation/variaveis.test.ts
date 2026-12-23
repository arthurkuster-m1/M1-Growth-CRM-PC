import { describe, expect, it } from "vitest";

import { linhaDoTempo } from "./leitura-das-automacoes";
import { renderTemplate } from "./template";
import {
  saidasPorPasso,
  tipoDoPasso,
  variaveisDoLead,
  variaveisDoPasso,
  type FotoDoLead,
} from "./variaveis";

const FOTO: FotoDoLead = {
  contact_id: "c1",
  lead_id: "l1",
  nome: "Maria Souza",
  telefone: "5511988887777",
  email: null,
  tags: ["vip", "retorno"],
  etapa: "Proposta",
  funil: "Vendas",
  valor: null,
  situacao: null,
  origem: null,
  responsavel: null,
  nascimento: null,
  campos: { pet: "Thor" },
};

describe("toda variável que a tela oferece tem o mesmo valor no texto enviado", () => {
  it("do lead", () => {
    for (const v of variaveisDoLead(FOTO)) {
      expect(renderTemplate(`{{${v.chave}}}`, { foto: FOTO }), v.chave).toBe(v.valor);
    }
  });

  it("de um passo anterior", () => {
    const passos = saidasPorPasso([
      {
        node_id: "passo-2",
        event_type: "crm_action_result",
        payload: {
          action_type: "send_whatsapp_message",
          detail: { texto: "Oi Maria", para: "5511988887777" },
        },
      },
    ]);
    const vars = variaveisDoPasso(
      { id: "passo-2", tipo: "send_whatsapp_message" },
      passos["passo-2"]!,
    );
    expect(vars.map((v) => v.valor)).toEqual(["Oi Maria", "5511988887777"]);
    for (const v of vars) expect(renderTemplate(`{{${v.chave}}}`, { passos })).toBe(v.valor);
  });
});

it("os passos de tag e de tarefa também entregam variáveis", () => {
  const de = (type: string) =>
    variaveisDoPasso({ id: "p", tipo: tipoDoPasso({ type, config: {} }) }, null);
  expect(de("edit_lead_tag").map((v) => v.rotulo)).toEqual(["Tags adicionadas"]);
  expect(de("internal_task").map((v) => v.rotulo)).toEqual(["Título da tarefa"]);
});

it("a linha do tempo guarda o que entrou, o que saiu e onde parou", () => {
  const ev = (node_id: string, event_type: string, payload: Record<string, unknown>) => ({
    enrollment_id: "e",
    node_id,
    event_type,
    payload,
    created_at: "2026-12-23T12:00:00Z",
  });
  const depois = { ...FOTO, tags: [...FOTO.tags, "quente"] };
  const linha = linhaDoTempo(
    [
      ev("g", "enrolled_by_event", { dados: FOTO }),
      ev("tag", "node_advanced", { dados: FOTO }),
      ev("tag", "crm_action_result", {
        action_type: "add_tag",
        status: "success",
        detail: { added: ["quente"] },
        dados: depois,
      }),
    ],
    new Map([
      ["g", { titulo: "Começou", icone: "Play" }],
      ["tag", { titulo: "Marcar", icone: "Tag" }],
      ["zap", { titulo: "Avisar", icone: "WhatsappLogo" }],
    ]),
    { noId: "zap", quando: "2026-12-23T12:01:00Z", motivo: "O número está desconectado." },
  );
  expect(linha.map((p) => [p.titulo, p.resultado])).toEqual([
    ["Começou", "ok"],
    ["Marcar", "ok"],
    ["Avisar", "falhou"],
  ]);
  expect(linha[1]!.dados).toEqual({
    entrada: FOTO,
    saida: depois,
    valores: { tags_novas: "quente" },
  });
  // Quem falhou recebeu o que o anterior entregou: o problema está no segundo passo, não no gatilho.
  expect(linha[2]!.dados?.entrada).toEqual(depois);
  expect(linha[2]!.explicacao).toBe("O número está desconectado.");
});
