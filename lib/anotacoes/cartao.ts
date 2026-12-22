/** O visual dos cards de página (a tela inicial das Anotações e a galeria dentro de uma página). */

/** As cores que um card pode ter (o gradiente da capa). A ordem importa: a cor "automática" de uma página é um destes, escolhido pelo id. */
export const CORES_DOS_CARDS = [
  { nome: "laranja", rotulo: "Laranja", par: ["#c8773a", "#e8a56c"] },
  { nome: "roxo", rotulo: "Roxo", par: ["#7b5cc4", "#a58be0"] },
  { nome: "turquesa", rotulo: "Turquesa", par: ["#2f8f83", "#5fc2b3"] },
  { nome: "azul", rotulo: "Azul", par: ["#3b7dd8", "#79aef0"] },
  { nome: "rosa", rotulo: "Rosa", par: ["#c2527a", "#ec8fb0"] },
  { nome: "verde", rotulo: "Verde", par: ["#6b8f3a", "#a3c76a"] },
  { nome: "dourado", rotulo: "Dourado", par: ["#b8903a", "#e6c46e"] },
  { nome: "indigo", rotulo: "Índigo", par: ["#5b6ad0", "#8f9bf0"] },
] as const;
export type NomeDaCorDoCard = (typeof CORES_DOS_CARDS)[number]["nome"];
export const ehCorDeCard = (v: unknown): v is NomeDaCorDoCard => CORES_DOS_CARDS.some((c) => c.nome === v);

/** A cor do card: a que foi escolhida (`capa`) ou, sem escolha, sempre a mesma para a mesma página (vem do id), para os cards ficarem variados e bonitos. */
export function corDaNota(id: string, capa?: unknown): [string, string] {
  const escolhida = CORES_DOS_CARDS.find((c) => c.nome === capa);
  if (escolhida) return [...escolhida.par];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return [...CORES_DOS_CARDS[h % CORES_DOS_CARDS.length]!.par];
}

export const dataCurta = (iso: string) => {
  const d = new Date(iso), hoje = new Date();
  if (d.toDateString() === hoje.toDateString()) return `Hoje, ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
  return d.toLocaleDateString("pt-BR", { day: "numeric", month: "short", ...(d.getFullYear() !== hoje.getFullYear() ? { year: "numeric" } : {}) });
};
