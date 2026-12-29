/**
 * A SEMANA: "Fazer agora" separado em UM foco (uma etapa do plano com as tarefas dela) e nas tarefas menores,
 * que se resolvem num dia. O resto espera a vez, na ordem: primeiro o preparo (onboarding, gargalos e estudos,
 * oferta), depois validar ou vender. O que a pessoa editou no plano (`plano-editado.ts`) vale por cima.
 * Funções PURAS: é um recorte da mesma lista (`lista-unica.ts`), e cada linha aparece uma vez só.
 */
import {
  SO_DEPOIS,
  calcularCaminho,
  type Caminho,
  type EtapaDoCaminho,
  type MedidoNoCrm,
} from "./caminho";
import { acaoCurta } from "./fora-da-lista";
import {
  contextoDoGuia,
  faseEmCurso,
  fazerAgora,
  listaUnica,
  type ItemDoGuia,
} from "./lista-unica";
import { respondida, type RespostasDaFase0 } from "./onboarding";
import {
  ehMinhaEtapa,
  naOrdemDoPlano,
  planoDasRespostas,
  type PlanoEditado,
} from "./plano-editado";
import { PREPARO, ehDoPreparo, etapaDoPreparo } from "./preparo";
import { NOME_DA_FASE, type FaseDaTrilha, type MotorId } from "./trilha";
import { comTarefasLigadas } from "./trilha-calculos";

export interface ProjetoDaSemana {
  /** A etapa do preparo, o grupo do Caminho, a etapa da pessoa (`meu-1`) ou `fase` (próximos passos). */
  id: string;
  titulo: string;
  porque: string;
  /** Os textos que o app sugere (vazios na etapa da pessoa). */
  tituloDoApp: string;
  porqueDoApp: string;
  itens: ItemDoGuia[];
}

export interface DaSemana {
  foco: ProjetoDaSemana | null;
  curtas: ItemDoGuia[];
  /** Os próximos, na ordem em que viram foco. */
  depois: ProjetoDaSemana[];
  prontos: ProjetoDaSemana[];
  /** As etapas que a pessoa tirou do plano. */
  fora: ProjetoDaSemana[];
  /** Todas as etapas que têm o que fazer, na ordem do app: é o ponto de partida para editar. */
  ordemDoApp: string[];
}

const aberto = (i: ItemDoGuia) => i.estado !== "concluida";
/** A etapa da pessoa ainda sem tarefa também espera a vez dela: some quando ela a tira do plano. */
const etapaAberta = (p: ProjetoDaSemana) => p.itens.length === 0 || p.itens.some(aberto);

export function organizarSemana(
  itens: readonly ItemDoGuia[],
  caminho: Pick<Caminho, "projetos"> | null,
  /** A fase em curso, para dar nome aos passos que não são de um projeto. */
  fase: FaseDaTrilha,
  plano: PlanoEditado = {},
): DaSemana {
  const editadas = plano.etapas ?? {};
  const base = [
    ...PREPARO,
    ...(caminho?.projetos ?? []),
    ...Object.keys(editadas)
      .filter(ehMinhaEtapa)
      .map((id) => ({ id, titulo: "", porque: "" })),
    {
      id: "fase",
      titulo: `Próximos passos: ${NOME_DA_FASE[fase]}`,
      porque: "O que já está em andamento e os próximos passos da fase em curso.",
    },
  ];
  const existe = new Set<string>(base.map((p) => p.id));
  const doCaminho = new Set<string>((caminho?.projetos ?? []).map((p) => p.id));
  /** A etapa de cada linha; `null` = é uma tarefa menor. */
  const etapaDe = (i: ItemDoGuia): string | null => {
    const minha = i.caminho?.etapaDoPlano;
    if (minha) return existe.has(minha) ? minha : "fase";
    const preparo = etapaDoPreparo(i.id);
    if (preparo) return preparo;
    if (i.caminho ? i.caminho.curta : acaoCurta(i.id)) return null;
    return i.caminho && doCaminho.has(i.caminho.grupo) ? i.caminho.grupo : "fase";
  };
  const etapas = base
    .map((p): ProjetoDaSemana => ({
      id: p.id,
      titulo: editadas[p.id]?.titulo ?? p.titulo,
      porque: editadas[p.id]?.porque ?? p.porque,
      tituloDoApp: p.titulo,
      porqueDoApp: p.porque,
      itens: itens.filter((i) => etapaDe(i) === p.id),
    }))
    .filter((p) => p.itens.length > 0 || ehMinhaEtapa(p.id));
  const naFila = naOrdemDoPlano(etapas, plano.ordem);
  const noPlano = naFila.filter((p) => !editadas[p.id]?.fora);
  const abertas = comOPrazoDaFila(noPlano.filter(etapaAberta));
  const curtas = itens.filter((i) => etapaDe(i) === null);
  return {
    foco: abertas[0] ?? null,
    depois: abertas.slice(1),
    prontos: noPlano.filter((p) => !etapaAberta(p)),
    fora: naFila.filter((p) => editadas[p.id]?.fora),
    ordemDoApp: etapas.map((p) => p.id),
    // As feitas ficam no fim: a lista mostra primeiro o que falta.
    curtas: [...curtas.filter(aberto), ...curtas.filter((i) => !aberto(i))],
  };
}

/**
 * O prazo sugerido segue a fila: uma etapa por semana, e o preparo inteiro (os primeiros 7 dias) conta como
 * uma. Sem isto, "validar a oferta" venceria na mesma semana em que a oferta ainda está sendo criada.
 */
function comOPrazoDaFila(fila: readonly ProjetoDaSemana[]): ProjetoDaSemana[] {
  let semana = 0;
  let noPreparo = false;
  return fila.map((p) => {
    const preparo = ehDoPreparo(p.id);
    if (!preparo || !noPreparo) semana += 1;
    noPreparo = preparo;
    const daVez = semana;
    return {
      ...p,
      itens: p.itens.map((i) =>
        i.caminho
          ? {
              ...i,
              caminho: {
                ...i.caminho,
                etapa: Math.min(3, daVez + (SO_DEPOIS.has(i.id) ? 1 : 0)) as EtapaDoCaminho,
              },
            }
          : i,
      ),
    };
  });
}

/**
 * O Caminho e o foco da semana de uma empresa, a partir do que está guardado: o mesmo que a tela dela mostra.
 * `null` = as perguntas iniciais ainda não foram respondidas.
 */
export function semanaDaEmpresa(e: {
  respostas: RespostasDaFase0;
  feitas: readonly string[];
  passosFeitos: ReadonlySet<string>;
  tarefas: Parameters<typeof comTarefasLigadas>[1] &
    Readonly<Record<string, { taskId: string | null; status: string | null }>>;
  motores: readonly MotorId[];
  medido: MedidoNoCrm;
}): { caminho: Caminho; semana: DaSemana } | null {
  if (!Object.values(e.respostas).some(respondida)) return null;
  const caminho = calcularCaminho(e.respostas, e.medido);
  const plano = planoDasRespostas(e.respostas);
  const pedido = {
    caminho,
    ctx: comTarefasLigadas(contextoDoGuia(e.respostas, e.motores, caminho), e.tarefas),
    feitas: new Set(e.feitas),
    passosFeitos: e.passosFeitos,
    tarefas: e.tarefas,
    tiradas: plano.tiradas,
  };
  const itens = listaUnica(pedido);
  return {
    caminho,
    semana: organizarSemana(
      fazerAgora(itens, pedido).filter((i) => !i.fora),
      caminho,
      faseEmCurso(itens),
      plano,
    ),
  };
}
