/**
 * O DINHEIRO ENQUANTO SE DIGITA, em todo o app: a pessoa escreve os reais e o ",00" já aparece
 * sozinho ("1000" → "R$ 1.000,00"). A vírgula (ou o ponto) leva aos centavos ("12,5" → "R$ 12,50").
 *
 * Aqui só há contas (sem tela), para testar. Quem desenha é `components/ui/CampoDeMoeda.tsx`.
 */
import { lerNumero } from "@/lib/marketing/calculadora";

export const REAL = "R$";
const MAXIMO_DE_REAIS = 11;
/** O mesmo espaço (que não quebra) do formatador de moeda do navegador. */
const ESPACO = "\u00a0";

const comMilhar = (inteiro: string) => inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const inicioDe = (simbolo: string, negativo: boolean) =>
  `${negativo ? "-" : ""}${simbolo ? simbolo + ESPACO : ""}`;

/** 100000 → "R$ 1.000,00"; `null` → "" (campo vazio). */
export function textoDaMoeda(centavos: number | null | undefined, simbolo = REAL): string {
  if (centavos === null || centavos === undefined || !Number.isFinite(centavos)) return "";
  const c = Math.round(Math.abs(centavos));
  const inteiro = comMilhar(String(Math.floor(c / 100)));
  return `${inicioDe(simbolo, centavos < 0)}${inteiro},${String(c % 100).padStart(2, "0")}`;
}

/** "R$ 1.000,00", "1000", "1.234,5" → centavos; vazio ou ilegível → `null`. */
export function centavosDaMoeda(texto: string): number | null {
  const n = lerNumero(texto);
  return n === null ? null : Math.round(n * 100);
}

/** Qualquer texto de valor, no formato do campo (o que não é número vira vazio). */
export function normalizarMoeda(texto: string, simbolo = REAL): string {
  return texto === "" ? "" : textoDaMoeda(centavosDaMoeda(texto), simbolo);
}

export interface Digitacao {
  /** O texto do campo antes da tecla. */
  antes: string;
  /** O que o navegador deixou no campo depois da tecla, e onde ficou o cursor. */
  agora: string;
  cursor: number;
  /** O que foi digitado (`InputEvent.data`) e como (`InputEvent.inputType`), quando se sabe. */
  dado?: string | null;
  tipo?: string | null;
  simbolo?: string;
  aceitaNegativo?: boolean;
  /** O `peloPonto` da tecla anterior. */
  peloPonto?: boolean;
}

export interface Digitado {
  texto: string;
  cursor: number;
  /** Um ponto levou aos centavos e ainda pode ser o do milhar: o 3º número depois dele decide. */
  peloPonto: boolean;
}

/**
 * O texto certo do campo depois de uma tecla, e onde o cursor deve ficar. O ponto serve aos dois
 * costumes: "249.90" são centavos e "1.500" é o milhar (vira milhar no terceiro número).
 */
export function digitarMoeda(d: Digitacao): Digitado {
  const r = aplicarTecla(d);
  const numero = /^\d$/.test(d.dado ?? "");
  return {
    texto: r.texto,
    cursor: r.cursor,
    peloPonto: !r.milhar && (d.dado === "." || (numero && !!d.peloPonto)),
  };
}

function aplicarTecla(d: Digitacao): { texto: string; cursor: number; milhar?: boolean } {
  const simbolo = d.simbolo ?? REAL;
  const apagando = (d.tipo ?? "").startsWith("delete");
  const negativo = !!d.aceitaNegativo && /[-−–(]/.test(d.agora);
  const inicio = inicioDe(simbolo, negativo);

  // Só números, vírgulas e pontos; o cursor acompanha o que saiu antes dele.
  let limpo = "";
  let cursor = 0;
  let pontoDecimal = -1;
  for (let i = 0; i < d.agora.length; i += 1) {
    const ch = d.agora[i]!;
    if (ch === ".") {
      pontoDecimal = limpo.length;
      continue;
    }
    if (!/[\d,]/.test(ch)) continue;
    limpo += ch;
    if (i < d.cursor) cursor += 1;
  }
  const antesTinha = d.antes.includes(",");
  const virgulas = limpo.split(",").length - 1;

  const montar = (
    inteiroBruto: string,
    centavosBruto: string,
    onde: number,
    nosCentavos: boolean,
  ) => {
    const semZeros = inteiroBruto.replace(/^0+(?=\d)/, "").slice(0, MAXIMO_DE_REAIS);
    const cent = centavosBruto.slice(0, 2).padEnd(2, "0");
    if (semZeros === "" && cent === "00" && !nosCentavos)
      return negativo ? { texto: "-", cursor: 1 } : { texto: "", cursor: 0 };
    const inteiro = comMilhar(semZeros || "0");
    const texto = `${inicio}${inteiro},${cent}`;
    if (nosCentavos)
      return { texto, cursor: inicio.length + inteiro.length + 1 + Math.min(2, onde) };
    // O cursor fica depois da mesma quantidade de números (sem contar os zeros que saíram).
    const alvo = semZeros === "" ? 1 : Math.max(0, onde - (inteiroBruto.length - semZeros.length));
    let vistos = 0;
    let pos = 0;
    while (pos < inteiro.length && vistos < alvo) {
      if (inteiro[pos] !== ".") vistos += 1;
      pos += 1;
    }
    return { texto, cursor: inicio.length + pos };
  };

  const digitouVirgula = d.dado === "," || d.dado === "." || (antesTinha && virgulas > 1);
  if (digitouVirgula) {
    // A vírgula nunca se repete: ela leva o cursor para os centavos.
    if (d.dado === "." || !antesTinha || virgulas <= 1) {
      const [i = "", c = ""] = limpo.split(",");
      if (antesTinha || d.dado === ".") return montar(i, c, 0, true);
      // Primeira vírgula num campo sem ela: o que vem depois já são os centavos.
      return montar(i, c, c.length, true);
    }
    const primeira = limpo.indexOf(",");
    const ultima = limpo.lastIndexOf(",");
    // Das vírgulas, a nova é a que está logo antes do cursor.
    const nova = limpo[cursor - 1] === "," ? cursor - 1 : ultima;
    const velha = nova === primeira ? ultima : primeira;
    const resto = limpo.slice(0, nova) + limpo.slice(nova + 1);
    const corte = velha > nova ? velha - 1 : velha;
    return montar(resto.slice(0, corte), resto.slice(corte + 1), 0, true);
  }

  if (virgulas === 0) {
    const antes = d.antes.replace(/[^\d,]/g, "");
    // Apagou a vírgula: ela não sai. Com ",00" apaga o último real; senão o cursor passa por ela.
    if (apagando && antesTinha && antes.length === limpo.length + 1) {
      const [i = "", c = ""] = antes.split(",");
      if (c === "00" && d.tipo !== "deleteContentForward")
        return montar(i.slice(0, -1), c, i.length - 1, false);
      return montar(i, c, i.length, false);
    }
    // Colado "249.90": o ponto com um ou dois números depois são os centavos.
    const depois = limpo.length - pontoDecimal;
    if (pontoDecimal > 0 && !antesTinha && (depois === 1 || depois === 2) && !d.dado)
      return montar(limpo.slice(0, pontoDecimal), limpo.slice(pontoDecimal), depois, true);
    return montar(limpo, "", limpo.length === 0 ? 0 : cursor, false);
  }

  const corte = limpo.indexOf(",");
  let inteiro = limpo.slice(0, corte);
  let cent = limpo.slice(corte + 1).replace(/,/g, "");
  if (cursor <= corte) return montar(inteiro, cent, cursor, false);

  let onde = cursor - corte - 1;
  if (apagando) {
    const centAntes = d.antes.split(",")[1] ?? "";
    const zerou = /^0*$/.test(cent);
    // Em ",00" não há centavo para apagar: apaga o último real.
    if (zerou && centAntes === "00") {
      inteiro = inteiro.slice(0, -1);
      return montar(inteiro, "", inteiro.length, false);
    }
    return zerou ? montar(inteiro, "", inteiro.length, false) : montar(inteiro, cent, onde, true);
  }
  if (cent.length > 2) {
    if (d.peloPonto && cent.length === 3 && onde === 3)
      return { ...montar(inteiro + cent, "", inteiro.length + 3, false), milhar: true };
    // No fim de um valor ",00" (tocou no canto do campo): o número entra nos reais.
    if (cent.length === 3 && onde === 3 && cent.startsWith("00"))
      return montar(inteiro + cent[2], "", inteiro.length + 1, false);
    // Nos centavos, o número novo ocupa o lugar do seguinte.
    cent = cent.slice(0, onde) + cent.slice(onde + 1);
    onde = Math.min(2, onde);
  }
  return montar(inteiro, cent, onde, true);
}
