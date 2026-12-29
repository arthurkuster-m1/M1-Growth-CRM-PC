/**
 * AS CONTAS DO CRM SIMPLES (barbearia, salão, clínica): quando a pessoa veio, se falou com a
 * empresa e se sumiu. Tudo puro — a rota lê o banco e a tela só desenha.
 *
 * Uma VISITA é um dia em que a pessoa comprou algo ou teve um compromisso marcado como realizado
 * na Agenda. Duas vendas no mesmo dia são uma visita só.
 */

/** Um cliente na lista do CRM simples. */
export interface ClienteSimples {
  id: string;
  nome: string;
  telefone: string | null;
  email: string | null;
  tags: string[];
  /** Quando entrou na lista (ISO). */
  entrou_em: string;
  /** `AAAA-MM-DD` da última visita; `null` = nunca veio. */
  ultima_visita: string | null;
  visitas: number;
  pago_cents: number;
  em_aberto_cents: number;
  proximo_vencimento: string | null;
  /** A última mensagem que a PESSOA mandou (ISO); `null` = nunca entrou em contato. */
  ultimo_contato: string | null;
  /** A empresa já mandou mensagem (mesmo sem resposta). */
  ja_chamamos: boolean;
  conversa_id: string | null;
  /** O próximo horário marcado na Agenda (ISO); `null` = nenhum. */
  proximo_horario: string | null;
  /** Bloqueado, ou disse que não quer receber mensagens da empresa. */
  nao_chamar: boolean;
}

export const FILTROS_DE_CLIENTES = [
  "todos",
  "falaram",
  "nao_falaram",
  "em_dia",
  "sumidos",
  "nunca_vieram",
  "devendo",
] as const;
export type FiltroDeClientes = (typeof FILTROS_DE_CLIENTES)[number];

export const ORDENS_DE_CLIENTES = ["recentes", "nome", "sumidos", "gastaram"] as const;
export type OrdemDeClientes = (typeof ORDENS_DE_CLIENTES)[number];

const DIA = /^\d{4}-\d{2}-\d{2}$/;

/** Quantos dias entre duas datas de calendário (`AAAA-MM-DD`). */
export function diasEntre(de: string, ate: string): number {
  return Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);
}

/**
 * O dia em que a pessoa veio, de uma venda. A venda do CRM simples guarda o dia do atendimento;
 * a que foi paga depois (fiado, parcelada) não pode empurrar a visita para o dia do pagamento, por
 * isso vale a data mais antiga. Data futura é previsão, não visita.
 */
export function diaDaVisita(
  venda: { atendida_em: string | null; paga_em: string | null; criada_em: string },
  hoje: string,
): string {
  const candidatas = [venda.atendida_em, venda.paga_em]
    .filter((d): d is string => typeof d === "string" && DIA.test(d) && d <= hoje)
    .sort();
  return candidatas[0] ?? venda.criada_em.slice(0, 10);
}

/** Os dias distintos em que a pessoa veio → quantas visitas e a última. */
export function resumoDasVisitas(dias: Iterable<string>): {
  visitas: number;
  ultima: string | null;
} {
  const distintos = [...new Set(dias)].sort();
  return { visitas: distintos.length, ultima: distintos[distintos.length - 1] ?? null };
}

export type SituacaoDoCliente = "em_dia" | "sumido" | "nunca_veio";

export function situacaoDoCliente(
  c: Pick<ClienteSimples, "ultima_visita">,
  hoje: string,
  diasParaSumido: number,
): SituacaoDoCliente {
  if (!c.ultima_visita) return "nunca_veio";
  return diasEntre(c.ultima_visita, hoje) > diasParaSumido ? "sumido" : "em_dia";
}

/** "hoje", "ontem", "há 12 dias", "há 3 meses" — como se fala no balcão. */
export function haQuantoTempo(dia: string, hoje: string): string {
  const n = diasEntre(dia, hoje);
  if (n <= 0) return "hoje";
  if (n === 1) return "ontem";
  if (n < 60) return `há ${n} dias`;
  const meses = Math.floor(n / 30);
  if (meses < 24) return `há ${meses} meses`;
  return `há ${Math.max(2, Math.floor(n / 365))} anos`;
}

const semAcento = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Busca por nome, e-mail, etiqueta ou telefone (com ou sem pontuação). */
export function combinaComABusca(c: ClienteSimples, busca: string): boolean {
  const termo = semAcento(busca.trim());
  if (termo === "") return true;
  if (semAcento([c.nome, c.email ?? "", ...c.tags].join(" ")).includes(termo)) return true;
  const digitos = termo.replace(/\D/g, "");
  return digitos.length >= 3 && (c.telefone ?? "").replace(/\D/g, "").includes(digitos);
}

export function passaNoFiltro(
  c: ClienteSimples,
  filtro: FiltroDeClientes,
  hoje: string,
  diasParaSumido: number,
): boolean {
  switch (filtro) {
    case "todos":
      return true;
    case "falaram":
      return c.ultimo_contato !== null;
    case "nao_falaram":
      return c.ultimo_contato === null;
    case "em_dia":
      return situacaoDoCliente(c, hoje, diasParaSumido) === "em_dia";
    case "sumidos":
      return situacaoDoCliente(c, hoje, diasParaSumido) === "sumido";
    case "nunca_vieram":
      return c.ultima_visita === null;
    case "devendo":
      return c.em_aberto_cents > 0;
  }
}

export function ordenarClientes(
  lista: readonly ClienteSimples[],
  ordem: OrdemDeClientes,
): ClienteSimples[] {
  const porNome = (a: ClienteSimples, b: ClienteSimples) => a.nome.localeCompare(b.nome, "pt-BR");
  const copia = [...lista];
  switch (ordem) {
    case "nome":
      return copia.sort(porNome);
    case "gastaram":
      return copia.sort((a, b) => b.pago_cents - a.pago_cents || porNome(a, b));
    case "sumidos":
      // Quem veio há mais tempo primeiro; quem nunca veio fica no fim.
      return copia.sort(
        (a, b) =>
          (a.ultima_visita ?? "9999-99-99").localeCompare(b.ultima_visita ?? "9999-99-99") ||
          porNome(a, b),
      );
    case "recentes": {
      // O último movimento: a visita ou, para quem nunca veio, o dia em que entrou na lista.
      const quando = (c: ClienteSimples) => c.ultima_visita ?? c.entrou_em.slice(0, 10);
      return copia.sort((a, b) => quando(b).localeCompare(quando(a)) || porNome(a, b));
    }
  }
}
