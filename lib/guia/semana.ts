/**
 * A SEMANA: "Fazer agora" separado em UM foco (um projeto com as tarefas dele, como "Subir a campanha") e nas
 * coisas curtas, que se resolvem num dia. O resto espera a vez, na ordem. Funções PURAS: é um recorte da mesma
 * lista (`lista-unica.ts`), e cada linha aparece uma vez só.
 */
import { calcularCaminho, type Caminho, type GrupoDaTarefa, type MedidoNoCrm } from "./caminho";
import { acaoCurta } from "./fora-da-lista";
import {
  contextoDoGuia,
  faseEmCurso,
  fazerAgora,
  listaUnica,
  type ItemDoGuia,
} from "./lista-unica";
import { respondida, type RespostasDaFase0 } from "./onboarding";
import { NOME_DA_FASE, type FaseDaTrilha, type MotorId } from "./trilha";
import { comTarefasLigadas } from "./trilha-calculos";

export interface ProjetoDaSemana {
  /** O grupo do Caminho, ou `fase` para os próximos passos da fase em curso. */
  id: GrupoDaTarefa | "fase";
  titulo: string;
  porque: string;
  itens: ItemDoGuia[];
}

export interface DaSemana {
  foco: ProjetoDaSemana | null;
  curtas: ItemDoGuia[];
  /** Os próximos, na ordem em que viram foco. */
  depois: ProjetoDaSemana[];
  prontos: ProjetoDaSemana[];
}

const aberto = (i: ItemDoGuia) => i.estado !== "concluida";

export function organizarSemana(
  itens: readonly ItemDoGuia[],
  caminho: Pick<Caminho, "projetos"> | null,
  /** A fase em curso, para dar nome aos passos que não são de um projeto. */
  fase: FaseDaTrilha,
  /** O projeto que a pessoa escolheu fazer primeiro (K30). */
  escolhido?: string | null,
): DaSemana {
  const ehCurta = (i: ItemDoGuia) => (i.caminho ? !!i.caminho.curta : acaoCurta(i.id));
  const longas = itens.filter((i) => !ehCurta(i));
  const projetos: ProjetoDaSemana[] = (caminho?.projetos ?? []).map((p) => ({
    ...p,
    itens: longas.filter((i) => i.caminho?.grupo === p.id),
  }));
  const usados = new Set(projetos.flatMap((p) => p.itens.map((i) => i.id)));
  projetos.push({
    id: "fase",
    titulo: `Próximos passos: ${NOME_DA_FASE[fase]}`,
    porque: "O que já está em andamento e os próximos passos da fase em curso.",
    itens: longas.filter((i) => !usados.has(i.id)),
  });
  const comItens = projetos
    .filter((p) => p.itens.length > 0)
    .sort((a, b) => Number(b.id === escolhido) - Number(a.id === escolhido));
  const [foco = null, ...depois] = comItens.filter((p) => p.itens.some(aberto));
  return {
    foco,
    depois,
    prontos: comItens.filter((p) => !p.itens.some(aberto)),
    // As feitas ficam no fim: a lista mostra primeiro o que falta.
    curtas: [
      ...itens.filter((i) => ehCurta(i) && aberto(i)),
      ...itens.filter((i) => ehCurta(i) && !aberto(i)),
    ],
  };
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
  const pedido = {
    caminho,
    ctx: comTarefasLigadas(contextoDoGuia(e.respostas, e.motores, caminho), e.tarefas),
    feitas: new Set(e.feitas),
    passosFeitos: e.passosFeitos,
    tarefas: e.tarefas,
  };
  const itens = listaUnica(pedido);
  return {
    caminho,
    semana: organizarSemana(
      fazerAgora(itens, pedido).filter((i) => !i.fora),
      caminho,
      faseEmCurso(itens),
      String(e.respostas.K30?.valor ?? ""),
    ),
  };
}
