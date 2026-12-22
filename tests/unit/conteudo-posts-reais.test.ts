import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * O caminho inteiro dos posts reais sobre um banco em memória: conectar, ler, ligar, somar nos
 * Resultados e desligar. As redes são simuladas; a leitura delas tem teste próprio.
 */
type Linha = Record<string, unknown>;
const ORG = "11111111-1111-4111-8111-111111111111";
const OUTRA = "99999999-9999-4999-8999-999999999999";
const PECA = "22222222-2222-4222-8222-222222222222";
const PECA2 = "22222222-2222-4222-8222-222222222223";
const AGORA = "2026-12-22T15:00:00.000Z";

const cena = vi.hoisted(() => ({
  gerente: true,
  /** O cliente aberto no Modo agência, quando há um. */
  aberto: null as unknown,
  banco: {} as Record<string, Record<string, unknown>[]>,
  rede: { contas: vi.fn(), listar: vi.fn(), numeros: vi.fn() },
  conta: 0,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: async () => null }));
vi.mock("@/lib/audit", () => ({ audit: async () => undefined }));
vi.mock("@/lib/auth/cron-auth", () => ({ autorizaCron: () => true }));
vi.mock("@/lib/agencia/cliente-da-requisicao", () => ({
  clienteDaRequisicao: async () => cena.aberto,
  ehRecusa: () => false,
}));
vi.mock("@/lib/webhooks/secrets", () => ({
  encryptWebhookSecret: async (_: unknown, s: string) => `cifrado:${s}`,
  decryptWebhookSecret: async (_: unknown, s: string) => s.replace("cifrado:", ""),
}));
vi.mock("@/lib/redes-sociais", () => ({ leitorDa: () => cena.rede }));
vi.mock("@/lib/auth/require-role", () => ({
  requireRole: async (papel: string) =>
    papel === "manager" && !cena.gerente
      ? { ok: false, response: new Response(null, { status: 403 }) }
      : {
          ok: true,
          user: { id: "u", full_name: "Ana", idioma: "pt-BR", is_platform_admin: false },
          org: { orgId: "11111111-1111-4111-8111-111111111111", role: "manager" },
        },
}));

/** O mínimo do cliente do banco que estas rotas usam, com os filtros valendo de verdade. */
const cliente = vi.hoisted(() => () => ({
  from: (tabela: string) => {
    type L = Record<string, unknown>;
    const linhas = (cena.banco[tabela] ??= []);
    const filtros: ((l: L) => boolean)[] = [];
    let acao: "ler" | "mudar" | "tirar" = "ler";
    let mudanca: L = {};
    let gravadas: L[] | null = null;
    let teto = Infinity;
    const texto = (v: unknown) => String(v ?? "");
    const rodar = () => {
      const achadas = gravadas ?? linhas.filter((l) => filtros.every((f) => f(l)));
      if (acao === "mudar") for (const l of achadas) Object.assign(l, mudanca);
      if (acao === "tirar") cena.banco[tabela] = linhas.filter((l) => !achadas.includes(l));
      return achadas.slice(0, teto).map((l) => ({ ...l }));
    };
    const um = async () => ({ data: rodar()[0] ?? null, error: null });
    const guardar = (novas: L | L[], chave: string[]) => {
      gravadas = [novas].flat().map((n) => {
        const velha = linhas.find((l) => chave.length > 0 && chave.every((k) => l[k] === n[k]));
        if (velha) return Object.assign(velha, n);
        const id = `33333333-3333-4333-8333-${String(++cena.conta).padStart(12, "0")}`;
        const nova = { id, peca_id: null, numeros: {}, lido_em: null, ...n };
        linhas.push(nova);
        return nova;
      });
      return q;
    };
    const q: Record<string, unknown> = {
      then: (ok: (r: unknown) => unknown) =>
        Promise.resolve({ data: rodar(), error: null }).then(ok),
      single: um,
      maybeSingle: um,
      select: () => q,
      order: () => q,
      range: () => q,
      limit: (n: number) => ((teto = n), q),
      eq: (k: string, v: unknown) => (filtros.push((l) => l[k] === v), q),
      in: (k: string, v: unknown[]) => (filtros.push((l) => v.includes(l[k])), q),
      not: (k: string) => (filtros.push((l) => l[k] != null), q),
      gte: (k: string, v: string) => (filtros.push((l) => texto(l[k]) >= v), q),
      lt: (k: string, v: string) => (filtros.push((l) => texto(l[k]) < v), q),
      or: (regra: string) => {
        const [, campo, op, valor] = /(?:^|,)(\w+)\.(lt|gte)\.([^,]+)/.exec(regra)!;
        filtros.push(
          (l) =>
            l[campo!] == null ||
            (op === "lt" ? texto(l[campo!]) < valor! : texto(l[campo!]) >= valor!),
        );
        return q;
      },
      update: (m: L) => ((acao = "mudar"), (mudanca = m), q),
      delete: () => ((acao = "tirar"), q),
      insert: (n: L) => guardar(n, []),
      upsert: (n: L | L[], o: { onConflict: string }) => guardar(n, o.onConflict.split(",")),
    };
    return q;
  },
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: cliente }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => cliente() }));

import { GET as rodarCron } from "@/app/api/v1/cron/conteudo-posts/route";
import { DELETE as desconectar } from "@/app/api/v1/marketing/conteudo/contas/[id]/route";
import { GET as contas, POST as conectar } from "@/app/api/v1/marketing/conteudo/contas/route";
import { PATCH as ligar } from "@/app/api/v1/marketing/conteudo/posts/[id]/route";
import { GET as posts, POST as ligarLink } from "@/app/api/v1/marketing/conteudo/posts/route";
import { FalhaDaRede } from "@/lib/redes-sociais/tipos";

const pedido = (corpo?: unknown) =>
  new Request("http://x/", corpo ? { method: "POST", body: JSON.stringify(corpo) } : {}) as never;
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const tabela = (t: string) => (cena.banco[t] ??= []);
const dados = async (r: Response) => ((await r.json()) as { data: Record<string, never> }).data;
const nums = (alcance: number) => ({
  visualizacoes: alcance * 2,
  alcance,
  curtidas: 1,
  comentarios: 0,
  compartilhamentos: 0,
  salvamentos: 0,
});
const naRede = (n: number, publicado_em: string) => ({
  externo_id: `${n}`,
  codigo: `cod${n}`,
  url: `https://www.instagram.com/reel/cod${n}/`,
  legenda: `Post ${n}\nresto`,
  formato: "video_curto",
  publicado_em,
});
const LINK = "https://www.instagram.com/reel/cod1/?igsh=1";
const CONEXAO = { rede: "instagram", segredo: "token-secreto-123", conta_id: "17" };
const resultados = () =>
  tabela("conteudo_resultados").map((r) => [r.peca_id, r.janela, r.alcance, r.automatico]);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(AGORA), toFake: ["Date"] });
  cena.gerente = true;
  cena.aberto = null;
  const peca = (id: string, organization_id: string): Linha => ({
    id,
    organization_id,
    titulo: "Peça",
    status: "aprovado",
    canais: [],
    data_prevista: null,
    blocos: [],
    criativos: [],
  });
  cena.banco = {
    organizations: [{ id: ORG, timezone: "America/Sao_Paulo" }],
    conteudo_pecas: [
      peca(PECA, ORG),
      peca(PECA2, ORG),
      peca("22222222-2222-4222-8222-222222222229", OUTRA),
    ],
  };
  cena.rede.contas.mockReset().mockResolvedValue([{ id: "17", nome: "@loja" }]);
  cena.rede.listar
    .mockReset()
    .mockResolvedValue([
      naRede(1, "2026-12-22T01:00:00.000Z"),
      naRede(2, "2026-06-01T12:00:00.000Z"),
    ]);
  cena.rede.numeros.mockReset().mockImplementation(async (_: string, ids: string[]) => ({
    lidos: new Map(ids.map((i) => [i, nums(100)])),
    falha: null,
  }));
});

describe("conectar", () => {
  it("o cliente não vê, não conecta e não liga", async () => {
    cena.gerente = false;
    const r = [
      await contas(),
      await conectar(pedido(CONEXAO)),
      await posts(pedido()),
      await ligarLink(pedido({ url: LINK, peca_id: PECA })),
      await ligar(pedido({ peca_id: PECA }), ctx(PECA)),
      await desconectar(pedido(), ctx(PECA)),
    ];
    expect(r.map((x) => x.status)).toEqual([403, 403, 403, 403, 403, 403]);
    expect(cena.rede.contas).not.toHaveBeenCalled();
  });

  it("no Modo agência vale o papel no cliente aberto, não o da empresa da sessão", async () => {
    cena.aberto = { orgId: OUTRA, podeEditar: false, supabase: cliente() };
    expect((await contas()).status).toBe(403);
    cena.aberto = { orgId: OUTRA, podeEditar: true, supabase: cliente() };
    await conectar(pedido(CONEXAO));
    expect(tabela("conteudo_contas").map((c) => c.organization_id)).toEqual([OUTRA]);
    expect((await contas()).status).toBe(200);
  });

  it("sem escolher a conta só lista, sem guardar nada", async () => {
    const r = await conectar(pedido({ ...CONEXAO, conta_id: undefined }));
    expect(await dados(r)).toEqual({ contas: [{ id: "17", nome: "@loja" }], conectada: null });
    expect(tabela("conteudo_contas")).toEqual([]);
  });

  it("conta que a chave não alcança é recusada", async () => {
    expect((await conectar(pedido({ ...CONEXAO, conta_id: "18" }))).status).toBe(422);
    expect(tabela("conteudo_contas")).toEqual([]);
  });

  it("guarda a chave cifrada, traz os posts e nunca devolve a chave", async () => {
    const r = await conectar(pedido(CONEXAO));
    expect(r.status).toBe(200);
    expect(await r.text()).not.toContain("token-secreto");
    expect(tabela("conteudo_contas")[0]).toMatchObject({
      organization_id: ORG,
      segredo_cifrado: "cifrado:token-secreto-123",
      ultima_leitura: AGORA,
      erro: null,
    });
    const [novo, velho] = tabela("conteudo_posts");
    expect(novo).toMatchObject({ titulo: "Post 1", numeros: nums(100), numeros_7d: nums(100) });
    // Post de meses atrás: tem os números de agora, mas não uma foto falsa de 7 dias.
    expect(velho!.numeros).toEqual(nums(100));
    expect(velho!.numeros_7d).toBeUndefined();
  });

  it("chave recusada pela rede não é guardada e a tela diz por quê", async () => {
    cena.rede.contas.mockRejectedValue(new FalhaDaRede("chave"));
    const r = await conectar(pedido(CONEXAO));
    expect(r.status).toBe(422);
    expect(await r.text()).toContain("não aceitou esta chave");
    expect(tabela("conteudo_contas")).toEqual([]);
  });
});

describe("ligar o post à peça", () => {
  it("pelo link: a peça vai ao ar com a rede, a data daqui e os números", async () => {
    await conectar(pedido(CONEXAO));
    expect((await ligarLink(pedido({ url: LINK, peca_id: PECA }))).status).toBe(200);
    expect(tabela("conteudo_pecas")[0]).toMatchObject({
      status: "no_ar",
      canais: ["instagram"],
      // 01:00 em UTC ainda é dia 21 em São Paulo
      data_prevista: "2026-12-21",
    });
    expect(resultados()).toEqual([
      [PECA, "24h", 100, true],
      [PECA, "7d", 100, true],
    ]);
  });

  it("sem conta conectada guarda só o link, e a conta assume o post quando chega", async () => {
    await ligarLink(pedido({ url: LINK, peca_id: PECA }));
    expect(tabela("conteudo_posts")).toHaveLength(1);
    expect(tabela("conteudo_posts")[0]!.conta_id).toBeUndefined();
    expect(resultados()).toEqual([]);
    await conectar(pedido(CONEXAO));
    expect(tabela("conteudo_posts")).toHaveLength(2);
    expect(tabela("conteudo_posts")[0]).toMatchObject({ peca_id: PECA, externo_id: "1" });
    expect(resultados()).toHaveLength(2);
  });

  it("post de outra peça não é tomado; peça de outra empresa não existe", async () => {
    await ligarLink(pedido({ url: LINK, peca_id: PECA }));
    expect((await ligarLink(pedido({ url: LINK, peca_id: PECA2 }))).status).toBe(409);
    const alheia = { url: "https://youtu.be/dQw4w9WgXcQ", peca_id: PECA.replace(/2$/, "9") };
    expect((await ligarLink(pedido(alheia))).status).toBe(404);
    expect(tabela("conteudo_pecas")[2]!.status).toBe("aprovado");
  });

  it("desligar leva os números automáticos e deixa os digitados", async () => {
    await conectar(pedido(CONEXAO));
    await ligarLink(pedido({ url: LINK, peca_id: PECA }));
    tabela("conteudo_resultados").push({
      organization_id: ORG,
      peca_id: PECA,
      canal: "tiktok",
      janela: "7d",
      alcance: 5,
      automatico: false,
    });
    const id = String(tabela("conteudo_posts")[0]!.id);
    expect((await ligar(pedido({ peca_id: null }), ctx(id))).status).toBe(200);
    expect(resultados()).toEqual([[PECA, "7d", 5, false]]);
  });

  it("perfil não é post", async () => {
    const r = await ligarLink(pedido({ url: "https://www.instagram.com/loja/", peca_id: PECA }));
    expect(r.status).toBe(422);
  });
});

describe("a rotina de hora em hora", () => {
  const conta = (n: number, organization_id: string, status = "active"): Linha => ({
    id: `conta${n}`,
    organization_id,
    rede: "instagram",
    externo_id: `${n}`,
    segredo_cifrado: "cifrado:x",
    ultima_leitura: null,
    organizations: { status },
  });

  it("a falha de uma empresa fica nela, e a parada é pulada", async () => {
    cena.banco.conteudo_contas = [conta(1, ORG), conta(2, OUTRA), conta(3, OUTRA, "suspended")];
    cena.rede.listar.mockImplementation(async (_: string, id: string) => {
      if (id === "1") throw new FalhaDaRede("chave");
      return [naRede(1, "2026-12-22T01:00:00.000Z")];
    });
    expect(await dados(await rodarCron(pedido()))).toEqual({ contas: 2, falhas: 1, posts: 1 });
    const [a, b, c] = tabela("conteudo_contas");
    expect([a!.erro, a!.ultima_leitura]).toEqual(["chave", null]);
    expect([b!.erro, b!.ultima_leitura]).toEqual([null, AGORA]);
    expect(c!.ultima_leitura).toBeNull();
    expect(tabela("conteudo_posts").map((p) => p.organization_id)).toEqual([OUTRA]);
  });

  it("depois de 7 dias a foto não muda mais, e o post que não foi lido continua na vez", async () => {
    cena.banco.conteudo_contas = [conta(1, ORG)];
    await rodarCron(pedido());
    vi.setSystemTime(new Date("2026-12-30T15:00:00.000Z"));
    cena.rede.numeros.mockResolvedValue({ lidos: new Map([["1", nums(900)]]), falha: "limite" });
    await rodarCron(pedido());
    const [novo, velho] = tabela("conteudo_posts");
    expect([novo!.numeros, novo!.numeros_7d]).toEqual([nums(900), nums(100)]);
    expect(velho!.lido_em).toBe(AGORA);
    expect(tabela("conteudo_contas")[0]!.erro).toBe("limite");
  });
});
