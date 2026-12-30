import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  gerar: vi.fn(),
  chamadas: vi.fn(),
  oferta: vi.fn(),
  linhas: vi.fn(),
  ouvidas: vi.fn(),
}));
vi.mock("@/lib/ia-da-agencia/gerar", () => ({
  gerarComAChave: m.gerar,
  chamadasDoDia: m.chamadas,
}));
vi.mock("./oferta-para-ia", () => ({ lerOfertaParaIa: m.oferta }));
vi.mock("./guardado", () => ({
  faltaOBanco: (e: { code?: string } | null) => e?.code === "42P01",
  lerLinhas: m.linhas,
  lerOfertas: vi.fn(async () => []),
  lerOuvidas: m.ouvidas,
}));

import { criarComIa } from "./criar-com-ia-servidor";
import { SITUACOES } from "./situacoes";

let gravado: { op: string; tabela: string; dados: unknown; filtros: unknown[][] }[];
let leitura: { data: unknown; error: { code: string } | null };
const db = {
  from: (tabela: string) => {
    const passo = { op: "select", tabela, dados: null as unknown, filtros: [] as unknown[][] };
    const q: Record<string, unknown> = {};
    for (const f of ["select", "order", "limit"]) q[f] = () => q;
    q.eq = (...x: unknown[]) => (passo.filtros.push(x), q);
    for (const op of ["insert", "upsert", "update"])
      q[op] = (dados: unknown) => (gravado.push(Object.assign(passo, { op, dados })), q);
    q.then = (ok: (v: object) => void) => ok(passo.op === "select" ? leitura : { error: null });
    return q;
  },
} as never;

const OFERTA = "produtos-e-ofertas:oferta:1";
const cartao = (objecao: string, n: number | null = null) => ({
  n,
  tipo: "preco",
  objecao,
  resposta: "Uma resposta",
});

beforeEach(() => {
  gravado = [];
  leitura = { data: [], error: null };
  m.gerar.mockReset();
  m.chamadas.mockReset().mockResolvedValue(0);
  m.oferta.mockReset().mockResolvedValue({ nome: "Plano", detalhes: "Prazo: 30 dias" });
  m.linhas.mockReset().mockResolvedValue({ linhas: [], semBanco: false });
  m.ouvidas.mockReset().mockResolvedValue([]);
});

it.each([
  ["sem_oferta", "cartoes", () => m.oferta.mockResolvedValue(null)],
  ["oferta_vazia", "cartoes", () => m.oferta.mockResolvedValue({ nome: "P", detalhes: "" })],
  ["limite_do_dia", "cartoes", () => m.chamadas.mockResolvedValue(20)],
  ["sem_banco", "cartoes", () => m.linhas.mockResolvedValue({ linhas: [], semBanco: true })],
  ["sem_banco", "situacoes", () => void (leitura = { data: null, error: { code: "42P01" } })],
] as const)("%s (%s): não gasta com a IA", async (motivo, oque, preparar) => {
  preparar();
  expect(await criarComIa(db, "org", "u", { oque, oferta: OFERTA })).toEqual({ ok: false, motivo });
  expect(m.gerar).not.toHaveBeenCalled();
});

it("cartão novo entra sem aprovar, ligado à oferta; o que responde alguém fica no lugar dela", async () => {
  m.ouvidas.mockResolvedValue([{ id: "v1", tipo: "tempo", frase: "Não tenho tempo pra reunião" }]);
  m.gerar.mockResolvedValue({
    ok: true,
    texto: JSON.stringify({ cartoes: [cartao("x", 1), cartao("E se passar dos 30 dias?")] }),
  });
  const r = await criarComIa(db, "org", "u", { oque: "cartoes", oferta: OFERTA });
  expect(r).toEqual({ ok: true, criadas: 2 });
  expect(m.gerar.mock.calls[0]![1]).toMatchObject({ orgId: "org", trabalho: "vendas-cartoes" });
  const [entrou, ajuste] = gravado;
  expect(entrou!.dados).toEqual([
    expect.objectContaining({
      chave: "validacao:v1",
      objecao: "Não tenho tempo pra reunião",
      oferta: null,
      aprovada: false,
    }),
    expect.objectContaining({
      chave: expect.stringMatching(/^minha:ia-/),
      oferta: OFERTA,
      aprovada: false,
      organization_id: "org",
    }),
  ]);
  // Só troca a linha que ainda está sem resposta e não foi escondida.
  expect(gravado).toHaveLength(2);
  expect(ajuste!.filtros).toEqual([
    ["organization_id", "org"],
    ["chave", "validacao:v1"],
    ["resposta", ""],
    ["oculta", false],
  ]);
});

it("situação nova é guardada sem aprovar; se nada presta, avisa e não grava", async () => {
  const { id: _, ...s } = SITUACOES[0]!;
  m.gerar.mockResolvedValue({
    ok: true,
    texto: JSON.stringify({ situacoes: [{ ...s, titulo: "Outra cena" }] }),
  });
  const pedido = { oque: "situacoes", oferta: OFERTA } as const;
  expect(await criarComIa(db, "org", "u", pedido)).toEqual({ ok: true, criadas: 1 });
  expect(gravado[0]).toMatchObject({ op: "insert", tabela: "vendas_situacoes" });
  expect((gravado[0]!.dados as object[])[0]).not.toHaveProperty("aprovada");
  gravado = [];
  m.gerar.mockResolvedValue({ ok: true, texto: "Desculpe, não consegui." });
  expect(await criarComIa(db, "org", "u", pedido)).toEqual({ ok: false, motivo: "nada_novo" });
  expect(gravado).toEqual([]);
});
