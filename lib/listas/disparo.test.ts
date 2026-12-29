import { describe, expect, it } from "vitest";

import { erroDoGatilho } from "@/lib/automation/gatilho-do-fluxo";
import { MODELOS_DE_AUTOMACAO, montarModelo } from "@/lib/automation/modelos-de-automacao";
import { flowGraphSchema } from "@/lib/followup/graph-schema";

import { montarDisparo, montarLigarSemResposta } from "./disparo";
import { cotaDaHora } from "./filtro";
import { painelDaLista } from "./painel";

const ID = "3f2b6c1a-9d4e-4a7b-8c2d-1e5f6a7b8c9d";

describe("disparo da campanha", () => {
  it("nasce com gatilho completo e desenho válido", () => {
    const d = montarDisparo({
      campanhaId: ID,
      abertura: "Oi {{primeiro_nome}}",
      retomada: "Conseguiu ver?",
      retomarEmDias: 3,
      porDia: 30,
      canalId: ID,
    });
    expect(erroDoGatilho(d.trigger_config)).toBeNull();
    expect(flowGraphSchema.safeParse(d.graph).success).toBe(true);
  });

  it("ligar sem resposta também é válido", () => {
    const m = montarLigarSemResposta(ID);
    expect(erroDoGatilho(m.trigger_config)).toBeNull();
    expect(flowGraphSchema.safeParse(m.graph).success).toBe(true);
  });

  it("os modelos de cliente têm gatilho pronto", () => {
    for (const m of MODELOS_DE_AUTOMACAO) {
      const g = montarModelo(m, { canalId: ID }).trigger_config as {
        params?: { event_type?: string };
      };
      if (g.params?.event_type?.startsWith("contact.in")) {
        expect(erroDoGatilho(g), m.id).toBeNull();
      }
    }
  });
});

describe("limite por dia", () => {
  it("espalha pelo horário comercial e respeita o total", () => {
    expect(cotaDaHora(30, 0, 8)).toBe(0);
    expect(cotaDaHora(30, 0, 9)).toBe(4);
    expect(cotaDaHora(30, 28, 15)).toBe(2);
    expect(cotaDaHora(30, 30, 16)).toBe(0);
    expect(cotaDaHora(30, 0, 18)).toBe(0);
  });
});

describe("painel da lista", () => {
  it("conta abordados, respostas e ritmo", () => {
    const agora = new Date("2027-01-10T15:00:00Z");
    const p = painelDaLista(
      [
        { abordado_em: "2027-01-10T12:00:00Z", respondeu_em: null },
        { abordado_em: "2027-01-09T12:00:00Z", respondeu_em: "2027-01-09T13:00:00Z" },
        { abordado_em: "2027-01-09T14:00:00Z", respondeu_em: null },
        { abordado_em: null, respondeu_em: null },
      ],
      agora,
    );
    expect(p).toEqual({ total: 4, abordados: 3, faltam: 1, responderam: 1, hoje: 1, por_dia: 2 });
  });
});
