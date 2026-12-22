/**
 * Uso sem internet das Anotações: tudo é gravado no aparelho e sobe depois; texto mexido em dois
 * lugares vira cópia (nada se perde). O servidor aqui é de mentira.
 */
import { afterEach, describe, expect, it } from "vitest";

import { Armazem } from "@/lib/anotacoes/local/armazem";
import { Sincronizador } from "@/lib/anotacoes/local/sincronizador";
import type { ServidorDeNotas } from "@/lib/anotacoes/local/tipos";
import type { Documento } from "@/lib/anotacoes/documento";
import { edicaoDeNotaSchema, type ResumoDaNota } from "@/lib/anotacoes/paginas";

const texto = (t: string): Documento =>
  [{ type: "paragraph", content: [{ type: "text", text: t }] }] as Documento;

function servidorFalso() {
  const paginas = new Map<string, ResumoDaNota & { blocks: Documento }>();
  let relogio = 0;
  const agora = () => new Date(Date.UTC(2026, 0, 1, 0, 0, ++relogio)).toISOString();
  let online = true;
  const exigirRede = () => {
    if (!online) throw new TypeError("Failed to fetch");
  };
  const api: ServidorDeNotas = {
    async listar() {
      exigirRede();
      return {
        paginas: [...paginas.values()].map(({ blocks: _b, ...r }) => r),
        podeEditar: true,
      };
    },
    async lerPagina(id) {
      exigirRede();
      const p = paginas.get(id);
      return p ? { blocks: structuredClone(p.blocks), rev: p.updated_at } : null;
    },
    async inserir(p) {
      exigirRede();
      const rev = agora();
      paginas.set(p.id, { ...p, tags: [], deleted_at: null, updated_at: rev });
      return { rev };
    },
    async atualizar(id, campos, base) {
      exigirRede();
      const p = paginas.get(id);
      if (!p) return { estado: "sumiu" };
      if (base && p.updated_at !== base) return { estado: "conflito" };
      const rev = agora();
      paginas.set(id, { ...p, ...(campos as object), updated_at: rev });
      return { estado: "ok", rev };
    },
    async excluir(id) {
      exigirRede();
      paginas.delete(id);
    },
  };
  return {
    api,
    paginas,
    rede: (v: boolean) => (online = v),
    mexerFora(id: string, muda: Partial<ResumoDaNota & { blocks: Documento }>) {
      paginas.set(id, { ...paginas.get(id)!, ...muda, updated_at: agora() });
    },
  };
}

const sincronizadores: Sincronizador[] = [];
afterEach(() => {
  for (const s of sincronizadores.splice(0)) s.parar();
});

async function aparelho(srv: ReturnType<typeof servidorFalso>) {
  const armazem = await Armazem.abrir(null);
  const sync = new Sincronizador(armazem, srv.api);
  // o envio automático fica por conta do teste
  armazem.aoSujar = null;
  sincronizadores.push(sync);
  return { armazem, sync };
}

describe("anotações sem internet", () => {
  it("cria, escreve e apaga sem rede; quando ela volta, tudo sobe na ordem", async () => {
    const srv = servidorFalso();
    const { armazem, sync } = await aparelho(srv);
    await sync.sincronizar();
    srv.rede(false);

    const mae = armazem.criar({ parentId: null, title: "Mãe" });
    const filha = armazem.criar({ parentId: mae.id, title: "Filha" });
    await armazem.salvarBlocos(filha.id, texto("escrito no avião"));
    const lixo = armazem.criar({ parentId: null, title: "Rascunho" });
    armazem.mandarParaLixeira(lixo.id);
    await sync.sincronizar();
    expect(sync.estado.fase).toBe("offline");
    expect(srv.paginas.size).toBe(0);
    expect(armazem.pendentes()).toBe(3);
    expect((await armazem.buscar("aviao")).map((r) => r.id)).toEqual([filha.id]);

    srv.rede(true);
    await sync.sincronizar();
    expect(armazem.pendentes()).toBe(0);
    expect(srv.paginas.get(filha.id)!.parent_id).toBe(mae.id);
    expect(srv.paginas.get(filha.id)!.blocks).toEqual(texto("escrito no avião"));
    expect(srv.paginas.get(lixo.id)!.deleted_at).toBeTruthy();
  });

  it("texto mexido nos dois lados: o de fora fica e o daqui vira cópia", async () => {
    const srv = servidorFalso();
    const { armazem, sync } = await aparelho(srv);
    const p = armazem.criar({ parentId: null, title: "Pauta" });
    await armazem.salvarBlocos(p.id, texto("original"));
    await sync.sincronizar();

    srv.rede(false);
    await armazem.salvarBlocos(p.id, texto("versão do celular"));
    srv.mexerFora(p.id, { blocks: texto("versão do computador") });
    srv.rede(true);
    await sync.sincronizar();
    await sync.sincronizar(); // no app, a cópia sobe sozinha logo em seguida

    expect(srv.paginas.get(p.id)!.blocks).toEqual(texto("versão do computador"));
    const copia = [...srv.paginas.values()].find((x) => x.title.startsWith("Pauta (conflito"));
    expect(copia?.blocks).toEqual(texto("versão do celular"));
    expect((await armazem.lerBlocos(p.id))!.blocks).toEqual(texto("versão do computador"));
    expect(armazem.pendentes()).toBe(0);
  });

  it("só o título mudou lá fora: o texto daqui sobe sem criar cópia", async () => {
    const srv = servidorFalso();
    const { armazem, sync } = await aparelho(srv);
    const p = armazem.criar({ parentId: null, title: "Pauta" });
    await armazem.salvarBlocos(p.id, texto("original"));
    await sync.sincronizar();

    await armazem.salvarBlocos(p.id, texto("novo texto"));
    srv.mexerFora(p.id, { title: "Pauta de janeiro" });
    await sync.sincronizar();

    expect(srv.paginas.size).toBe(1);
    expect(srv.paginas.get(p.id)!.blocks).toEqual(texto("novo texto"));
    expect(armazem.obter(p.id)!.title).toBe("Pauta de janeiro");
  });

  it("texto novo vindo de fora substitui o do aparelho e avisa a tela", async () => {
    const srv = servidorFalso();
    const { armazem, sync } = await aparelho(srv);
    const p = armazem.criar({ parentId: null, title: "Pauta" });
    await armazem.salvarBlocos(p.id, texto("original"));
    await sync.sincronizar();
    const avisos: string[] = [];
    armazem.assinar((e) => e.tipo === "blocos" && e.origem === "servidor" && avisos.push(e.id));

    srv.mexerFora(p.id, { visible_to_client: true });
    await sync.sincronizar();
    expect(avisos).toEqual([]); // o texto é o mesmo: o editor não reabre
    srv.mexerFora(p.id, { blocks: texto("de outro aparelho") });
    await sync.sincronizar();
    expect(avisos).toEqual([p.id]);
  });
});

describe("o que o aparelho manda ao servidor", () => {
  it("aceita a revisão no formato do banco e a lixeira; só a revisão não é mudança", () => {
    const base = "2026-12-22T10:00:00.123456+00:00";
    expect(edicaoDeNotaSchema.safeParse({ base, deleted_at: null }).success).toBe(true);
    expect(edicaoDeNotaSchema.safeParse({ base, title: "x" }).success).toBe(true);
    expect(edicaoDeNotaSchema.safeParse({ base }).success).toBe(false);
  });
});
