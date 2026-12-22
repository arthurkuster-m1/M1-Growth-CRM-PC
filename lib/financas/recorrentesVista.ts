/** Recorrentes: filtrar, ordenar, agrupar e somar (contas puras, sem tela). */
import type { Recorrente } from "./recorrentes";

export type Ordem = "nome" | "valor" | "dia" | "categoria" | "conta";
export type Agrupar = "nenhum" | "categoria" | "conta" | "dia" | "tipo";
/** `dia` e `busca` (texto do nome) são opcionais: vazio = sem filtro. */
export type Filtros = {
  tipo: "todos" | "entrada" | "saida";
  conta: string;
  categoria: string;
  pausados: boolean;
  dia?: string;
  busca?: string;
};
export type Totais = { entradas: number; saidas: number; saldo: number; n: number };

/** Entradas somam, saídas subtraem: `saldo` é o que sobra (ou falta) no mês. */
export function totalizar(lista: readonly Recorrente[]): Totais {
  let entradas = 0,
    saidas = 0;
  for (const r of lista) {
    if (r.tipo === "entrada") entradas += r.valor_cents;
    else saidas += r.valor_cents;
  }
  return { entradas, saidas, saldo: entradas - saidas, n: lista.length };
}

const semAcento = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export function filtrar(lista: readonly Recorrente[], f: Filtros): Recorrente[] {
  const busca = semAcento((f.busca ?? "").trim());
  return lista.filter(
    (r) =>
      (f.pausados || r.ativo) &&
      (f.tipo === "todos" || r.tipo === f.tipo) &&
      (!f.conta || r.account_id === f.conta) &&
      (!f.categoria || r.category_id === f.categoria) &&
      (!f.dia || String(r.dia_do_mes) === f.dia) &&
      (!busca || semAcento(r.descricao).includes(busca)),
  );
}

/** Ordena por coluna; `desc` inverte. Empates desempatam pelo nome. Categoria e conta ordenam pelo NOME (`rotuloDe`). */
export function ordenar(
  lista: readonly Recorrente[],
  ordem: Ordem,
  desc = false,
  rotuloDe?: { conta: (id: string | null) => string; categoria: (id: string | null) => string },
): Recorrente[] {
  const txt = (a: string, b: string) => a.localeCompare(b, "pt-BR", { sensitivity: "base" });
  const nome = (a: Recorrente, b: Recorrente) => txt(a.descricao, b.descricao);
  const f: Record<Ordem, (a: Recorrente, b: Recorrente) => number> = {
    nome,
    // entradas contam como positivas e saídas como negativas só no agrupamento; aqui vale o valor cadastrado
    valor: (a, b) => a.valor_cents - b.valor_cents || nome(a, b),
    dia: (a, b) => a.dia_do_mes - b.dia_do_mes || nome(a, b),
    categoria: (a, b) =>
      txt(rotuloDe?.categoria(a.category_id) ?? "", rotuloDe?.categoria(b.category_id) ?? "") ||
      nome(a, b),
    conta: (a, b) =>
      txt(rotuloDe?.conta(a.account_id) ?? "", rotuloDe?.conta(b.account_id) ?? "") || nome(a, b),
  };
  const v = [...lista].sort(f[ordem]);
  return desc ? v.reverse() : v;
}

/** Grupos na ordem em que aparecem; `chave` e `rotulo` vêm de fora (nomes de conta/categoria). */
export function agrupar(
  lista: readonly Recorrente[],
  por: Agrupar,
  rotuloDe: { conta: (id: string | null) => string; categoria: (id: string | null) => string },
): { chave: string; rotulo: string; itens: Recorrente[] }[] {
  if (por === "nenhum") return [{ chave: "", rotulo: "", itens: [...lista] }];
  const g = new Map<string, { chave: string; rotulo: string; itens: Recorrente[] }>();
  for (const r of lista) {
    const [chave, rotulo] =
      por === "categoria"
        ? [r.category_id ?? "-", rotuloDe.categoria(r.category_id)]
        : por === "conta"
          ? [r.account_id ?? "-", rotuloDe.conta(r.account_id)]
          : por === "dia"
            ? [String(r.dia_do_mes).padStart(2, "0"), `Dia ${r.dia_do_mes}`]
            : [r.tipo, r.tipo === "entrada" ? "Entradas" : "Saídas"];
    const x = g.get(chave) ?? { chave, rotulo, itens: [] };
    x.itens.push(r);
    g.set(chave, x);
  }
  const v = [...g.values()];
  return por === "dia"
    ? v.sort((a, b) => a.chave.localeCompare(b.chave))
    : por === "tipo"
      ? v
      : v.sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR", { sensitivity: "base" }));
}
