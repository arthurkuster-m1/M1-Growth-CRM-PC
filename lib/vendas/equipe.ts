/**
 * O PAINEL DA EQUIPE (Vendas › Equipe): quem treinou, quanto acerta, se melhorou e onde precisa de ajuda. Tudo sai de
 * `vendas_treinos` dos últimos 60 dias: os 30 mais recentes são o retrato, os 30 de antes mostram a evolução. PURO.
 */
import { LICOES } from "./metodos";
import { IDS_DAS_OBJECOES, type TipoDeObjecao } from "./objecoes";
import { taxaDeAcerto, tipoMaisFraco, type RespostaDoTreino } from "./treino";

export const DIAS_DO_PAINEL = 30;
/** Menos respostas do que isto num dos períodos não diz se a pessoa melhorou. */
const MINIMO_PARA_COMPARAR = 5;

export interface TreinoDaPessoa extends RespostaDoTreino {
  user_id: string;
}
export interface MembroDaEquipe {
  user_id: string;
  nome: string;
  /** Vendedor aparece sempre; gerente e dono, só quando treinam. */
  vendedor: boolean;
}

export interface PessoaNoPainel {
  id: string;
  nome: string;
  /** Há quantos dias foi o último treino; `null` = nenhum em 60 dias. */
  parado: number | null;
  /** Dias com treino, em 30. */
  dias: number;
  respostas: number;
  /** %; `null` sem resposta em 30 dias. */
  acerto: number | null;
  /** Pontos de acerto a mais ou a menos que nos 30 dias de antes; `null` = pouco dado. */
  evolucao: number | null;
  licoes: number;
  fraco: TipoDeObjecao | null;
}
export interface PainelDaEquipe {
  pessoas: PessoaNoPainel[];
  /** Quantas treinaram nos últimos 7 dias. */
  naSemana: number;
  acerto: number | null;
  /** Só os tipos com resposta, do pior para o melhor. */
  porTipo: { tipo: TipoDeObjecao; acerto: number; respostas: number }[];
  /** As objeções que mais derrubam a equipe. */
  maisErradas: { objecao: string; erros: number; respostas: number }[];
  totalDeLicoes: number;
}

const entreDias = (de: string, ate: string): number =>
  Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000);
const porcento = (rs: readonly RespostaDoTreino[]): number | null =>
  rs.length ? Math.round(taxaDeAcerto(rs) * 100) : null;

export function painelDaEquipe({
  membros,
  treinos,
  feitas,
  objecoes,
  hoje,
  diaDe,
}: {
  membros: readonly MembroDaEquipe[];
  treinos: readonly TreinoDaPessoa[];
  /** Lições acertadas, sem prazo. */
  feitas: ReadonlyArray<{ user_id: string; item: string }>;
  /** A chave da objeção → a frase. */
  objecoes: ReadonlyMap<string, string>;
  /** AAAA-MM-DD no fuso da empresa. */
  hoje: string;
  /** O dia de um instante, no mesmo fuso. */
  diaDe: (iso: string) => string;
}): PainelDaEquipe {
  const daEquipe = new Set(membros.map((m) => m.user_id));
  // Quem já saiu da empresa não entra na conta.
  const todos = treinos
    .filter((t) => daEquipe.has(t.user_id))
    .map((t) => ({ ...t, ha: entreDias(diaDe(t.em), hoje) }));
  const recentes = todos.filter((t) => t.ha < DIAS_DO_PAINEL);
  // Decorar o roteiro não tem certo nem errado.
  const valem = <T extends RespostaDoTreino>(rs: readonly T[]) =>
    rs.filter((r) => r.jogo !== "roteiro");

  const pessoas = membros
    .map((m): PessoaNoPainel & { vendedor: boolean } => {
      const seus = todos.filter((t) => t.user_id === m.user_id);
      const agora = seus.filter((t) => t.ha < DIAS_DO_PAINEL);
      const antes = valem(seus.filter((t) => t.ha >= DIAS_DO_PAINEL && t.ha < DIAS_DO_PAINEL * 2));
      const contam = valem(agora);
      const acerto = porcento(contam);
      return {
        id: m.user_id,
        nome: m.nome,
        vendedor: m.vendedor,
        parado: seus.length ? Math.max(0, Math.min(...seus.map((t) => t.ha))) : null,
        dias: new Set(agora.map((t) => t.ha)).size,
        respostas: agora.length,
        acerto,
        evolucao:
          contam.length >= MINIMO_PARA_COMPARAR && antes.length >= MINIMO_PARA_COMPARAR
            ? acerto! - porcento(antes)!
            : null,
        licoes: new Set(feitas.filter((f) => f.user_id === m.user_id).map((f) => f.item)).size,
        fraco: tipoMaisFraco(contam),
      };
    })
    .filter((p) => p.vendedor || p.parado !== null || p.licoes > 0)
    .sort(
      (a, b) =>
        (a.parado ?? Infinity) - (b.parado ?? Infinity) ||
        b.respostas - a.respostas ||
        a.nome.localeCompare(b.nome, "pt-BR"),
    )
    .map(({ vendedor: _, ...p }) => p);

  const porItem = new Map<string, { erros: number; respostas: number }>();
  for (const t of recentes) {
    if (!t.tipo || !objecoes.has(t.item)) continue;
    const x = porItem.get(t.item) ?? { erros: 0, respostas: 0 };
    porItem.set(t.item, {
      erros: x.erros + (t.resultado === 0 ? 1 : 0),
      respostas: x.respostas + 1,
    });
  }

  return {
    pessoas,
    naSemana: pessoas.filter((p) => p.parado !== null && p.parado < 7).length,
    acerto: porcento(valem(recentes)),
    porTipo: IDS_DAS_OBJECOES.flatMap((tipo) => {
      const rs = recentes.filter((t) => t.tipo === tipo);
      return rs.length ? [{ tipo, acerto: porcento(rs)!, respostas: rs.length }] : [];
    }).sort((a, b) => a.acerto - b.acerto),
    maisErradas: [...porItem]
      .map(([chave, x]) => ({ objecao: objecoes.get(chave)!, ...x }))
      .filter((x) => x.erros >= 2)
      .sort((a, b) => b.erros - a.erros || a.respostas - b.respostas)
      .slice(0, 5),
    totalDeLicoes: LICOES.length,
  };
}
