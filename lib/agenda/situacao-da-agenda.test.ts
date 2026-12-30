import { describe, expect, it } from "vitest";

import { atendentesComAPessoa, type MatrizDeAtendentes } from "@/components/agenda/equipe-hooks";

import { comHorariosDoTipo, horariosDoTipoSchema, lerHorariosDoTipo } from "./horarios-do-tipo";
import { cruzarFaixas, horariosLivres } from "./horarios-livres";
import { passoQueFalta, situacaoDoTipo } from "./situacao-da-agenda";
import { linhasDaSemana, semanaParaEditar, uteisIguais } from "./semana-de-trabalho";
import { foiExcluido, slugDeExcluido } from "./tipo-excluido";

const seg = (start: string, end: string) => ({ dow: 1, start, end });

describe("o que falta para um tipo ter horário", () => {
  it("cada situação tem o seu nome", () => {
    expect(situacaoDoTipo(null, [])).toBe("sem-atendente");
    expect(situacaoDoTipo(null, [[]])).toBe("sem-horario");
    expect(situacaoDoTipo(null, [[], [seg("09:00", "12:00")]])).toBe("pronto");
    expect(situacaoDoTipo([seg("14:00", "17:00")], [[seg("09:00", "12:00")]])).toBe(
      "sem-cruzamento",
    );
    expect(situacaoDoTipo([seg("11:00", "17:00")], [[seg("09:00", "12:00")]])).toBe("pronto");
  });

  it("o evento traz o próprio horário: basta ter quem atenda", () => {
    expect(situacaoDoTipo(null, [], true)).toBe("sem-atendente");
    expect(situacaoDoTipo(null, [[]], true)).toBe("pronto");
    expect(passoQueFalta({ comHorario: 0, tiposProntos: 1 })).toBeNull();
  });

  it("o guia pede primeiro quem atende, depois o tipo, e nunca obriga o Google", () => {
    expect(passoQueFalta({ comHorario: 0, tiposProntos: 0 })).toBe("atendentes");
    expect(passoQueFalta({ comHorario: 1, tiposProntos: 0 })).toBe("tipos");
    expect(passoQueFalta({ comHorario: 1, tiposProntos: 1 })).toBeNull();
  });
});

describe("o horário do próprio tipo", () => {
  it("grava só o dele e preserva o resto das configurações", () => {
    const antes = { cor: "azul", horarios_por_tipo: { b: [seg("08:00", "09:00")] } };
    const depois = comHorariosDoTipo(antes, "a", [seg("14:00", "17:00")]);
    expect(depois.cor).toBe("azul");
    expect(lerHorariosDoTipo(depois, "a")).toEqual([seg("14:00", "17:00")]);
    expect(lerHorariosDoTipo(depois, "b")).toEqual([seg("08:00", "09:00")]);
    expect(lerHorariosDoTipo(comHorariosDoTipo(depois, "a", null), "a")).toBeNull();
  });

  it("lixo guardado vale como sem limite; lista vazia é recusada na entrada", () => {
    expect(lerHorariosDoTipo({ horarios_por_tipo: { a: "x" } }, "a")).toBeNull();
    expect(lerHorariosDoTipo(null, "a")).toBeNull();
    expect(horariosDoTipoSchema.safeParse([]).success).toBe(false);
  });

  it("só estreita: o que se oferece é o cruzamento com o horário de quem atende", () => {
    expect(cruzarFaixas([{ inicio: 540, fim: 720 }], [{ inicio: 660, fim: 1020 }])).toEqual([
      { inicio: 660, fim: 720 },
    ]);
    expect(cruzarFaixas([{ inicio: 540, fim: 720 }], [{ inicio: 720, fim: 800 }])).toEqual([]);

    // 2026-03-09 é uma segunda-feira.
    const livres = (janelas: ReturnType<typeof seg>[] | null) =>
      horariosLivres({
        jornada: { timezone: "UTC", windows: [seg("09:00", "12:00")] },
        excecoes: [],
        ocupados: [],
        tipo: {
          duracaoMin: 60,
          bufferAntesMin: 0,
          bufferDepoisMin: 0,
          avisoMinimoMin: 0,
          janelaDias: 60,
          janelas,
        },
        de: new Date("2026-03-09T00:00:00Z"),
        ate: new Date("2026-03-10T00:00:00Z"),
        agora: new Date("2026-03-08T00:00:00Z"),
      }).map((s) => s.inicio.toISOString().slice(11, 16));
    expect(livres(null)).toEqual(["09:00", "10:00", "11:00"]);
    expect(livres([seg("11:00", "17:00")])).toEqual(["11:00"]);
    expect(livres([{ dow: 2, start: "09:00", end: "12:00" }])).toEqual([]);
  });
});

describe("ligar e desligar uma pessoa de um tipo", () => {
  const matriz: MatrizDeAtendentes = {
    tabela_existe: true,
    tipos: [
      { id: "t", nome: "Reunião", responsavel_padrao: null },
      { id: "u", nome: "Visita", responsavel_padrao: "ana" },
    ],
    matriz: [
      { event_type_id: "t", user_id: "ana", priority: 10, is_active: true },
      { event_type_id: "t", user_id: "saiu", priority: 20, is_active: true },
    ],
    membros: [
      { user_id: "ana", role: "agent" },
      { user_id: "bia", role: "agent" },
    ],
    com_google: [],
  };

  it("nada muda = nada a gravar", () => {
    expect(atendentesComAPessoa(matriz, "t", "ana", true)).toBeNull();
    expect(atendentesComAPessoa(matriz, "t", "bia", false)).toBeNull();
  });

  it("entra sem mexer na prioridade dos outros, e quem saiu da empresa não vai junto", () => {
    expect(atendentesComAPessoa(matriz, "t", "bia", true)).toEqual([
      { user_id: "ana", priority: 10 },
      { user_id: "bia" },
    ]);
  });

  it("o responsável padrão continua quando entra a segunda pessoa", () => {
    expect(atendentesComAPessoa(matriz, "u", "bia", true)).toEqual([
      { user_id: "ana" },
      { user_id: "bia" },
    ]);
  });
});

it("o endereço do tipo excluído é reconhecido, e nenhum outro é", () => {
  expect(foiExcluido(slugDeExcluido("x"))).toBe(true);
  expect(foiExcluido("excluido")).toBe(false);
  expect(foiExcluido(null)).toBe(false);
});

it("segunda a sexta cabem numa linha só quando o horário é o mesmo", () => {
  const uteis = [1, 2, 3, 4, 5].map((dow) => ({ dow, start: "09:00", end: "18:00" }));
  const iguais = semanaParaEditar(uteis);
  expect(uteisIguais(iguais)).toBe(true);
  expect(linhasDaSemana(iguais, true).map((l) => l.nome)).toEqual([
    "Segunda a sexta",
    "Sábado",
    "Domingo",
  ]);
  expect(linhasDaSemana(iguais, false)).toHaveLength(7);
  expect(uteisIguais(semanaParaEditar(uteis.slice(1)))).toBe(false);
});
