import { describe, expect, it } from "vitest";

import { TETO_DE_LEMBRETES_EXTRAS } from "@/lib/agenda/lembretes";
import {
  ANTECEDENCIAS,
  camposDoLembrete,
  comMensagens,
  lerMensagens,
  MENSAGENS_PADRAO,
  mensagensSchema,
  PEDIDO_DE_RESPOSTA,
  preencherMensagem,
  quandoPorExtenso,
} from "./mensagens";
import { classificarRespostaDeConfirmacao } from "./resposta-de-confirmacao";

describe("mensagens da agenda", () => {
  it("nasce desligada, e o que não se lê vale como desligado", () => {
    expect(MENSAGENS_PADRAO.confirmacao.ligada).toBe(false);
    expect(MENSAGENS_PADRAO.lembrete.ligado).toBe(false);
    for (const s of [null, {}, { mensagens_da_agenda: { confirmacao: { ligada: "sim" } } }]) {
      expect(lerMensagens(s)).toBeNull();
    }
  });

  it("guarda sem mexer no resto das configurações", () => {
    const s = comMensagens({ site: { ativo: true } }, MENSAGENS_PADRAO);
    expect(s.site).toEqual({ ativo: true });
    expect(lerMensagens(s)).toEqual(MENSAGENS_PADRAO);
  });

  it("recusa texto vazio e lembrete sem horário", () => {
    const { confirmacao, lembrete } = MENSAGENS_PADRAO;
    expect(
      mensagensSchema.safeParse({ confirmacao: { ...confirmacao, texto: "  " }, lembrete }).success,
    ).toBe(false);
    expect(
      mensagensSchema.safeParse({ confirmacao, lembrete: { ...lembrete, antecedencias: [] } })
        .success,
    ).toBe(false);
  });

  it("copia o lembrete para o serviço: o mais cedo é o principal, todos com o mesmo texto", () => {
    const antecedencias = ANTECEDENCIAS.map((a) => a.minutos).reverse();
    const campos = camposDoLembrete({
      ...MENSAGENS_PADRAO,
      lembrete: { ligado: true, antecedencias, texto: "Oi" },
    });
    expect(campos.reminder_minutes_before).toBe(1440);
    expect(campos.reminder_extra_offsets_minutes).toEqual([180, 60]);
    expect(campos.reminder_extra_offsets_minutes.length).toBeLessThanOrEqual(
      TETO_DE_LEMBRETES_EXTRAS,
    );
    expect(campos.reminder_body).toBe(`Oi\n\n${PEDIDO_DE_RESPOSTA}`);
    expect(campos.reminder_bodies).toEqual({
      "180": campos.reminder_body,
      "60": campos.reminder_body,
    });
  });

  it("o texto mais comprido ainda cabe no serviço, com o pedido de resposta", () => {
    expect(800 + 2 + PEDIDO_DE_RESPOSTA.length).toBeLessThanOrEqual(1000);
  });

  it("cada número pedido é um que o sistema sabe ler", () => {
    expect(["1", "2", "3"].map((n) => classificarRespostaDeConfirmacao(n))).toEqual([
      "confirmed",
      "reschedule",
      "cancel",
    ]);
  });

  it("preenche, deixa à vista a variável errada e não escreve 'Oi, !'", () => {
    const molde = "Oi, {{primeiro_nome}}! {{ Tipo }} {{errada}}";
    expect(preencherMensagem(molde, { primeiro_nome: "Ana", tipo: "Corte" })).toBe(
      "Oi, Ana! Corte {{errada}}",
    );
    expect(preencherMensagem(molde, { primeiro_nome: "", tipo: "Corte" })).toBe(
      "Oi! Corte {{errada}}",
    );
  });

  it("escreve dia e hora no fuso da empresa", () => {
    const d = new Date("2027-01-05T01:30:00Z");
    expect(quandoPorExtenso(d, "America/Sao_Paulo", "pt-BR")).toBe("segunda-feira, 04/01 às 22:30");
  });
});
