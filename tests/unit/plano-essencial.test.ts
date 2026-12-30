import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { NAV_CATALOG } from "@/lib/navigation/catalogo";
import {
  combinarInterfaces,
  destinosDaInterface,
  homeDaInterface,
  INTERFACE_DO_ESSENCIAL,
} from "@/lib/navigation/interface";
import { MENU_DO_ESSENCIAL } from "@/lib/navigation/menu-do-essencial";
import { DESTINOS_DO_ESSENCIAL, lerPlano, planoPermite } from "@/lib/plano/planos";
import { planoDaSessao } from "@/lib/plano/sessao";
import { empresasNoEssencial, planoDaOrganizacao, soDoPlanoCompleto } from "@/lib/plano/servidor";
import { updateTenantSchema } from "@/lib/schemas/tenant-update";

function rotas(raiz: string, arquivo: string): string[] {
  const achadas: string[] = [];
  const andar = (dir: string, caminho: string) => {
    if (existsSync(join(dir, arquivo))) achadas.push(caminho);
    for (const nome of readdirSync(dir)) {
      if (statSync(join(dir, nome)).isDirectory()) andar(join(dir, nome), `${caminho}/${nome}`);
    }
  };
  andar(raiz, "");
  return achadas;
}

describe("o que cada plano abre", () => {
  it("o Completo abre tudo, e o que não é da empresa passa nos dois", () => {
    for (const p of ["/app/inbox", "/app/financas", "/api/v1/ai/agents", "/app/area-nova"]) {
      expect(planoPermite("completo", p)).toBe(true);
    }
    for (const p of ["/login", "/", "/admin/tenants", "/api/mcp", "/legal/terms"]) {
      expect(planoPermite("essencial", p)).toBe(true);
    }
  });

  it("o Essencial abre as portas do menu e o que mora dentro delas", () => {
    for (const { href } of MENU_DO_ESSENCIAL) expect(planoPermite("essencial", href)).toBe(true);
    for (const p of ["/app", "/app/contacts/1", "/app/site/1", "/app/settings", "/app/plano"]) {
      expect(planoPermite("essencial", p)).toBe(true);
    }
    for (const p of [
      "/api/v1/agenda/tipos",
      "/api/v1/contacts",
      "/api/v1/leads/1/move",
      "/api/v1/marketing/landing-pages/1",
      "/api/v1/marketing/pages",
    ]) {
      expect(planoPermite("essencial", p)).toBe(true);
    }
  });

  it("o Essencial fecha o resto, inclusive área que ainda não existe", () => {
    for (const p of [
      "/app/kanban",
      "/app/pipelines/1",
      "/api/v1/demand-campaigns",
      "/api/v1/marketing/pages/estrategia",
      "/app/marketing/estrategia",
      "/app/settings/api-tokens",
      "/app/area-nova",
      "/api/v1/ai/agents",
      "/api/v1/area-nova",
      // parecido no nome não é a mesma área
      "/app/agendamentos",
      "/api/v1/leads-novos",
    ]) {
      expect(planoPermite("essencial", p), p).toBe(false);
    }
  });

  it("o Google Agenda é só do Completo", () => {
    expect(planoPermite("essencial", "/api/v1/agenda/google/connect")).toBe(false);
    expect(planoPermite("essencial", "/api/v1/agenda/google")).toBe(false);
    expect(planoPermite("completo", "/api/v1/agenda/google/connect")).toBe(true);
  });

  it("o WhatsApp do Essencial conecta o número, e só isso", () => {
    const raiz = "/api/v1/channel-sessions";
    for (const p of ["", "/1", "/1/qr", "/1/pairing-code", "/1/reconnect", "/1/ai-access"]) {
      expect(planoPermite("essencial", raiz + p), p).toBe(true);
    }
    for (const p of ["/disabled", "/1/disabled", "/1/groups", "/1/acervo"]) {
      expect(planoPermite("essencial", raiz + p), p).toBe(false);
      expect(planoPermite("completo", raiz + p), p).toBe(true);
    }
    expect(planoPermite("essencial", "/app/connections")).toBe(false);
  });

  it("valor ausente ou estranho vale Completo", () => {
    expect([undefined, null, "", "premium", "essencial"].map(lerPlano)).toEqual([
      "completo",
      "completo",
      "completo",
      "completo",
      "essencial",
    ]);
  });
});

describe("a trava cobre o app inteiro", () => {
  // Rota de `/api/v1` fora do Essencial sem o portão de sessão: só estas, chamadas de fora do app
  // (página de saída de anúncio, retorno do Google), sem sessão de empresa para barrar.
  const SEM_SESSAO = [
    "/agenda/google/callback",
    "/anuncios/google/[org]",
    "/anuncios/meta/[org]",
    "/plataformas-de-anuncio/google/callback",
    "/rastreio/[id]",
  ];
  // Todos passam por `requireRole`/`orgAtivaDaApi`, onde mora o portão do plano. A exceção é
  // `requireExtensionPlatform`: extensões são da instalação inteira, só o dono da plataforma entra.
  const PORTAO =
    /requireRole\(|orgAtivaDaApi\(|resolveAuthDual\(|requireExtensionPlatform\(|portaDasListas\(|recusaDeLeitura\(|portaDeVendas\(|autorizar(Campanhas|Revisao|Financas|Guia|Conteudo|Cronograma)\(/;

  it("toda API fechada no Essencial passa pelo portão", () => {
    const raiz = join(process.cwd(), "app/api/v1");
    const soltas = rotas(raiz, "route.ts").filter(
      (r) =>
        !planoPermite("essencial", `/api/v1${r}`) &&
        !SEM_SESSAO.includes(r) &&
        !PORTAO.test(readFileSync(join(raiz, r, "route.ts"), "utf8")),
    );
    expect(soltas).toEqual([]);
  });

  it("as páginas abertas no Essencial são estas (página nova nasce fechada)", () => {
    const abertas = new Set(
      rotas(join(process.cwd(), "app/app"), "page.tsx")
        .map((r) => `/app${r}`)
        .filter((r) => planoPermite("essencial", r))
        .map((r) => r.split("/").slice(0, 3).join("/")),
    );
    expect([...abertas].sort()).toEqual([
      "/app",
      "/app/agencia",
      "/app/agenda",
      "/app/clientes",
      "/app/contacts",
      "/app/inbox",
      "/app/inicio",
      "/app/leads",
      "/app/lgpd",
      "/app/plano",
      "/app/settings",
      "/app/site",
      "/app/team",
    ]);
  });

  it("nenhuma porta do menu do Essencial leva a uma página fechada", () => {
    const hrefs = NAV_CATALOG.map((d) => d.href as string);
    for (const href of DESTINOS_DO_ESSENCIAL) {
      expect(hrefs).toContain(href);
      expect(planoPermite("essencial", href), href).toBe(true);
    }
    for (const { href } of MENU_DO_ESSENCIAL) expect(DESTINOS_DO_ESSENCIAL).toContain(href);
  });
});

describe("o menu do Essencial", () => {
  it("mostra só as portas do plano, e começa no Início", () => {
    const vistos = destinosDaInterface(INTERFACE_DO_ESSENCIAL, false, "admin").map((d) => d.href);
    expect(vistos.every((h) => (DESTINOS_DO_ESSENCIAL as readonly string[]).includes(h))).toBe(
      true,
    );
    for (const { href } of MENU_DO_ESSENCIAL) expect(vistos).toContain(href);
    expect(homeDaInterface(INTERFACE_DO_ESSENCIAL, false, "agent")).toBe("/app/inicio");
  });

  it("a escolha feita para a pessoa continua valendo dentro do plano", () => {
    const soAgenda = combinarInterfaces(INTERFACE_DO_ESSENCIAL, {
      preset: "completa",
      destinos: ["/app/agenda", "/app/marketing/estrategia"],
    });
    expect(soAgenda.destinos).toEqual(["/app/agenda"]);
  });
});

/** Um banco de mentira que devolve sempre a mesma resposta, em qualquer consulta. */
function banco(resposta: { data?: unknown; error?: unknown }) {
  const elo: Record<string, unknown> = {
    then: (ok: (v: unknown) => unknown) => Promise.resolve(resposta).then(ok),
    maybeSingle: () => Promise.resolve(resposta),
  };
  for (const m of ["select", "eq", "in"]) elo[m] = () => elo;
  return { from: () => elo, rpc: vi.fn(() => Promise.resolve(resposta)) } as never;
}

describe("a leitura do plano", () => {
  it("lê o plano da empresa", async () => {
    expect(await planoDaOrganizacao(banco({ data: { plano: "essencial" } }), "a")).toBe(
      "essencial",
    );
  });

  it("banco sem a coluna, ou fora do ar, não tranca ninguém", async () => {
    const semColuna = banco({ data: null, error: { code: "42703" } });
    expect(await planoDaOrganizacao(semColuna, "a")).toBe("completo");
    expect(await planoDaSessao(semColuna, { userId: "u" })).toBe("completo");
    expect(await empresasNoEssencial(semColuna, ["a"])).toEqual(new Set());
    const caiu = {
      from: () => {
        throw new Error("rede");
      },
    } as never;
    expect(await planoDaOrganizacao(caiu, "a")).toBe("completo");
  });

  it("a sessão só manda ao banco um id de empresa bem formado", async () => {
    const db = banco({ data: "essencial" }) as unknown as { rpc: ReturnType<typeof vi.fn> };
    expect(await planoDaSessao(db as never, { userId: "u", empresaPedida: "x' or 1=1" })).toBe(
      "essencial",
    );
    expect(db.rpc).toHaveBeenCalledWith("fn_plano_da_sessao", { p_org: null });
  });

  it("a rotina do Google pula as empresas no Essencial", async () => {
    const linhas = [{ organization_id: "a" }, { organization_id: "b" }];
    expect(await soDoPlanoCompleto(banco({ data: [{ id: "a" }] }), linhas)).toEqual([
      { organization_id: "b" },
    ]);
  });
});

describe("a troca do plano pela administração", () => {
  it("aceita só os dois planos", () => {
    expect(updateTenantSchema.safeParse({ plano: "essencial" }).success).toBe(true);
    expect(updateTenantSchema.safeParse({ plano: "gratis" }).success).toBe(false);
  });
});

describe("o Inbox no Essencial", () => {
  it("abre as conversas e fecha o que é da IA", () => {
    for (const p of [
      "/app/inbox",
      "/app/inbox/1",
      "/app/inbox/configuracoes",
      "/api/v1/conversations",
      "/api/v1/conversations/1/messages",
      "/api/v1/conversations/1/claim",
      "/api/v1/messages",
      "/api/v1/message-templates",
      "/api/v1/conversation-tags",
      "/api/v1/inbox/configuracoes",
    ]) {
      expect(planoPermite("essencial", p), p).toBe(true);
    }
    for (const p of [
      "/api/v1/conversations/1/draft-reply",
      "/api/v1/conversations/1/pause-ai",
      "/api/v1/conversations/1/reactivate-bot",
      "/api/v1/ai/automatico-ativo",
      "/api/v1/voice/calls",
      "/app/templates",
    ]) {
      expect(planoPermite("essencial", p), p).toBe(false);
      expect(planoPermite("completo", p), p).toBe(true);
    }
  });

  it("a barra do celular tem cinco portas; a que sobra fica em Mais", () => {
    expect(MENU_DO_ESSENCIAL.filter((p) => !p.foraDaBarra)).toHaveLength(5);
  });
});
