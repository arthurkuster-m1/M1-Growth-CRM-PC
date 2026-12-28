import { describe, expect, it } from "vitest";

import { FLUXO_MODELO } from "@/lib/agenda/anti-no-show";
import { erroDoGatilho } from "@/lib/automation/gatilho-do-fluxo";
import { flowGraphSchema } from "@/lib/followup/graph-schema";

import { montarAntiNoShow } from "./anti-no-show-automacoes";
import { lerGatilhoChegando } from "./horario-chegando";

describe("anti no-show como automações", () => {
  const plano = {
    nome: "Anti no-show",
    tipos: ["Consulta", "Retorno"],
    ligarHorasAntes: FLUXO_MODELO.call_hours_before,
    tagConfirmou: FLUXO_MODELO.confirm_tag,
    tagFaltou: FLUXO_MODELO.no_show_tag,
    remarcarDias: FLUXO_MODELO.remarcar_days,
    tentativas: FLUXO_MODELO.remarcar_attempts,
    intervaloDias: FLUXO_MODELO.remarcar_interval_days,
  };

  it("monta as três automações com gatilho e desenho válidos", () => {
    const tudo = montarAntiNoShow(plano);
    expect(tudo).toHaveLength(3);
    for (const a of tudo) {
      expect(erroDoGatilho(a.trigger_config), a.nome).toBeNull();
      expect(flowGraphSchema.safeParse(a.graph).success, a.nome).toBe(true);
    }
  });

  it("parte desligada não vira automação", () => {
    const so = montarAntiNoShow({
      ...plano,
      ligarHorasAntes: null,
      tagConfirmou: " ",
      tagFaltou: "",
    });
    expect(so.map((a) => a.nome)).toEqual(["Anti no-show: faltou"]);
  });

  it("o gatilho incompleto cai no padrão", () => {
    expect(lerGatilhoChegando(null)).toEqual({ horas: 3, soSemConfirmacao: true });
  });
});
