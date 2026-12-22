/**
 * O SINCRONIZADOR (o mesmo desenho do app Família Kuster): leva ao servidor o que mudou no aparelho e
 * traz o que mudou lá, em segundo plano. A tela nunca espera por ele. Nada é enviado por cima de um
 * texto que o servidor recebeu de outro lugar (vira uma página-cópia, nada se perde); o envio que
 * falha fica na fila e é tentado de novo.
 */
import type { Armazem, PreferenciaPendente } from "./armazem";
import {
  estaSujaPagina,
  hashDoDocumento,
  mesmoValor,
  nomeDaCopiaDeConflito,
  porProfundidade,
  semOsCamposEnviados,
} from "./regras";
import {
  CAMPOS_META,
  ErroDeCaixaDuplicada,
  ErroDeMaeSumida,
  ErroDeRecusa,
  type CampoMeta,
  type PaginaLocal,
  type ServidorDeNotas,
} from "./tipos";

export type FaseDeSync = "ocioso" | "sincronizando" | "erro" | "offline";
export interface EstadoDeSync {
  fase: FaseDeSync;
  pendentes: number;
  ultimoErro: string | null;
  ultimaSincronizacao: number | null;
}

const PASSO_DO_RELOGIO_MS = 5_000;
export const INTERVALO_ATIVO_MS = 15_000; // tela aberta e editando
export const INTERVALO_LENDO_MS = 30_000; // tela aberta, só lendo
export const INTERVALO_QUIETO_MS = 120_000; // fora das Anotações, só para ficar em dia
const JANELA_EDICAO_MS = 30_000;
export const ESPERA_DO_ENVIO_MS = 800;
/** Quantos conteúdos ainda não abertos são baixados por vez, para abrirem sem internet. */
const BAIXAR_POR_RODADA = 25;

export const ehErroDeRede = (e: unknown) =>
  e instanceof TypeError ||
  /failed to fetch|network|load failed|fetch|TimeoutError|não respondeu/i.test(
    `${(e as Error)?.name ?? ""} ${(e as Error)?.message ?? ""}`,
  );

export class Sincronizador {
  estado: EstadoDeSync = {
    fase: "ocioso",
    pendentes: 0,
    ultimoErro: null,
    ultimaSincronizacao: null,
  };
  private ouvintes = new Set<(e: EstadoDeSync) => void>();
  private rodando: Promise<void> | null = null;
  private repetir = false;
  private ativos = 0;
  private falhas = 0;
  private proximaTentativa = 0;
  private ultimaPuxada = 0;
  private ultimaEdicao = 0;
  private temporizador: ReturnType<typeof setInterval> | undefined;
  private envio: ReturnType<typeof setTimeout> | undefined;
  private soltar: (() => void)[] = [];
  private parado = false;

  constructor(
    private a: Armazem,
    private s: ServidorDeNotas,
    private opcoes: {
      agora?: () => Date;
      online?: () => boolean;
      enviarPreferencia?: (p: PreferenciaPendente) => Promise<void>;
    } = {},
  ) {
    a.aoSujar = () => {
      this.ultimaEdicao = Date.now();
      this.atualizarPendentes();
      this.agendarEnvio();
    };
    this.atualizarPendentes();
  }
  private agora = () => (this.opcoes.agora ? this.opcoes.agora() : new Date());
  private online = () =>
    this.opcoes.online
      ? this.opcoes.online()
      : typeof navigator === "undefined" || navigator.onLine !== false;

  assinar(f: (e: EstadoDeSync) => void): () => void {
    this.ouvintes.add(f);
    return () => {
      this.ouvintes.delete(f);
    };
  }
  private mudarEstado(p: Partial<EstadoDeSync>) {
    this.estado = { ...this.estado, ...p };
    for (const f of [...this.ouvintes]) f(this.estado);
  }
  private atualizarPendentes() {
    const n = this.a.pendentes();
    if (n !== this.estado.pendentes) this.mudarEstado({ pendentes: n });
  }

  /** Várias edições seguidas viram um envio só. */
  agendarEnvio(ms = ESPERA_DO_ENVIO_MS) {
    if (this.parado) return;
    if (this.envio) clearTimeout(this.envio);
    this.envio = setTimeout(() => {
      this.envio = undefined;
      void this.sincronizar();
    }, ms);
  }

  /** Empurra e puxa, uma de cada vez. */
  sincronizar(): Promise<void> {
    if (this.parado) return Promise.resolve();
    if (this.rodando) {
      this.repetir = true;
      return this.rodando;
    }
    this.rodando = (async () => {
      try {
        do {
          this.repetir = false;
          await this.uma();
        } while (this.repetir && !this.parado);
      } finally {
        this.rodando = null;
      }
    })();
    return this.rodando;
  }

  private async uma() {
    if (!this.online()) {
      this.mudarEstado({ fase: "offline", pendentes: this.a.pendentes() });
      return;
    }
    this.mudarEstado({ fase: "sincronizando" });
    try {
      const recusa = await this.empurrar();
      await this.puxar();
      if (recusa) throw recusa;
      this.falhas = 0;
      this.proximaTentativa = 0;
      this.mudarEstado({
        fase: "ocioso",
        ultimoErro: null,
        ultimaSincronizacao: Date.now(),
        pendentes: this.a.pendentes(),
      });
    } catch (e) {
      this.falhas++;
      this.proximaTentativa =
        Date.now() + Math.min(60_000, PASSO_DO_RELOGIO_MS * 2 ** Math.min(this.falhas, 4));
      this.mudarEstado({
        fase: ehErroDeRede(e) ? "offline" : "erro",
        ultimoErro: (e as Error)?.message ?? String(e),
        pendentes: this.a.pendentes(),
      });
    }
  }

  /* ───── empurrar ───── */
  /** Envia tudo o que dá. Uma página recusada não trava as outras; devolve a primeira recusa. */
  async empurrar(): Promise<Error | null> {
    let recusa: Error | null = null;
    const tentar = async (f: () => Promise<void>) => {
      try {
        await f();
      } catch (e) {
        if (!(e instanceof ErroDeRecusa)) throw e;
        recusa ??= e;
      }
    };
    for (const id of [...this.a.lapides]) {
      await tentar(async () => {
        await this.s.excluir(id);
        this.a.tirarLapide(id);
      });
    }
    // primeiro cria o que é novo (mães antes), depois as mudanças
    for (const p of porProfundidade(
      this.a.sujas().filter((x) => x.novo),
      this.a.listar(),
    )) {
      const atual = this.a.obter(p.id);
      if (atual?.novo) await tentar(() => this.inserir(atual));
    }
    for (const p of porProfundidade(this.a.sujas(), this.a.listar())) {
      const atual = this.a.obter(p.id);
      if (atual && !atual.novo && estaSujaPagina(atual)) await tentar(() => this.atualizar(atual));
    }
    for (const pref of [...(this.a.lerMeta<PreferenciaPendente[]>("preferencias") ?? [])]) {
      if (!this.opcoes.enviarPreferencia) break;
      const tirar = () => {
        const fila = this.a.lerMeta<PreferenciaPendente[]>("preferencias") ?? [];
        this.a.gravarMeta(
          "preferencias",
          fila.filter((x) => !mesmoValor(x, pref)),
        );
      };
      await tentar(async () => {
        try {
          await this.opcoes.enviarPreferencia!(pref);
          tirar();
        } catch (e) {
          if (e instanceof ErroDeRecusa) tirar(); // recusada: repetir não adianta
          throw e; // sem internet: fica na fila
        }
      });
    }
    return recusa;
  }

  private async atualizar(p: PaginaLocal): Promise<void> {
    for (let tentativa = 0; tentativa < 4; tentativa++) {
      const cur = this.a.obter(p.id);
      if (!cur || !estaSujaPagina(cur)) return;
      const campos: Record<string, unknown> = {};
      const enviados: Partial<Record<CampoMeta, unknown>> = {};
      for (const c of cur.sujo) {
        campos[c] = cur[c];
        enviados[c] = cur[c];
      }
      let versaoEnviada = -1;
      let hashEnviado = "";
      if (cur.sujoBlocos) {
        const b = await this.a.lerBlocos(cur.id);
        if (b) {
          campos.blocks = b.blocks;
          versaoEnviada = b.v;
          hashEnviado = hashDoDocumento(b.blocks);
        }
      }
      if (Object.keys(campos).length === 0) {
        this.a.atualizarPagina({ ...cur, sujoBlocos: false });
        return;
      }

      const r = await this.s.atualizar(cur.id, campos, cur.rev);
      if (r.estado === "ok") {
        const depois = this.a.obter(cur.id) ?? cur;
        let blocosSujos = depois.sujoBlocos;
        if (versaoEnviada >= 0) {
          const agora = await this.a.lerBlocos(cur.id);
          blocosSujos = !!agora && agora.v !== versaoEnviada; // mudou de novo no meio do envio
          if (agora) this.a.atualizarBlocos(cur.id, { ...agora, baseHash: hashEnviado }, "local");
        }
        this.a.atualizarPagina({
          ...depois,
          rev: r.rev,
          updated_at: r.rev,
          sujo: semOsCamposEnviados(depois, enviados),
          sujoBlocos: blocosSujos,
        });
        if (!estaSujaPagina(this.a.obter(cur.id)!)) return;
        continue;
      }
      if (r.estado === "sumiu") {
        // apagada de vez em outro aparelho: se há texto não enviado, recria; senão, deixa ir
        if (!cur.sujoBlocos) {
          this.a.atualizarPagina({ ...cur, sujo: [] });
          return;
        }
        this.a.atualizarPagina({ ...cur, novo: true, rev: null, sujo: [] });
        return this.inserir(this.a.obter(cur.id)!);
      }
      await this.resolverConflito(cur);
    }
  }

  private async resolverConflito(cur: PaginaLocal) {
    const srv = await this.s.lerPagina(cur.id);
    if (!srv) {
      this.a.atualizarPagina({ ...cur, novo: true, rev: null });
      return;
    }
    const b = await this.a.lerBlocos(cur.id);
    const hashSrv = hashDoDocumento(srv.blocks);
    if (cur.sujoBlocos && b && b.baseHash !== hashSrv && hashDoDocumento(b.blocks) !== hashSrv) {
      // o TEXTO mudou nos dois lados: o do servidor fica na página; o daqui vira uma cópia ao lado
      const titulo = nomeDaCopiaDeConflito(cur.title, this.agora());
      let copia: PaginaLocal;
      try {
        copia = this.a.criar({
          parentId: cur.parent_id,
          title: titulo,
          icon: cur.icon,
          blocks: b.blocks,
        });
      } catch {
        copia = this.a.criar({ parentId: null, title: titulo, icon: cur.icon, blocks: b.blocks });
      }
      this.a.atualizarBlocos(
        cur.id,
        { blocks: srv.blocks, baseHash: hashSrv, v: b.v + 1 },
        "servidor",
      );
      this.a.atualizarPagina({ ...this.a.obter(cur.id)!, rev: srv.rev, sujoBlocos: false });
      this.a.emitir({
        tipo: "conflito",
        mensagem: `Esta página foi editada em dois lugares. O texto deste aparelho foi guardado em “${copia.title}”.`,
      });
      return;
    }
    // o texto é o que tínhamos (ou o mesmo nosso): segue na revisão nova
    this.a.atualizarPagina({ ...cur, rev: srv.rev });
    if (!cur.sujoBlocos) this.a.definirBlocosDoServidor(cur.id, srv.blocks, srv.rev);
  }

  private async inserir(p: PaginaLocal, tentativa = 0): Promise<void> {
    const b = await this.a.lerBlocos(p.id);
    const blocks = b?.blocks ?? [];
    const dados = {
      id: p.id,
      parent_id: p.parent_id,
      title: p.title,
      icon: p.icon,
      position: p.position,
      visible_to_client: p.visible_to_client,
      kind: p.kind,
    };
    try {
      const r = await this.s.inserir({ ...dados, blocks });
      const depois = this.a.obter(p.id);
      if (!depois) return;
      const enviado = dados as unknown as Record<string, unknown>;
      // lixeira e etiquetas sobem depois; o que mudou no meio do envio também
      const sujo = CAMPOS_META.filter((c) =>
        c in enviado ? !mesmoValor(depois[c], enviado[c]) : depois.sujo.includes(c),
      );
      const agora = await this.a.lerBlocos(p.id);
      if (agora) {
        this.a.atualizarBlocos(p.id, { ...agora, baseHash: hashDoDocumento(blocks) }, "local");
      }
      this.a.atualizarPagina({
        ...depois,
        novo: false,
        rev: r.rev,
        updated_at: r.rev,
        sujo,
        sujoBlocos: !!agora && !!b && agora.v !== b.v,
      });
    } catch (e) {
      if (tentativa === 0 && e instanceof ErroDeCaixaDuplicada) {
        // outro aparelho já criou a Caixa de entrada: esta vira uma página comum
        this.a.atualizarPagina({ ...p, kind: null, title: `${p.title} (deste aparelho)` });
        return this.inserir(this.a.obter(p.id)!, 1);
      }
      if (tentativa === 0 && e instanceof ErroDeMaeSumida) {
        this.a.atualizarPagina({ ...p, parent_id: null });
        return this.inserir(this.a.obter(p.id)!, 1);
      }
      throw e;
    }
  }

  /* ───── puxar ───── */
  async puxar() {
    const { paginas, podeEditar } = await this.s.listar();
    const { mudou, velhos } = await this.a.mesclarDoServidor(paginas, podeEditar);
    // o conteúdo que o aparelho já tinha e mudou no servidor vem de novo
    for (const id of velhos) {
      if (await this.a.lerBlocos(id)) await this.baixarBlocos(id);
    }
    if (mudou) this.a.emitir({ tipo: "resumos" });
    this.ultimaPuxada = Date.now();
  }

  /** Baixa o conteúdo de uma página (primeira vez aqui, ou atualização). */
  async baixarBlocos(id: string): Promise<boolean> {
    const srv = await this.s.lerPagina(id);
    if (!srv) return false;
    return this.a.definirBlocosDoServidor(id, srv.blocks, srv.rev);
  }

  /** Traz aos poucos o que ainda não está no aparelho, para abrir sem internet depois. */
  async baixarQueFaltam(): Promise<void> {
    let baixadas = 0;
    const recentes = this.a
      .listar()
      .filter((p) => !p.deleted_at && !p.novo)
      .sort((x, y) => y.updated_at.localeCompare(x.updated_at));
    for (const p of recentes) {
      if (this.parado || !this.online() || baixadas >= BAIXAR_POR_RODADA) return;
      if (await this.a.lerBlocos(p.id)) continue;
      baixadas++;
      try {
        await this.baixarBlocos(p.id);
      } catch {
        return;
      }
    }
  }

  /* ───── em segundo plano ───── */
  /** Uma tela de anotações está aberta. Devolve a função que desliga. */
  ativar(): () => void {
    this.ativos++;
    return () => {
      this.ativos = Math.max(0, this.ativos - 1);
    };
  }

  iniciar() {
    if (this.temporizador || typeof window === "undefined") return;
    const bater = () => {
      if (Date.now() < this.proximaTentativa) return;
      const desde = Date.now() - this.ultimaPuxada;
      const editando = Date.now() - this.ultimaEdicao < JANELA_EDICAO_MS;
      const ativo =
        this.ativos > 0 && desde >= (editando ? INTERVALO_ATIVO_MS : INTERVALO_LENDO_MS) - 1_000;
      const visivel = document.visibilityState === "visible";
      if (this.a.pendentes() > 0 || (visivel && (ativo || desde > INTERVALO_QUIETO_MS))) {
        void this.sincronizar().then(() => {
          if (this.ativos > 0) void this.baixarQueFaltam();
        });
      }
    };
    this.temporizador = setInterval(bater, PASSO_DO_RELOGIO_MS);
    const voltou = () => {
      this.proximaTentativa = 0;
      if (document.visibilityState === "visible" || this.a.pendentes() > 0) void this.sincronizar();
    };
    const online = () => {
      this.proximaTentativa = 0;
      void this.sincronizar();
    };
    const offline = () => this.mudarEstado({ fase: "offline" });
    document.addEventListener("visibilitychange", voltou);
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    this.soltar = [
      () => document.removeEventListener("visibilitychange", voltou),
      () => window.removeEventListener("online", online),
      () => window.removeEventListener("offline", offline),
    ];
    void this.sincronizar().then(() => this.baixarQueFaltam());
  }
  parar() {
    this.parado = true;
    if (this.temporizador) clearInterval(this.temporizador);
    this.temporizador = undefined;
    if (this.envio) clearTimeout(this.envio);
    for (const f of this.soltar) f();
    this.soltar = [];
  }
}
