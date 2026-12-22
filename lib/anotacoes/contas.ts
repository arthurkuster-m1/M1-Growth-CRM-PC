/**
 * O motor de CONTAS (bloco "Contas": tabela estilo Excel com fórmulas básicas). Só contas, sem React e sem `eval`:
 * um analisador próprio lê a fórmula e só entende números, células (A1), intervalos (A1:A5), + − × ÷ ^, %, parênteses e algumas funções.
 *
 * Como escrever (pt-BR): a fórmula começa com "=". Decimal com vírgula ou ponto (1,5 ou 1.5); entre os valores de uma função usa-se ";" (=SOMA(A1;B2)).
 * Funções: SOMA, MEDIA, MIN, MAX, CONT, PRODUTO, ABS, RAIZ, ARRED (e os nomes em inglês SUM, AVERAGE, COUNT, PRODUCT, SQRT, ROUND).
 * Uma célula sem "=" é número (se parecer: "R$ 1.234,56", "12%", "1234.5") ou texto.
 */

export const MAXIMO_DE_LINHAS = 60;
export const MAXIMO_DE_COLUNAS = 12;
export const TAMANHO_MAXIMO_DA_CELULA = 300;

/** O resultado de uma célula: número, texto ou erro (que se espalha para quem usa a célula). */
export type Resultado = { n: number; vazio?: boolean } | { t: string } | { erro: string };
export const ehErro = (r: Resultado): r is { erro: string } => "erro" in r;

/** "A" → 0, "B" → 1, … "Z" → 25, "AA" → 26. */
export function colunaParaIndice(letras: string): number {
  let n = 0;
  for (const c of letras.toUpperCase()) n = n * 26 + (c.charCodeAt(0) - 64);
  return n - 1;
}
/** 0 → "A", 26 → "AA". */
export function indiceParaColuna(i: number): string {
  let n = i + 1, s = "";
  while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

/** Lê um número como a pessoa escreve: "R$ 1.234,56", "1.234,5", "1234.5", "-3", "12%" (→ 0,12). Nulo se não for número. */
export function lerNumero(bruto: string): number | null {
  let t = bruto.trim().replace(/^R\$\s*/i, "").replace(/\s+/g, "");
  if (t === "") return null;
  let pct = false;
  if (t.endsWith("%")) { pct = true; t = t.slice(0, -1); }
  const sinal = t.startsWith("-") ? -1 : 1;
  if (t.startsWith("-") || t.startsWith("+")) t = t.slice(1);
  let valor: number;
  if (t.includes(",")) {
    // pt-BR: pontos são milhares, a vírgula é o decimal
    if (!/^(\d{1,3}(\.\d{3})+|\d+),\d+$/.test(t) && !/^\d+,\d+$/.test(t)) return null;
    valor = Number(t.replace(/\./g, "").replace(",", "."));
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t) && !t.startsWith("0.")) {
    valor = Number(t.replace(/\./g, ""));   // 1.234 → 1234
  } else if (/^\d+(\.\d+)?$/.test(t)) {
    valor = Number(t);
  } else return null;
  if (!Number.isFinite(valor)) return null;
  return sinal * valor * (pct ? 0.01 : 1);
}

/** O número pronto para a tela: pt-BR, até 6 casas (sem o ruído de ponto flutuante). */
export function formatarNumero(n: number): string {
  if (!Number.isFinite(n)) return "#NÚM!";
  const limpo = Number(n.toPrecision(12));
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 6 }).format(limpo);
}

/** Como a célula mostra um número: reais (R$ 1.234,56), número com 2 casas, inteiro ou percentual (0,12 → 12%). Sem formato, vale o jeito geral. */
export type FormatoNumero = "reais" | "numero" | "inteiro" | "percentual";
export const FORMATOS_DE_NUMERO: readonly FormatoNumero[] = ["reais", "numero", "inteiro", "percentual"];
export const NOME_DO_FORMATO: Record<FormatoNumero, string> = { reais: "Reais (R$)", numero: "Número (2 casas)", inteiro: "Inteiro", percentual: "Percentual (%)" };

export function formatarComFormato(n: number, f: FormatoNumero): string {
  if (!Number.isFinite(n)) return "#NÚM!";
  const v = Number(n.toPrecision(12));
  const sem0 = (x: number, casas: number) => (Number(x.toFixed(casas)) === 0 ? 0 : x);   // nada de "-0,00"
  switch (f) {
    case "reais": return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(sem0(v, 2));
    case "numero": return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(sem0(v, 2));
    case "inteiro": return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(sem0(v, 0));
    case "percentual": return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(sem0(v * 100, 2))}%`;
  }
}

/** Para onde vai a seleção com uma seta (parada na borda da tabela). */
export function moverSelecao(l: number, c: number, tecla: string, linhas: number, colunas: number): [number, number] {
  const dl = tecla === "ArrowDown" ? 1 : tecla === "ArrowUp" ? -1 : 0, dc = tecla === "ArrowRight" ? 1 : tecla === "ArrowLeft" ? -1 : 0;
  return [Math.min(linhas - 1, Math.max(0, l + dl)), Math.min(colunas - 1, Math.max(0, c + dc))];
}

/* ───── fórmula ───── */
type Ficha =
  | { k: "num"; v: number }
  | { k: "ref"; l: number; c: number }
  | { k: "nome"; v: string }
  | { k: "op"; v: string };

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();

function fichas(fonte: string): Ficha[] | null {
  const saida: Ficha[] = [];
  let i = 0;
  while (i < fonte.length) {
    const ch = fonte[i]!;
    if (/\s/.test(ch)) { i++; continue; }
    const resto = fonte.slice(i);
    let m = /^\d+(?:[.,]\d+)?/.exec(resto) ?? /^[.,]\d+/.exec(resto);
    if (m) { saida.push({ k: "num", v: Number(m[0].replace(",", ".")) }); i += m[0].length; continue; }
    m = /^([A-Za-z]{1,2})(\d{1,3})(?![A-Za-z0-9_(])/.exec(resto);
    if (m) { saida.push({ k: "ref", c: colunaParaIndice(m[1]!), l: Number(m[2]) - 1 }); i += m[0].length; continue; }
    m = /^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9_.]*/.exec(resto);
    if (m) { saida.push({ k: "nome", v: semAcento(m[0]) }); i += m[0].length; continue; }
    if ("+-*/^()%;:×÷".includes(ch)) { saida.push({ k: "op", v: ch === "×" ? "*" : ch === "÷" ? "/" : ch }); i++; continue; }
    return null;
  }
  return saida;
}

interface Intervalo { de: { l: number; c: number }; ate: { l: number; c: number } }
type Valor = Resultado | { intervalo: Intervalo };

type Leitor = (l: number, c: number) => Resultado;

class Erro extends Error { constructor(public codigo: string) { super(codigo); } }

const FUNCOES: Record<string, (args: number[]) => number> = {
  SOMA: (a) => a.reduce((x, y) => x + y, 0), SUM: (a) => a.reduce((x, y) => x + y, 0),
  MEDIA: (a) => { if (!a.length) throw new Erro("#DIV/0!"); return a.reduce((x, y) => x + y, 0) / a.length; },
  MIN: (a) => (a.length ? Math.min(...a) : 0), MAX: (a) => (a.length ? Math.max(...a) : 0),
  CONT: (a) => a.length, PRODUTO: (a) => (a.length ? a.reduce((x, y) => x * y, 1) : 0),
};
FUNCOES.AVERAGE = FUNCOES.MEDIA!; FUNCOES.COUNT = FUNCOES.CONT!; FUNCOES.PRODUCT = FUNCOES.PRODUTO!;
const UNARIAS: Record<string, (x: number) => number> = {
  ABS: Math.abs, RAIZ: (x) => { if (x < 0) throw new Erro("#NÚM!"); return Math.sqrt(x); },
};
UNARIAS.SQRT = UNARIAS.RAIZ!;

/** Calcula uma fórmula (o texto depois do "="). `ler` devolve o resultado de outra célula. */
export function calcularFormula(fonte: string, ler: Leitor): Resultado {
  const tokens = fichas(fonte);
  if (!tokens || tokens.length === 0) return { erro: "#ERRO!" };
  const f: Ficha[] = tokens;
  let p = 0;
  const vi = (): Ficha | undefined => f[p];
  const ehOp = (v: string) => { const x = vi(); return x?.k === "op" && x.v === v; };

  const numero = (v: Valor): number => {
    if ("intervalo" in v) throw new Erro("#VALOR!");
    if ("erro" in v) throw new Erro(v.erro);
    if ("t" in v) throw new Erro("#VALOR!");
    return v.n;
  };
  const doIntervalo = (r: Intervalo): number[] => {
    const nums: number[] = [];
    for (let l = Math.min(r.de.l, r.ate.l); l <= Math.max(r.de.l, r.ate.l); l++)
      for (let c = Math.min(r.de.c, r.ate.c); c <= Math.max(r.de.c, r.ate.c); c++) {
        const x = ler(l, c);
        if ("erro" in x) throw new Erro(x.erro);
        if ("n" in x && !x.vazio) nums.push(x.n);   // texto e células vazias não entram na conta da função
      }
    return nums;
  };

  function expressao(): Valor {
    let esq = termo();
    while (ehOp("+") || ehOp("-")) {
      const op = (f[p++] as { v: string }).v;
      const dir = termo();
      esq = { n: op === "+" ? numero(esq) + numero(dir) : numero(esq) - numero(dir) };
    }
    return esq;
  }
  function termo(): Valor {
    let esq = unario();
    while (ehOp("*") || ehOp("/")) {
      const op = (f[p++] as { v: string }).v;
      const dir = unario();
      if (op === "*") esq = { n: numero(esq) * numero(dir) };
      else { const d = numero(dir); if (d === 0) throw new Erro("#DIV/0!"); esq = { n: numero(esq) / d }; }
    }
    return esq;
  }
  function unario(): Valor {
    if (ehOp("-")) { p++; return { n: -numero(unario()) }; }
    if (ehOp("+")) { p++; return unario(); }
    return potencia();
  }
  function potencia(): Valor {
    const base = percentual();
    if (ehOp("^")) { p++; const r = Math.pow(numero(base), numero(unario())); if (!Number.isFinite(r)) throw new Erro("#NÚM!"); return { n: r }; }
    return base;
  }
  function percentual(): Valor {
    let v = atomo();
    while (ehOp("%")) { p++; v = { n: numero(v) / 100 }; }
    return v;
  }
  function atomo(): Valor {
    const x = f[p++];
    if (!x) throw new Erro("#ERRO!");
    if (x.k === "num") return { n: x.v };
    if (x.k === "ref") {
      if (ehOp(":")) {
        p++;
        const y = f[p++];
        if (!y || y.k !== "ref") throw new Erro("#ERRO!");
        return { intervalo: { de: { l: x.l, c: x.c }, ate: { l: y.l, c: y.c } } };
      }
      if (x.l < 0 || x.l >= MAXIMO_DE_LINHAS || x.c < 0 || x.c >= MAXIMO_DE_COLUNAS) throw new Erro("#REF!");
      return ler(x.l, x.c);
    }
    if (x.k === "op" && x.v === "(") {
      const v = expressao();
      if (!ehOp(")")) throw new Erro("#ERRO!");
      p++;
      return v;
    }
    if (x.k === "nome") {
      if (!ehOp("(")) throw new Erro("#NOME?");
      p++;
      const args: Valor[] = [];
      if (!ehOp(")")) {
        args.push(expressao());
        while (ehOp(";")) { p++; args.push(expressao()); }
      }
      if (!ehOp(")")) throw new Erro("#ERRO!");
      p++;
      const nome = x.v;
      if (nome === "ARRED" || nome === "ROUND") {
        if (args.length < 1 || args.length > 2) throw new Erro("#ERRO!");
        const casas = args[1] ? Math.round(numero(args[1])) : 0;
        if (casas < 0 || casas > 10) throw new Erro("#NÚM!");
        const fator = 10 ** casas;
        return { n: Math.round((numero(args[0]!) + Number.EPSILON) * fator) / fator };
      }
      if (nome in UNARIAS) {
        if (args.length !== 1) throw new Erro("#ERRO!");
        return { n: UNARIAS[nome]!(numero(args[0]!)) };
      }
      if (nome in FUNCOES) {
        const nums = args.flatMap((a) => ("intervalo" in a ? doIntervalo(a.intervalo) : [numero(a)]));
        return { n: FUNCOES[nome]!(nums) };
      }
      throw new Erro("#NOME?");
    }
    throw new Erro("#ERRO!");
  }

  try {
    const v = expressao();
    if (p < f.length) return { erro: "#ERRO!" };
    const n = numero(v);
    return Number.isFinite(n) ? { n } : { erro: "#NÚM!" };
  } catch (e) {
    return { erro: e instanceof Erro ? e.codigo : "#ERRO!" };
  }
}

/** O resultado de TODAS as células da planilha (`celulas[linha][coluna]`), com o aviso de referência circular. */
export function calcularPlanilha(celulas: readonly (readonly string[])[]): Resultado[][] {
  const pronto = new Map<string, Resultado>();
  const emConta = new Set<string>();
  const ler = (l: number, c: number): Resultado => {
    const chave = `${l}:${c}`;
    const feito = pronto.get(chave);
    if (feito) return feito;
    const cru = celulas[l]?.[c] ?? "";
    let r: Resultado;
    if (cru.trim() === "") r = { n: 0, vazio: true };
    else if (cru.trim().startsWith("=")) {
      if (emConta.has(chave)) return { erro: "#CIRC!" };
      emConta.add(chave);
      r = calcularFormula(cru.trim().slice(1), ler);
      emConta.delete(chave);
    } else {
      const n = lerNumero(cru);
      r = n === null ? { t: cru } : { n };
    }
    pronto.set(chave, r);   // quem depende de uma célula em ciclo também fica com o erro (como no Excel)
    return r;
  };
  return celulas.map((linha, l) => linha.map((_, c) => ler(l, c)));
}

/**
 * O que a célula mostra quando não está sendo editada: a fórmula vira o valor; o resto fica como foi digitado.
 * Com `formato`, todo resultado numérico (digitado ou calculado) aparece nesse formato; texto e erro não mudam.
 */
export function textoDaCelula(cru: string, r: Resultado, formato?: FormatoNumero): string {
  if (formato && "n" in r && !r.vazio) return formatarComFormato(r.n, formato);
  if (!cru.trim().startsWith("=")) return cru;
  if ("erro" in r) return r.erro;
  if ("n" in r) return formatarNumero(r.n);
  return r.t;
}
