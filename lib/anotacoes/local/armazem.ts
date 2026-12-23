/**
 * O ARMAZÉM de anotações no aparelho (o mesmo desenho do app Família Kuster): a fonte da verdade da
 * tela. Escrever, criar, mover e apagar acontecem AQUI, na hora, e são gravados no IndexedDB; o
 * sincronizador leva ao servidor em segundo plano. Os resumos ficam na memória; o conteúdo (pesado)
 * é lido do banco do aparelho quando a página abre.
 */
import { dobrar, termoDeBusca, textoDoDocumento, trechoDaBusca } from "@/lib/anotacoes/busca";
import { mesmoDocumento, type Documento } from "@/lib/anotacoes/documento";
import {
  PROFUNDIDADE_MAXIMA,
  alturaDaSubarvore,
  estaDentroDe,
  idsDaSubarvore,
  profundidadeDaNota,
  type ResumoDaNota,
} from "@/lib/anotacoes/paginas";
import { randomId } from "@/lib/random-id";

import type { Area, Banco } from "./banco";
import {
  deLinhaDoServidor,
  estaSujaPagina,
  hashDoDocumento,
  mesclarComServidor,
  mesmoValor,
} from "./regras";
import type { BlocosLocais, CampoMeta, EventoDoArmazem, PaginaLocal } from "./tipos";

export type MudancaDePagina = Partial<Pick<ResumoDaNota, CampoMeta>>;
export interface ResultadoLocal {
  id: string;
  title: string;
  icon: string | null;
  trecho: string;
}
/** Uma preferência pessoal (favorita, aberta, fixada no Início) que espera para subir. */
export interface PreferenciaPendente {
  id: string;
  corpo: Record<string, boolean>;
}

const agoraIso = () => new Date().toISOString();
const limparTitulo = (t: string) => t.trim().slice(0, 200);
type Item = { area: Area; chave: string; valor: unknown };

export class Armazem {
  private paginas = new Map<string, PaginaLocal>();
  private blocos = new Map<string, BlocosLocais>();
  private metas = new Map<string, unknown>();
  private ouvintes = new Set<(e: EventoDoArmazem) => void>();
  private cadeia: Promise<void> = Promise.resolve();
  /** páginas apagadas de vez aqui que ainda faltam apagar no servidor */
  lapides: string[] = [];
  /** já houve pelo menos uma sincronização neste aparelho */
  baixado = false;
  podeEditar = false;
  /** avisa o sincronizador de que há o que enviar */
  aoSujar: (() => void) | null = null;

  private constructor(private banco: Banco | null) {}

  static async abrir(banco: Banco | null): Promise<Armazem> {
    const a = new Armazem(banco);
    if (banco) {
      try {
        for (const p of await banco.todos<PaginaLocal>("paginas")) a.paginas.set(p.id, p);
        for (const chave of ["lapides", "baixado", "podeEditar", "estado", "preferencias"]) {
          const valor = await banco.ler<unknown>("meta", chave);
          if (valor !== undefined) a.metas.set(chave, valor);
        }
        a.lapides = (a.metas.get("lapides") as string[] | undefined) ?? [];
        a.baixado = a.metas.get("baixado") === true;
        a.podeEditar = a.metas.get("podeEditar") === true;
      } catch {
        /* cache ilegível: começa vazio e baixa tudo de novo */
      }
    }
    return a;
  }

  assinar(f: (e: EventoDoArmazem) => void): () => void {
    this.ouvintes.add(f);
    return () => {
      this.ouvintes.delete(f);
    };
  }
  emitir(e: EventoDoArmazem) {
    for (const f of [...this.ouvintes]) f(e);
  }

  /** Grava no aparelho em fila (na ordem), sem travar a tela. */
  private persistir(itens: Item[], apagar: { area: Area; chave: string }[] = []): Promise<void> {
    const b = this.banco;
    if (!b) return Promise.resolve();
    this.cadeia = this.cadeia
      .then(async () => {
        await b.gravarVarios(itens);
        for (const a of apagar) await b.apagar(a.area, a.chave);
      })
      .catch(() => undefined);
    return this.cadeia;
  }
  pronto(): Promise<void> {
    return this.cadeia;
  }

  lerMeta<T>(chave: string): T | undefined {
    return this.metas.get(chave) as T | undefined;
  }
  gravarMeta(chave: string, valor: unknown) {
    this.metas.set(chave, valor);
    void this.persistir([{ area: "meta", chave, valor }]);
  }

  listar(): PaginaLocal[] {
    return [...this.paginas.values()];
  }
  obter(id: string): PaginaLocal | undefined {
    return this.paginas.get(id);
  }
  pendentes(): number {
    return this.listar().filter(estaSujaPagina).length + this.lapides.length;
  }
  sujas(): PaginaLocal[] {
    return this.listar().filter(estaSujaPagina);
  }

  async lerBlocos(id: string): Promise<BlocosLocais | null> {
    const memoria = this.blocos.get(id);
    if (memoria) return memoria;
    if (!this.banco) return null;
    try {
      const doBanco = await this.banco.ler<BlocosLocais>("blocos", id);
      if (doBanco) {
        this.blocos.set(id, doBanco);
        return doBanco;
      }
    } catch {
      /* sem cache desta página */
    }
    return null;
  }

  /** O conteúdo mudou (a pessoa digitou). */
  salvarBlocos(id: string, blocks: Documento): Promise<void> {
    const p = this.paginas.get(id);
    if (!p) return Promise.resolve();
    const antes = this.blocos.get(id);
    // o editor arruma a página ao abrir (linha vazia no fim): isso não é edição
    if (antes && !p.sujoBlocos && mesmoDocumento(antes.blocks, blocks)) return Promise.resolve();
    const novo: BlocosLocais = {
      blocks,
      baseHash: antes?.baseHash ?? null,
      v: (antes?.v ?? 0) + 1,
    };
    this.blocos.set(id, novo);
    const nova: PaginaLocal = { ...p, sujoBlocos: true };
    this.paginas.set(id, nova);
    const g = this.persistir([
      { area: "blocos", chave: id, valor: novo },
      { area: "paginas", chave: id, valor: nova },
    ]);
    this.emitir({ tipo: "blocos", id, origem: "local" });
    this.aoSujar?.();
    return g;
  }

  /** Cria uma página (ou subpágina). Nasce no fim das irmãs e herda a visibilidade da mãe. */
  criar(arg: {
    parentId: string | null;
    title?: string;
    icon?: string | null;
    kind?: "inbox" | null;
    blocks?: Documento;
  }): PaginaLocal {
    const todas = this.listar();
    let herdada = false;
    if (arg.parentId) {
      const mae = this.paginas.get(arg.parentId);
      if (!mae || mae.deleted_at) throw new Error("Página não encontrada.");
      if (profundidadeDaNota(todas, arg.parentId) >= PROFUNDIDADE_MAXIMA) {
        throw new Error("Subpáginas demais, uma dentro da outra.");
      }
      herdada = mae.visible_to_client;
    }
    const irmas = todas.filter((n) => n.parent_id === arg.parentId && !n.deleted_at);
    const posicao =
      arg.kind === "inbox" ? 0 : irmas.length ? Math.max(...irmas.map((n) => n.position)) + 1 : 1;
    const blocks = arg.blocks ?? [];
    const p: PaginaLocal = {
      id: randomId(),
      parent_id: arg.parentId,
      title: limparTitulo(arg.title ?? ""),
      icon: arg.icon ?? null,
      position: posicao,
      visible_to_client: herdada,
      kind: arg.kind ?? null,
      tags: [],
      deleted_at: null,
      updated_at: agoraIso(),
      rev: null,
      novo: true,
      sujo: [],
      sujoBlocos: blocks.length > 0,
    };
    const conteudo: BlocosLocais = { blocks, baseHash: null, v: 1 };
    this.paginas.set(p.id, p);
    this.blocos.set(p.id, conteudo);
    void this.persistir([
      { area: "paginas", chave: p.id, valor: p },
      { area: "blocos", chave: p.id, valor: conteudo },
    ]);
    this.emitir({ tipo: "resumos" });
    this.aoSujar?.();
    return p;
  }

  /** Muda título, ícone, lugar, visibilidade, etiquetas ou lixeira, com as regras do servidor. */
  mudar(id: string, campos: MudancaDePagina): void {
    const p = this.paginas.get(id);
    if (!p) throw new Error("Página não encontrada.");
    const todas = this.listar();
    if (campos.parent_id && campos.parent_id !== p.parent_id) {
      const mae = this.paginas.get(campos.parent_id);
      if (!mae || mae.deleted_at) throw new Error("Página não encontrada.");
      if (estaDentroDe(todas, campos.parent_id, id)) {
        throw new Error("Uma página não pode ficar dentro dela mesma.");
      }
      if (
        profundidadeDaNota(todas, campos.parent_id) + alturaDaSubarvore(todas, id) >
        PROFUNDIDADE_MAXIMA
      ) {
        throw new Error("Subpáginas demais, uma dentro da outra.");
      }
    }
    const nova: PaginaLocal = { ...p, sujo: [...p.sujo] };
    let mudou = false;
    for (const [k, v] of Object.entries(campos) as [CampoMeta, unknown][]) {
      const valor =
        k === "title"
          ? limparTitulo(String(v ?? ""))
          : k === "icon"
            ? v
              ? String(v).slice(0, 16)
              : null
            : v;
      if (mesmoValor(nova[k], valor)) continue;
      (nova as unknown as Record<string, unknown>)[k] = valor;
      mudou = true;
      // a lixeira de uma página nova ainda precisa subir depois de ela ser criada lá
      if ((!nova.novo || k === "deleted_at" || k === "tags") && !nova.sujo.includes(k)) {
        nova.sujo.push(k);
      }
    }
    if (!mudou) return;
    this.paginas.set(id, nova);
    void this.persistir([{ area: "paginas", chave: id, valor: nova }]);
    this.emitir({ tipo: "resumos" });
    this.aoSujar?.();
  }

  /** Manda a página e tudo que está dentro para a lixeira, com o mesmo instante. */
  mandarParaLixeira(id: string): void {
    const quando = agoraIso();
    for (const x of idsDaSubarvore(this.listar(), id)) {
      const p = this.paginas.get(x);
      if (p && !p.deleted_at) this.mudar(x, { deleted_at: quando });
    }
  }
  /** Restaura a página e quem foi junto; se a mãe continua apagada, a página volta para a raiz. */
  restaurar(id: string): void {
    const atual = this.paginas.get(id);
    if (!atual?.deleted_at) return;
    const alcance = idsDaSubarvore(this.listar(), id).filter(
      (x) => this.paginas.get(x)?.deleted_at === atual.deleted_at,
    );
    const mae = atual.parent_id ? this.paginas.get(atual.parent_id) : undefined;
    for (const x of alcance) this.mudar(x, { deleted_at: null });
    if (atual.parent_id && !(mae && !mae.deleted_at)) this.mudar(id, { parent_id: null });
  }
  /** Apaga de vez (só o que já está na lixeira). */
  apagarDeVez(id: string): void {
    const atual = this.paginas.get(id);
    if (!atual?.deleted_at)
      throw new Error("Mande a página para a lixeira antes de apagar de vez.");
    const ids = idsDaSubarvore(this.listar(), id);
    for (const x of ids) {
      const p = this.paginas.get(x);
      if (p && !p.novo && !this.lapides.includes(x)) this.lapides.push(x);
      this.paginas.delete(x);
      this.blocos.delete(x);
    }
    this.gravarMeta("lapides", this.lapides);
    void this.persistir(
      [],
      ids.flatMap((x) => [
        { area: "paginas" as const, chave: x },
        { area: "blocos" as const, chave: x },
      ]),
    );
    this.emitir({ tipo: "resumos" });
    this.aoSujar?.();
  }

  /* ───── usado pelo sincronizador ───── */
  atualizarPagina(p: PaginaLocal) {
    this.paginas.set(p.id, p);
    void this.persistir([{ area: "paginas", chave: p.id, valor: p }]);
    this.emitir({ tipo: "resumos" });
  }
  atualizarBlocos(id: string, b: BlocosLocais, origem: "local" | "servidor") {
    this.blocos.set(id, b);
    void this.persistir([{ area: "blocos", chave: id, valor: b }]);
    this.emitir({ tipo: "blocos", id, origem });
  }
  tirarLapide(id: string) {
    this.lapides = this.lapides.filter((x) => x !== id);
    this.gravarMeta("lapides", this.lapides);
  }

  /**
   * Traz a árvore do servidor, mesclando com o que mudou aqui. Devolve se a tela precisa reler e
   * quais conteúdos já no aparelho ficaram velhos.
   */
  async mesclarDoServidor(
    linhas: readonly ResumoDaNota[],
    podeEditar: boolean,
  ): Promise<{ mudou: boolean; velhos: string[] }> {
    let mudou = podeEditar !== this.podeEditar || !this.baixado;
    const velhos: string[] = [];
    const itens: Item[] = [];
    const apagar: { area: Area; chave: string }[] = [];
    const noServidor = new Set<string>();
    for (const srv of linhas) {
      noServidor.add(srv.id);
      if (this.lapides.includes(srv.id)) continue;
      const local = this.paginas.get(srv.id);
      if (!local) {
        const nova = deLinhaDoServidor(srv);
        this.paginas.set(srv.id, nova);
        itens.push({ area: "paginas", chave: srv.id, valor: nova });
        mudou = true;
        continue;
      }
      if (local.novo) continue;
      if (local.rev !== srv.updated_at && !local.sujoBlocos) velhos.push(srv.id);
      const nova = mesclarComServidor(local, srv);
      if (mesmoValor(nova, local)) continue;
      this.paginas.set(srv.id, nova);
      itens.push({ area: "paginas", chave: srv.id, valor: nova });
      mudou = true;
    }
    // sumiu do servidor (apagada de vez, ou escondida desta pessoa): sai, se nada espera envio
    for (const p of this.listar()) {
      if (noServidor.has(p.id) || estaSujaPagina(p)) continue;
      this.paginas.delete(p.id);
      this.blocos.delete(p.id);
      apagar.push({ area: "paginas", chave: p.id }, { area: "blocos", chave: p.id });
      mudou = true;
    }
    this.podeEditar = podeEditar;
    this.baixado = true;
    this.gravarMeta("podeEditar", podeEditar);
    this.gravarMeta("baixado", true);
    await this.persistir(itens, apagar);
    return { mudou, velhos };
  }

  /** O conteúdo que veio do servidor vira o do aparelho (se não há edição nossa pendente). */
  definirBlocosDoServidor(id: string, blocks: Documento, rev: string): boolean {
    const p = this.paginas.get(id);
    if (!p || p.sujoBlocos) return false;
    const antes = this.blocos.get(id);
    const hash = hashDoDocumento(blocks);
    const nova: PaginaLocal = { ...p, rev };
    this.paginas.set(id, nova);
    void this.persistir([{ area: "paginas", chave: id, valor: nova }]);
    // o mesmo texto: não avisa a tela (senão o editor reabriria à toa)
    if (antes && antes.baseHash === hash) return true;
    this.atualizarBlocos(id, { blocks, baseHash: hash, v: (antes?.v ?? 0) + 1 }, "servidor");
    return true;
  }

  /** Busca no aparelho (quando não há internet). */
  async buscar(texto: string): Promise<ResultadoLocal[]> {
    const termo = termoDeBusca(texto);
    if (termo.length < 2) return [];
    const saida: ResultadoLocal[] = [];
    for (const p of this.listar()) {
      if (p.deleted_at) continue;
      const b = await this.lerBlocos(p.id);
      const corpo = b ? textoDoDocumento(b.blocks) : "";
      if (dobrar(p.title).includes(termo) || dobrar(corpo).includes(termo)) {
        saida.push({
          id: p.id,
          title: p.title,
          icon: p.icon,
          trecho: corpo ? trechoDaBusca(corpo, termo) : "",
        });
      }
      if (saida.length >= 20) break;
    }
    return saida;
  }
}
