import type { Documento } from "@/lib/anotacoes/documento";
import type { ResumoDaNota } from "@/lib/anotacoes/paginas";

/** Os campos do resumo de uma página que podem mudar aqui e esperar para subir. */
export const CAMPOS_META = [
  "title",
  "icon",
  "position",
  "parent_id",
  "visible_to_client",
  "tags",
  "deleted_at",
] as const;
export type CampoMeta = (typeof CAMPOS_META)[number];

/** Uma página no aparelho: o resumo + o que falta enviar ao servidor. */
export interface PaginaLocal extends ResumoDaNota {
  /** O `updated_at` que o servidor tinha na última sincronização (null = ainda não existe lá). */
  rev: string | null;
  /** criada aqui e ainda não enviada */
  novo: boolean;
  /** campos do resumo mudados aqui e ainda não enviados */
  sujo: CampoMeta[];
  /** o conteúdo mudou aqui e ainda não foi enviado */
  sujoBlocos: boolean;
}

/** O conteúdo de uma página no aparelho. */
export interface BlocosLocais {
  blocks: Documento;
  /** impressão digital do conteúdo como o servidor o tinha na última sincronização */
  baseHash: string | null;
  /** sobe a cada mudança local (para saber, depois de enviar, se mudou de novo no meio) */
  v: number;
}

export interface PaginaParaInserir {
  id: string;
  parent_id: string | null;
  title: string;
  icon: string | null;
  position: number;
  visible_to_client: boolean;
  kind: "inbox" | null;
  blocks: Documento;
}

export type ResultadoDaAtualizacao =
  { estado: "ok"; rev: string } | { estado: "conflito" } | { estado: "sumiu" };

/** O que o sincronizador precisa do servidor (a API do CRM, ou um de mentira nos testes). */
export interface ServidorDeNotas {
  /** A árvore inteira que esta pessoa pode ler. */
  listar(): Promise<{ paginas: ResumoDaNota[]; podeEditar: boolean }>;
  lerPagina(id: string): Promise<{ blocks: Documento; rev: string } | null>;
  inserir(p: PaginaParaInserir): Promise<{ rev: string }>;
  /** Atualiza só os campos dados; com `baseRev`, só se o servidor ainda está nessa revisão. */
  atualizar(
    id: string,
    campos: Record<string, unknown>,
    baseRev: string | null,
  ): Promise<ResultadoDaAtualizacao>;
  excluir(id: string): Promise<void>;
}

export type EventoDoArmazem =
  | { tipo: "resumos" }
  | { tipo: "blocos"; id: string; origem: "local" | "servidor" }
  | { tipo: "conflito"; mensagem: string };

/** O servidor recusou a Caixa de entrada porque já existe outra (criada em outro aparelho). */
export class ErroDeCaixaDuplicada extends Error {
  constructor() {
    super("Já existe uma Caixa de entrada.");
  }
}
/** O servidor disse que a página-mãe não existe mais. */
export class ErroDeMaeSumida extends Error {
  constructor() {
    super("A página de cima não existe mais.");
  }
}
/** O servidor recusou a mudança (dados inválidos, sem permissão): repetir não adianta. */
export class ErroDeRecusa extends Error {}
