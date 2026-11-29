import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { destinosDaAcao, destinosDaConfiguracao, destinosDoTexto } from "./destinos";
import { ACOES, acaoPorId } from "./trilha";

const paginaExiste = (href: string): boolean => {
  const rota = href.split("?")[0]!.replace(/^\//, ""); // "app/guia" mora em app/app/guia
  const pasta = path.join(process.cwd(), "app", rota);
  if (existsSync(path.join(pasta, "page.tsx"))) return true;
  // Estratégia › módulo: a rota é dinâmica (`[modulo]`)
  if (/^app\/guia\/ir\/(funil|criativos|cadastro|abordagem)$/.test(rota)) {
    return existsSync(
      path.join(process.cwd(), "app", "app", "guia", "ir", "[destino]", "page.tsx"),
    );
  }
  if (/^app\/guia\/configurar\/[a-z-]+$/.test(rota)) {
    return existsSync(
      path.join(process.cwd(), "app", "app", "guia", "configurar", "[chave]", "page.tsx"),
    );
  }
  return (
    /^app\/marketing\/estrategia\/[a-z-]+$/.test(rota) &&
    existsSync(
      path.join(process.cwd(), "app", "app", "marketing", "estrategia", "[modulo]", "page.tsx"),
    )
  );
};

describe("destinos das tarefas do Guia", () => {
  it("lê várias partes do 'onde' e dá endereço às que são telas do app", () => {
    expect(destinosDoTexto("Estratégia › Mapeamento do funil; Agenda")).toEqual([
      {
        rotulo: "Estratégia › Mapeamento do funil",
        href: "/app/marketing/estrategia/mapeamento-do-funil",
      },
      { rotulo: "Agenda", href: "/app/agenda" },
    ]);
    expect(destinosDoTexto("Fora do sistema")).toEqual([{ rotulo: "Fora do sistema", href: null }]);
    expect(destinosDoTexto("Agentes de IA (hoje pausada)")[0]?.href).toBe("/app/ai/agents");
  });

  it("todo endereço aponta para uma página que existe", () => {
    const todos = new Set<string>();
    for (const a of ACOES) {
      for (const d of destinosDaAcao(a)) if (d.href) todos.add(d.href);
      for (const c of a.configuracoes ?? []) {
        for (const d of destinosDaConfiguracao(c, a)) if (d.href) todos.add(d.href);
      }
    }
    expect(todos.size).toBeGreaterThan(10);
    const quebrados = [...todos].filter((h) => !paginaExiste(h));
    expect(quebrados).toEqual([]);
  });

  it("a configuração leva à tela do passo que o app lê (agenda conectada → agenda)", () => {
    const a = acaoPorId("F1.VE.01")!;
    const c = a.configuracoes!.find((x) => x.passo === "P43")!;
    const d = destinosDaConfiguracao(c, a);
    expect(d[0]?.href).toMatch(/^\/app\//);
  });

  it("configuração sem passo nem destino próprio herda os destinos da ação", () => {
    const a = acaoPorId("F2.CS.03")!;
    const c = a.configuracoes![0]!;
    expect(destinosDaConfiguracao(c, a)).toEqual(destinosDaAcao(a));
  });

  it("toda ação e toda configuração tem ao menos um destino (mesmo que só texto)", () => {
    for (const a of ACOES) {
      expect(destinosDaAcao(a).length, a.id).toBeGreaterThan(0);
      for (const c of a.configuracoes ?? []) {
        expect(destinosDaConfiguracao(c, a).length, c.id).toBeGreaterThan(0);
      }
    }
  });

  it("as configurações com página dentro do Guia levam para ela, antes da tela oficial", () => {
    const a = acaoPorId("F1.ON.01")!;
    const empresa = a.configuracoes!.find((c) => c.passo === "P00.2")!;
    expect(destinosDaConfiguracao(empresa, a)).toEqual([
      { rotulo: "Dados da empresa", href: "/app/guia/configurar/empresa" },
    ]);
    const equipe = a.configuracoes!.find((c) => c.passo === "P00.4")!;
    expect(destinosDaConfiguracao(equipe, a)[0]?.href).toBe("/app/guia/configurar/equipe");
    const v = acaoPorId("F1.VE.01")!;
    const horarios = v.configuracoes!.find((c) => c.passo === "P42")!;
    expect(destinosDaConfiguracao(horarios, v)[0]?.href).toBe("/app/guia/configurar/horarios");
  });

  it("o funil leva à campanha (aba do funil), não a uma tela solta do CRM", () => {
    const a = acaoPorId("F1.MK.01")!;
    for (const c of a.configuracoes!) {
      const d = destinosDaConfiguracao(c, a);
      expect(d[0]?.href, c.id).toBe("/app/guia/ir/funil");
      expect(d[0]?.rotulo).toBe("Campanhas › Funil de conversão");
    }
    // "Próximo passo padrão por etapa" em outras ações também edita o funil da campanha
    const v = acaoPorId("F1.VE.01")!;
    const proximo = v.configuracoes!.find((c) => c.passo === "P41")!;
    expect(destinosDaConfiguracao(proximo, v)[0]?.href).toBe("/app/guia/ir/funil");
    expect(destinosDoTexto("CRM › Funis")[0]?.href).toBe("/app/guia/ir/funil");
  });

  it("criativos e cadastro de campanha abrem a aba certa da campanha", () => {
    expect(destinosDoTexto("Campanhas › Criativos")[0]?.href).toBe("/app/guia/ir/criativos");
    expect(destinosDoTexto("Campanhas › Cadastro")[0]?.href).toBe("/app/guia/ir/cadastro");
  });

  it("agenda, conexões e abas da campanha: cada passo leva à página certa", () => {
    const v = acaoPorId("F1.VE.01")!;
    const porPasso = (passo: string, acao = v) =>
      destinosDaConfiguracao(
        acao.configuracoes!.find((c) => c.passo === passo)!,
        acao,
      ).map((d) => d.href);
    expect(porPasso("P43")).toEqual(["/app/guia/configurar/agenda"]);
    // tipos de reunião e horários: as duas páginas, horários primeiro
    expect(porPasso("P42")).toEqual([
      "/app/guia/configurar/horarios",
      "/app/guia/configurar/agenda",
    ]);
    expect(porPasso("P34")).toEqual(["/app/guia/configurar/conexoes"]);
    const mk04 = acaoPorId("F1.MK.04")!;
    expect(porPasso("P32", mk04)).toEqual(["/app/guia/configurar/conexoes"]);
    expect(porPasso("P33", mk04)).toEqual(["/app/guia/configurar/conexoes"]);
    const mk07 = acaoPorId("F1.MK.07")!;
    expect(porPasso("P51", mk07)).toEqual(["/app/guia/ir/criativos"]);
    expect(porPasso("P54", mk07)).toEqual(["/app/guia/ir/abordagem"]);
    const mo = acaoPorId("F2.MO.15")!;
    expect(porPasso("P52", mo)).toEqual(["/app/guia/ir/cadastro"]);
    expect(porPasso("P53", mo)).toEqual(["/app/guia/ir/cadastro"]);
  });
});
