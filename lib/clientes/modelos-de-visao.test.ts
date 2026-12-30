import { describe, expect, it } from "vitest";

import { aplicarConsulta, type CampoConsultavel } from "@/lib/motor/consulta";
import { preferenciasDaTabelaSchema } from "@/lib/motor/layout";

import { MODELO_MEUS_LEADS, MODELO_RADAR, MODELOS_DA_LISTA_UNICA } from "./modelos-de-visao";

type Linha = { nome: string; radar: string | undefined };

const BALDES = ["critico", "em_risco", "em_voo", "em_dia"];
const CAMPOS: CampoConsultavel<Linha>[] = [
  {
    id: "radar",
    tipo: "opcao",
    valorDe: (l) => l.radar,
    ordemDoValor: (v) => BALDES.indexOf(v),
  },
];

describe("modelo de visão: Radar", () => {
  it("é uma config válida de aba salva", () => {
    expect(preferenciasDaTabelaSchema.safeParse(MODELO_RADAR.config).success).toBe(true);
  });

  it("mostra só crítico e em risco, o mais urgente primeiro", () => {
    const linhas: Linha[] = [
      { nome: "A", radar: "em_dia" },
      { nome: "B", radar: "em_risco" },
      { nome: "C", radar: "em_voo" },
      { nome: "D", radar: "critico" },
      { nome: "E", radar: undefined },
    ];
    const { linhas: vistas } = aplicarConsulta(linhas, CAMPOS, MODELO_RADAR.config, {
      hoje: "2026-10-18",
    });
    expect(vistas.map((l) => l.nome)).toEqual(["D", "B"]);
  });
});

describe("modelo de visão: Meus leads", () => {
  type Lead = { nome: string; dono: string | undefined };
  const campos: CampoConsultavel<Lead>[] = [
    { id: "responsavel", tipo: "opcao", valorDe: (l) => l.dono },
  ];
  const leads: Lead[] = [
    { nome: "A", dono: "ana" },
    { nome: "B", dono: "beto" },
    { nome: "C", dono: undefined },
  ];
  const ver = (eu: string) =>
    aplicarConsulta(leads, campos, MODELO_MEUS_LEADS.config, { hoje: "2026-12-30", eu }).linhas.map(
      (l) => l.nome,
    );

  it("é uma config válida, e a mesma aba mostra a cada pessoa os leads dela", () => {
    expect(preferenciasDaTabelaSchema.safeParse(MODELO_MEUS_LEADS.config).success).toBe(true);
    expect(ver("ana")).toEqual(["A"]);
    expect(ver("beto")).toEqual(["B"]);
  });

  it("está no + da lista única, com o responsável à vista", () => {
    const naUnica = MODELOS_DA_LISTA_UNICA.find((m) => m.id === "meus-leads");
    expect(naUnica?.config.visiveis?.responsavel).toBe(true);
    expect(naUnica?.config.filtros).toEqual(MODELO_MEUS_LEADS.config.filtros);
  });
});
