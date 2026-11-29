import { describe, expect, it } from "vitest";

import {
  atribuirIdsDeSubtarefa,
  editarAcaoSchema,
  hrefValido,
  mesclarCatalogo,
  proximoIdDeTarefaPropria,
  type AjusteDeAcao,
} from "./catalogo-editavel";
import { ACOES_BASE, acaoPorId } from "./trilha";

const vazio = (id: string, extra: Partial<AjusteDeAcao> = {}): AjusteDeAcao => ({
  id,
  custom: false,
  oculta: false,
  fase: null,
  area: null,
  titulo: null,
  tipo: null,
  quem: null,
  prazo: null,
  onde: null,
  href: null,
  dica: null,
  passo: null,
  motor: null,
  rapida: null,
  configuracoes: null,
  ordem: 0,
  posicao: null,
  ...extra,
});

describe("configuração do Guia: o catálogo editável", () => {
  it("sem edições, o catálogo é o de código", () => {
    expect(mesclarCatalogo(ACOES_BASE, [])).toEqual(ACOES_BASE);
  });

  it("ajusta só o que foi editado e mantém o resto da tarefa", () => {
    const base = acaoPorId("F1.ON.03")!;
    const r = mesclarCatalogo(ACOES_BASE, [
      vazio("F1.ON.03", {
        titulo: "Novo título",
        href: "/app/marketing/estrategia",
        prazo: { dias: [2, 3] },
      }),
    ]).find((x) => x.id === "F1.ON.03")!;
    expect(r.titulo).toBe("Novo título");
    expect(r.href).toBe("/app/marketing/estrategia");
    expect(r.prazo).toEqual({ dias: [2, 3] });
    expect(r.passo).toBe(base.passo);
    expect(r.area).toBe(base.area);
  });

  it("texto vazio limpa (dica, link, passo); nulo mantém", () => {
    const comDica = ACOES_BASE.find((x) => x.dica && x.passo)!;
    const r = mesclarCatalogo(ACOES_BASE, [vazio(comDica.id, { dica: "", passo: "" })]).find(
      (x) => x.id === comDica.id,
    )!;
    expect(r.dica).toBeUndefined();
    expect(r.passo).toBeUndefined();
    const igual = mesclarCatalogo(ACOES_BASE, [vazio(comDica.id)]).find(
      (x) => x.id === comDica.id,
    )!;
    expect(igual.dica).toBe(comDica.dica);
  });

  it("excluir (oculta) tira a tarefa do catálogo", () => {
    const r = mesclarCatalogo(ACOES_BASE, [vazio("F1.ON.03", { oculta: true })]);
    expect(r.some((x) => x.id === "F1.ON.03")).toBe(false);
    expect(r).toHaveLength(ACOES_BASE.length - 1);
  });

  it("tarefa nova da agência entra na fase e na área, com link e subtarefas", () => {
    const nova = vazio("F1.MK.50", {
      custom: true,
      fase: 1,
      area: "marketing",
      titulo: "Gravar o vídeo de apresentação",
      tipo: "arte",
      quem: "cliente",
      prazo: { dias: [4, 6] },
      href: "/app/marketing/cronograma",
      configuracoes: [{ id: "F1.MK.50.c1", texto: "Roteiro aprovado", href: "/app/anotacoes" }],
    });
    const r = mesclarCatalogo(ACOES_BASE, [nova]);
    const x = r.find((y) => y.id === "F1.MK.50")!;
    expect(x).toMatchObject({ propria: true, fase: 1, area: "marketing", quem: "cliente" });
    expect(x.configuracoes?.[0]?.href).toBe("/app/anotacoes");
    // fica no fim da própria área (Marketing da Fase 1), antes da área seguinte
    const ordem = r.filter((y) => y.fase === 1 && y.area === "marketing").map((y) => y.id);
    expect(ordem.at(-1)).toBe("F1.MK.50");
    const i = r.findIndex((y) => y.id === "F1.MK.50");
    expect(r[i + 1]?.area === "marketing" && r[i + 1]?.fase === 1).toBe(false);
  });

  it("tarefa nova incompleta é ignorada, e a nova escondida some", () => {
    const incompleta = vazio("F1.MK.51", { custom: true, fase: 1, area: "marketing" });
    const escondida = vazio("F1.MK.52", {
      custom: true,
      oculta: true,
      fase: 1,
      area: "marketing",
      titulo: "x",
      tipo: "ciencia",
      quem: "ambos",
      prazo: { sobDemanda: true },
    });
    expect(mesclarCatalogo(ACOES_BASE, [incompleta, escondida])).toHaveLength(ACOES_BASE.length);
  });

  it("o próximo id livre vai de 50 a 99 por fase e área", () => {
    expect(proximoIdDeTarefaPropria(1, "marketing", [])).toBe("F1.MK.50");
    expect(proximoIdDeTarefaPropria(1, "marketing", ["F1.MK.50", "F1.MK.51", "F1.ON.50"])).toBe(
      "F1.MK.52",
    );
    const todos = Array.from({ length: 50 }, (_, i) => `F2.CS.${50 + i}`);
    expect(proximoIdDeTarefaPropria(2, "cs", todos)).toBeNull();
  });

  it("subtarefas novas ganham id sem repetir os existentes", () => {
    const r = atribuirIdsDeSubtarefa("F1.ON.03", [
      { id: "F1.ON.03.c1", texto: "a" },
      { texto: "b", href: "/app/agenda" },
      { texto: "c" },
    ]);
    expect(r.map((c) => c.id)).toEqual(["F1.ON.03.c1", "F1.ON.03.c2", "F1.ON.03.c3"]);
    expect(r[1]?.href).toBe("/app/agenda");
  });

  it("link: aceita endereço do app e https; recusa javascript:, //host e http solto", () => {
    expect(hrefValido("/app/agenda")).toBe(true);
    expect(hrefValido("https://exemplo.com/x")).toBe(true);
    expect(hrefValido("")).toBe(true);
    for (const ruim of [
      "javascript:alert(1)",
      "//evil.com",
      "http://x.com",
      "app/agenda",
      "/app/a b",
    ]) {
      expect(hrefValido(ruim), ruim).toBe(false);
    }
  });

  it("o formulário de salvar: criar pede fase, área e título; área tem de existir na fase", () => {
    expect(editarAcaoSchema.safeParse({ titulo: "x" }).success).toBe(false);
    expect(editarAcaoSchema.safeParse({ fase: 1, area: "marketing", titulo: "x" }).success).toBe(
      true,
    );
    expect(editarAcaoSchema.safeParse({ fase: 1, area: "gestao", titulo: "x" }).success).toBe(
      false,
    );
    expect(editarAcaoSchema.safeParse({ id: "F1.ON.03", href: "javascript:x" }).success).toBe(
      false,
    );
    expect(editarAcaoSchema.safeParse({ id: "F1.ON.03", prazo: { dias: [5, 2] } }).success).toBe(
      false,
    );
    expect(
      editarAcaoSchema.safeParse({ id: "F1.ON.03", prazo: { recorrencia: "semanal" } }).success,
    ).toBe(true);
    expect(editarAcaoSchema.safeParse({ id: "F1.ON.03", extra: 1 }).success).toBe(false);
  });

  it("reordenar: as posições da agência mandam dentro da área; sem posição vai ao fim", () => {
    const onboarding = ACOES_BASE.filter((x) => x.fase === 1 && x.area === "onboarding").map(
      (x) => x.id,
    );
    const [a, b, c] = onboarding;
    // a 3ª tarefa vai para o topo; a 1ª e a 2ª ganham posições depois dela
    const r = mesclarCatalogo(ACOES_BASE, [
      vazio(c!, { posicao: 1 }),
      vazio(a!, { posicao: 2 }),
      vazio(b!, { posicao: 3 }),
    ]);
    const ordem = r.filter((x) => x.fase === 1 && x.area === "onboarding").map((x) => x.id);
    expect(ordem.slice(0, 3)).toEqual([c, a, b]);
    // as outras tarefas da área (sem posição) seguem depois, na ordem do catálogo
    expect(ordem.slice(3)).toEqual(onboarding.slice(3));
    // outras áreas não mudam
    const marketing = (l: typeof r) =>
      l.filter((x) => x.area === "marketing" && x.fase === 1).map((x) => x.id);
    expect(marketing(r)).toEqual(marketing([...ACOES_BASE]));
  });

  it("tarefa nova sem posição entra depois das que a agência ordenou", () => {
    const onboarding = ACOES_BASE.filter((x) => x.fase === 1 && x.area === "onboarding").map(
      (x) => x.id,
    );
    const nova = vazio("F1.ON.50", {
      custom: true,
      fase: 1,
      area: "onboarding",
      titulo: "Nova",
      tipo: "ciencia",
      quem: "ambos",
      prazo: { sobDemanda: true },
    });
    const r = mesclarCatalogo(ACOES_BASE, [vazio(onboarding[1]!, { posicao: 1 }), nova]);
    const ordem = r.filter((x) => x.fase === 1 && x.area === "onboarding").map((x) => x.id);
    expect(ordem[0]).toBe(onboarding[1]);
    expect(ordem.at(-1)).toBe("F1.ON.50");
  });
});
