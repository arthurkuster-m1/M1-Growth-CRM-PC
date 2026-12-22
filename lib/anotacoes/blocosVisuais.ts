/**
 * Os BLOCOS VISUAIS do editor de anotações (adaptados do módulo "Anotações" do M1 Growth CRM): fluxo (passo a passo), matriz (2x2 que cresce),
 * pirâmide/funil, números, cartões, links — e os daqui: contas (tabela com fórmulas) e prompt (texto pronto para copiar).
 *
 * Cada bloco é um nó do editor com um único atributo, `dados`, que guarda tudo como JSON simples. Aqui ficam as regras desses dados, sem React:
 * o formato de cada um, o valor inicial, a LIMPEZA ao ler (dado ruim vira o padrão, nunca quebra a página) e o texto para a busca.
 * A limpeza só corta tamanho e confere formato: não apaga espaços, porque ela roda a cada tecla digitada.
 */
import { FORMATOS_DE_NUMERO, MAXIMO_DE_COLUNAS as COLUNAS_DAS_CONTAS, MAXIMO_DE_LINHAS as LINHAS_DAS_CONTAS, TAMANHO_MAXIMO_DA_CELULA, type FormatoNumero } from "./contas";

export const TIPOS_VISUAIS = ["fluxo", "matriz", "piramide", "numeros", "cartoes", "links", "contas", "prompt"] as const;
export type TipoVisual = (typeof TIPOS_VISUAIS)[number];
export const ehTipoVisual = (t: unknown): t is TipoVisual => typeof t === "string" && (TIPOS_VISUAIS as readonly string[]).includes(t);

export const LIMITES = {
  fluxo: 24, piramide: 8, numeros: 12, cartoes: 24, links: 30,
  matrizLados: 6, titulo: 200, texto: 1500, curto: 80, url: 500, prompt: 20000,
} as const;

/** As cores de um item: preenchimento e borda. Cada uma é o nome de uma cor da paleta ou um hex (#rrggbb); ausente = a cor padrão do bloco. */
export interface Cores { cor?: string; borda?: string }
export interface ItemDeTexto extends Cores { titulo: string; texto: string }
export interface DadosFluxo { itens: ItemDeTexto[] }
export interface DadosPiramide { forma: "piramide" | "funil"; itens: ItemDeTexto[] }
export interface DadosMatriz { estilo: "swot" | "neutro"; linhas: number; colunas: number; celulas: ItemDeTexto[] }
export interface ItemNumero extends Cores { valor: string; rotulo: string; detalhe: string }
export interface DadosNumeros { itens: ItemNumero[] }
export interface DadosCartoes { itens: ItemDeTexto[] }
export interface ItemLink extends Cores { rotulo: string; url: string }
export interface DadosLinks { itens: ItemLink[] }
/** `cores` (opcional) tem a mesma grade das células: o preenchimento de cada uma ("" = sem cor). */
export interface DadosContas { linhas: number; colunas: number; celulas: string[][]; cores?: string[][]; estilos?: EstiloDeCelula[][] }
/** O estilo do texto de uma célula (a cor de fundo fica em `cores`): negrito, itálico, cor do texto, alinhamento e formato do número. Só entra o que foi mexido. */
export interface EstiloDeCelula { n?: true; i?: true; t?: string; a?: "e" | "c" | "d"; f?: FormatoNumero }
export interface DadosPrompt extends Cores { titulo: string; quando: string; texto: string }

export interface DadosPorTipo {
  fluxo: DadosFluxo; matriz: DadosMatriz; piramide: DadosPiramide; numeros: DadosNumeros;
  cartoes: DadosCartoes; links: DadosLinks; contas: DadosContas; prompt: DadosPrompt;
}

const ehObjeto = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const texto = (x: unknown, n: number): string => (typeof x === "string" ? x.slice(0, n) : "");
const inteiro = (x: unknown, min: number, max: number, padrao: number): number => {
  const n = typeof x === "number" ? Math.round(x) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
};
const lista = (x: unknown, max: number): unknown[] => (Array.isArray(x) ? x.slice(0, max) : []);

/** A paleta dos blocos (cada nome tem uma cor-base; o preenchimento é uma versão suave dela e a borda, a cor cheia). */
export const PALETA = [
  { id: "cinza", nome: "Cinza", hex: "#8a94a8" }, { id: "marrom", nome: "Marrom", hex: "#9a6b4a" }, { id: "laranja", nome: "Laranja", hex: "#e07b24" },
  { id: "amarelo", nome: "Amarelo", hex: "#d9a517" }, { id: "verde", nome: "Verde", hex: "#3f9a5f" }, { id: "azul", nome: "Azul", hex: "#3b6fd4" },
  { id: "roxo", nome: "Roxo", hex: "#7a52f0" }, { id: "rosa", nome: "Rosa", hex: "#d0306f" }, { id: "vermelho", nome: "Vermelho", hex: "#d9473a" },
] as const;
const HEX = /^#[0-9a-fA-F]{6}$/;
/** Uma cor guardada é válida se é um nome da paleta ou um hex. */
export const ehCorDeBloco = (v: unknown): v is string => typeof v === "string" && (HEX.test(v) || PALETA.some((c) => c.id === v));
/** O hex de uma cor guardada (nome da paleta ou hex); nulo se não vale. */
export const hexDaCor = (v: string | undefined | null): string | null => (!v ? null : HEX.test(v) ? v.toLowerCase() : PALETA.find((c) => c.id === v)?.hex ?? null);
/** As cores de um item, só as válidas (o que está sem cor não entra no dado). */
const coresDe = (x: Record<string, unknown>): Cores => ({ ...(ehCorDeBloco(x.cor) ? { cor: x.cor } : {}), ...(ehCorDeBloco(x.borda) ? { borda: x.borda } : {}) });
/** O CSS de um item colorido: preenchimento suave e borda cheia (sem `cor`/`borda`, nada: vale o padrão do bloco). `forte` = preenchimento mais cheio (fluxo e pirâmide). */
export function estiloDeCores(c: Cores | undefined, forte = false): { background?: string; borderColor?: string } {
  const f = hexDaCor(c?.cor), b = hexDaCor(c?.borda);
  return { ...(f ? { background: `color-mix(in srgb, ${f} ${forte ? 38 : 20}%, var(--color-surface))` } : {}), ...(b ? { borderColor: b } : {}) };
}

const itemDeTexto = (x: unknown, nTexto: number): ItemDeTexto => (ehObjeto(x) ? { titulo: texto(x.titulo, LIMITES.titulo), texto: texto(x.texto, nTexto), ...coresDe(x) } : { titulo: "", texto: "" });

/** O dado inicial de cada bloco (o que o menu "/" cria). */
export function dadosIniciais<T extends TipoVisual>(tipo: T): DadosPorTipo[T];
export function dadosIniciais(tipo: TipoVisual): DadosPorTipo[TipoVisual] {
  const vazios = (n: number): ItemDeTexto[] => Array.from({ length: n }, () => ({ titulo: "", texto: "" }));
  switch (tipo) {
    case "fluxo": return { itens: vazios(3) };
    case "piramide": return { forma: "piramide", itens: vazios(3) };
    case "matriz": return { estilo: "swot", linhas: 2, colunas: 2, celulas: [{ titulo: "Forças", texto: "" }, { titulo: "Fraquezas", texto: "" }, { titulo: "Oportunidades", texto: "" }, { titulo: "Ameaças", texto: "" }] };
    case "numeros": return { itens: [{ valor: "", rotulo: "", detalhe: "" }, { valor: "", rotulo: "", detalhe: "" }, { valor: "", rotulo: "", detalhe: "" }] };
    case "cartoes": return { itens: vazios(3) };
    case "links": return { itens: [{ rotulo: "", url: "" }] };
    case "contas": return { linhas: 5, colunas: 4, celulas: Array.from({ length: 5 }, () => Array.from({ length: 4 }, () => "")) };
    case "prompt": return { titulo: "", quando: "", texto: "" };
  }
}

/** A matriz com o número certo de células (1 por posição, linha a linha); a que faltar nasce vazia, a que sobrar sai. */
export function celulasDaMatriz(linhas: number, colunas: number, celulas: readonly ItemDeTexto[]): ItemDeTexto[] {
  return Array.from({ length: linhas * colunas }, (_, i) => celulas[i] ?? { titulo: "", texto: "" });
}

/** Mexer no tamanho da matriz sem perder o que já foi escrito: as células ficam na mesma posição (linha, coluna). */
export function redimensionarMatriz(d: DadosMatriz, linhas: number, colunas: number): DadosMatriz {
  const l = inteiro(linhas, 1, LIMITES.matrizLados, d.linhas), c = inteiro(colunas, 1, LIMITES.matrizLados, d.colunas);
  const celulas: ItemDeTexto[] = [];
  for (let i = 0; i < l; i++) for (let j = 0; j < c; j++) celulas.push(i < d.linhas && j < d.colunas ? (d.celulas[i * d.colunas + j] ?? { titulo: "", texto: "" }) : { titulo: "", texto: "" });
  return { ...d, linhas: l, colunas: c, celulas };
}

/** Limpa o estilo de uma célula vindo de onde for: só o que vale fica. */
export function estiloSaneado(v: unknown): EstiloDeCelula {
  if (!ehObjeto(v)) return {};
  return {
    ...(v.n === true ? { n: true as const } : {}), ...(v.i === true ? { i: true as const } : {}),
    ...(typeof v.t === "string" && ehCorDeBloco(v.t) ? { t: v.t } : {}),
    ...(v.a === "e" || v.a === "c" || v.a === "d" ? { a: v.a } : {}),
    ...(FORMATOS_DE_NUMERO.includes(v.f as FormatoNumero) ? { f: v.f as FormatoNumero } : {}),
  };
}
const temEstilo = (g: EstiloDeCelula[][]) => g.some((l) => l.some((e) => Object.keys(e).length > 0));

/** Muda o estilo das células em que `vale(linha, coluna)`: `fn` recebe o estilo de cada uma e devolve o novo. O que ficar sem estilo some do dado. */
export function aplicarEstilo(d: DadosContas, vale: (l: number, c: number) => boolean, fn: (e: EstiloDeCelula) => EstiloDeCelula): DadosContas {
  const estilos = d.celulas.map((linha, l) => linha.map((_, c) => { const atual = d.estilos?.[l]?.[c] ?? {}; return vale(l, c) ? estiloSaneado(fn(atual)) : atual; }));
  const { estilos: _antigos, ...resto } = d;
  return { ...resto, ...(temEstilo(estilos) ? { estilos } : {}) };
}

/** Mexer no tamanho da tabela de contas: as células ficam na mesma posição. */
export function redimensionarContas(d: DadosContas, linhas: number, colunas: number): DadosContas {
  const l = inteiro(linhas, 1, LINHAS_DAS_CONTAS, d.linhas), c = inteiro(colunas, 1, COLUNAS_DAS_CONTAS, d.colunas);
  const cores = d.cores ? Array.from({ length: l }, (_, i) => Array.from({ length: c }, (_, j) => d.cores?.[i]?.[j] ?? "")) : undefined;
  const estilos = d.estilos ? Array.from({ length: l }, (_, i) => Array.from({ length: c }, (_, j) => d.estilos?.[i]?.[j] ?? {})) : undefined;
  return { linhas: l, colunas: c, celulas: Array.from({ length: l }, (_, i) => Array.from({ length: c }, (_, j) => d.celulas[i]?.[j] ?? "")), ...(cores?.some((x) => x.some(Boolean)) ? { cores } : {}), ...(estilos && temEstilo(estilos) ? { estilos } : {}) };
}

/** Lê os dados de um bloco, de onde vierem (banco, colar, versão antiga): o que não bate vira o padrão. Nunca lança. */
export function sanearVisual<T extends TipoVisual>(tipo: T, bruto: unknown): DadosPorTipo[T];
export function sanearVisual(tipo: TipoVisual, bruto: unknown): DadosPorTipo[TipoVisual] {
  const d = ehObjeto(bruto) ? bruto : null;
  if (!d) return dadosIniciais(tipo);
  switch (tipo) {
    case "fluxo": return { itens: lista(d.itens, LIMITES.fluxo).map((i) => itemDeTexto(i, 200)) };
    case "piramide": return { forma: d.forma === "funil" ? "funil" : "piramide", itens: lista(d.itens, LIMITES.piramide).map((i) => itemDeTexto(i, 600)) };
    case "cartoes": return { itens: lista(d.itens, LIMITES.cartoes).map((i) => itemDeTexto(i, 1200)) };
    case "matriz": {
      const linhas = inteiro(d.linhas, 1, LIMITES.matrizLados, 2), colunas = inteiro(d.colunas, 1, LIMITES.matrizLados, 2);
      return { estilo: d.estilo === "neutro" ? "neutro" : "swot", linhas, colunas, celulas: celulasDaMatriz(linhas, colunas, lista(d.celulas, linhas * colunas).map((i) => itemDeTexto(i, LIMITES.texto))) };
    }
    case "numeros": return {
      itens: lista(d.itens, LIMITES.numeros).map((i): ItemNumero => (ehObjeto(i) ? { valor: texto(i.valor, 40), rotulo: texto(i.rotulo, LIMITES.titulo), detalhe: texto(i.detalhe, LIMITES.titulo), ...coresDe(i) } : { valor: "", rotulo: "", detalhe: "" })),
    };
    case "links": return { itens: lista(d.itens, LIMITES.links).map((i): ItemLink => (ehObjeto(i) ? { rotulo: texto(i.rotulo, LIMITES.titulo), url: texto(i.url, LIMITES.url), ...coresDe(i) } : { rotulo: "", url: "" })) };
    case "contas": {
      const linhas = inteiro(d.linhas, 1, LINHAS_DAS_CONTAS, 5), colunas = inteiro(d.colunas, 1, COLUNAS_DAS_CONTAS, 4);
      const bruta = Array.isArray(d.celulas) ? d.celulas : [];
      const brutaCores = Array.isArray(d.cores) ? d.cores : [];
      const cores = Array.from({ length: linhas }, (_, l) => Array.from({ length: colunas }, (_, c) => { const linha: unknown = brutaCores[l]; const v = Array.isArray(linha) ? linha[c] : ""; return ehCorDeBloco(v) ? v : ""; }));
      const brutaEstilos = Array.isArray(d.estilos) ? d.estilos : [];
      const estilos = Array.from({ length: linhas }, (_, l) => Array.from({ length: colunas }, (_, c) => { const linha: unknown = brutaEstilos[l]; return estiloSaneado(Array.isArray(linha) ? linha[c] : null); }));
      return { linhas, colunas, celulas: Array.from({ length: linhas }, (_, l) => Array.from({ length: colunas }, (_, c) => { const linha: unknown = bruta[l]; return Array.isArray(linha) ? texto(linha[c], TAMANHO_MAXIMO_DA_CELULA) : ""; })), ...(cores.some((l) => l.some(Boolean)) ? { cores } : {}), ...(temEstilo(estilos) ? { estilos } : {}) };
    }
    case "prompt": return { titulo: texto(d.titulo, LIMITES.titulo), quando: texto(d.quando, 400), texto: texto(d.prompt ?? d.texto, LIMITES.prompt), ...coresDe(d) };
  }
}

/**
 * O endereço de um link, pronto para o `href`: http(s) (e "www.site.com" ou "site.com" ganham https://). Qualquer outra coisa (javascript:, data:…) é nula.
 * Fica na hora de mostrar, não na limpeza: o que a pessoa está digitando não pode sumir.
 */
export function urlSegura(bruto: string): string | null {
  const t = bruto.trim();
  if (!t || /\s/.test(t)) return null;
  if (/^https?:\/\/\S+$/i.test(t)) return t;
  if (/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^[^/]+:\d+(\/|$)/.test(t)) return null;   // outro esquema (javascript:, mailto:…); "site.com:8080" é endereço
  return /^[^\s/.]+(\.[^\s/.]+)+(:\d+)?(\/\S*)?$/.test(t) ? `https://${t}` : null;
}

/** O texto de um bloco para a busca e para quem lê só texto (exportar para Markdown e HTML). Uma linha por item. */
export function textoDoVisual(tipo: TipoVisual, bruto: unknown): string {
  const juntar = (...partes: string[]) => partes.map((p) => p.trim()).filter(Boolean).join(" — ");
  switch (tipo) {
    case "fluxo": case "cartoes": case "piramide": return (sanearVisual(tipo, bruto) as DadosFluxo).itens.map((i) => juntar(i.titulo, i.texto)).filter(Boolean).join("\n");
    case "matriz": return (sanearVisual("matriz", bruto)).celulas.map((i) => juntar(i.titulo, i.texto)).filter(Boolean).join("\n");
    case "numeros": return sanearVisual("numeros", bruto).itens.map((i) => juntar(i.valor, i.rotulo, i.detalhe)).filter(Boolean).join("\n");
    case "links": return sanearVisual("links", bruto).itens.map((i) => juntar(i.rotulo, i.url)).filter(Boolean).join("\n");
    case "contas": return sanearVisual("contas", bruto).celulas.map((l) => l.filter((c) => c.trim() !== "" && !c.trim().startsWith("=")).join(" ")).filter((l) => l.trim() !== "").join("\n");
    case "prompt": { const p = sanearVisual("prompt", bruto); return [p.titulo, p.quando, p.texto].filter((x) => x.trim() !== "").join("\n"); }
  }
}

/** O nome de cada bloco (menu e avisos). */
export const NOME_DO_VISUAL: Record<TipoVisual, string> = {
  fluxo: "Fluxo (passo a passo)", matriz: "Matriz", piramide: "Pirâmide ou funil", numeros: "Números",
  cartoes: "Cartões", links: "Links", contas: "Contas", prompt: "Prompt",
};

/* ───── copiar e colar células do bloco Contas (texto + cor de fundo + estilo, como no Excel) ───── */
export interface CelulaCopiada { texto: string; cor: string; estilo: EstiloDeCelula }
export interface FaixaDeContas { l1: number; l2: number; c1: number; c2: number }
/** O que colar: tudo (Ctrl+V), só o texto (Ctrl+Shift+V) ou só a formatação — cor de fundo e estilo (Ctrl+Alt+V). */
export type ModoDeColar = "tudo" | "texto" | "formato";

/** Copia as células da faixa, com o texto, a cor de fundo e o estilo de cada uma. */
export function copiarCelulas(d: DadosContas, f: FaixaDeContas): CelulaCopiada[][] {
  const grade: CelulaCopiada[][] = [];
  for (let l = f.l1; l <= f.l2; l++) {
    const linha: CelulaCopiada[] = [];
    for (let c = f.c1; c <= f.c2; c++) linha.push({ texto: d.celulas[l]?.[c] ?? "", cor: d.cores?.[l]?.[c] ?? "", estilo: { ...(d.estilos?.[l]?.[c] ?? {}) } });
    grade.push(linha);
  }
  return grade;
}

/**
 * Cola o bloco copiado a partir da célula (l, c). Se `alvo` (a seleção) for maior que o bloco, o bloco se repete para preenchê-la (um valor só preenche tudo).
 * A tabela cresce se o bloco passar da borda (até o limite). Ao colar a formatação, a célula copiada SEM cor ou estilo também limpa o destino, como no Excel.
 */
export function colarCelulas(d: DadosContas, bloco: CelulaCopiada[][], l: number, c: number, modo: ModoDeColar, alvo?: FaixaDeContas): DadosContas {
  const bl = bloco.length, bc = bloco[0]?.length ?? 0;
  if (!bl || !bc) return d;
  const altura = Math.max(bl, alvo ? alvo.l2 - alvo.l1 + 1 : 1), largura = Math.max(bc, alvo ? alvo.c2 - alvo.c1 + 1 : 1);
  const base = redimensionarContas(d, Math.max(d.linhas, l + altura), Math.max(d.colunas, c + largura));
  const mexe = (i: number, j: number) => i >= l && i < l + altura && j >= c && j < c + largura;
  const origem = (i: number, j: number) => bloco[(i - l) % bl]![(j - c) % bc]!;
  const celulas = base.celulas.map((linha, i) => linha.map((cel, j) => (modo !== "formato" && mexe(i, j) ? origem(i, j).texto.slice(0, TAMANHO_MAXIMO_DA_CELULA) : cel)));
  const { cores: _c, estilos: _e, ...resto } = base;
  if (modo === "texto") return { ...resto, celulas, ...(base.cores ? { cores: base.cores } : {}), ...(base.estilos ? { estilos: base.estilos } : {}) };
  const cores = celulas.map((linha, i) => linha.map((_, j) => (mexe(i, j) ? origem(i, j).cor : base.cores?.[i]?.[j] ?? "")));
  const estilos = celulas.map((linha, i) => linha.map((_, j) => (mexe(i, j) ? estiloSaneado(origem(i, j).estilo) : base.estilos?.[i]?.[j] ?? {})));
  return { ...resto, celulas, ...(cores.some((x) => x.some(Boolean)) ? { cores } : {}), ...(temEstilo(estilos) ? { estilos } : {}) };
}
