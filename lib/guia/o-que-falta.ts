/**
 * O QUE FALTA FAZER, para o Dossiê: as páginas da Estratégia que ainda não estão publicadas, as ações
 * abertas da fase atual da Trilha e as tarefas do Caminho. Função PURA. A mesma lista serve à pessoa e
 * à skill `novo-cliente` do Agency Machine, que cria um rascunho para cada página: a coluna "chave" é
 * o contrato entre os dois lados (é a chave da página em `lib/marketing/modulos.ts`).
 */
import { contaDaMeta, porqueDoPrazo } from "./calculadora-do-caminho";
import { calcularCaminho, NADA_MEDIDO, reaisBR, type Caminho, type MedidoNoCrm } from "./caminho";
import { motivoForaDaLista } from "./fora-da-lista";
import { voltaEmTexto } from "./lucro";
import { prazoEmTexto } from "./meta";
import { contextoDasRespostas, type RespostasDaFase0 } from "./onboarding";
import { planoDasRespostas } from "./plano-editado";
import { semanaDaEmpresa } from "./semana";
import type { Diagnostico, PassoDiagnosticado } from "./tipos";
import { FASES_DA_TRILHA, NOME_DA_FASE, type AcaoDaTrilha, type MotorId } from "./trilha";
import {
  acoesQueValem,
  comMotoresLigados,
  comTarefasLigadas,
  estadoDaAcao,
} from "./trilha-calculos";

export interface PaginaDaEstrategia {
  passo: string;
  chave: string;
  titulo: string;
  onde: string;
}

/** Na ordem em que se produz: cada uma usa o que veio antes. */
export const PAGINAS_DA_ESTRATEGIA: readonly PaginaDaEstrategia[] = [
  {
    passo: "P10",
    chave: "mapeamento-do-funil",
    titulo: "Mapeamento do funil atual",
    onde: "Estratégia › Mapeamento do funil",
  },
  {
    passo: "P20",
    chave: "estudo-de-persona--pesquisa-de-mercado",
    titulo: "Pesquisa de mercado",
    onde: "Estratégia › Estudo de persona › Pesquisa de mercado",
  },
  {
    passo: "P22",
    chave: "analise-de-concorrencia--concorrente",
    titulo: "Análise de concorrência (3 concorrentes, uma página para cada)",
    onde: "Estratégia › Análise de concorrência › Concorrente",
  },
  {
    passo: "P21",
    chave: "estudo-de-persona--persona",
    titulo: "Estudo de persona",
    onde: "Estratégia › Estudo de persona › Persona",
  },
  {
    passo: "P11",
    chave: "posicionamento-zmot",
    titulo: "Posicionamento e canais",
    onde: "Estratégia › Posicionamento",
  },
  {
    passo: "P12",
    chave: "identidade-da-marca",
    titulo: "Identidade da marca",
    onde: "Estratégia › Identidade da marca",
  },
  {
    passo: "P24",
    chave: "produtos-e-ofertas--oferta",
    titulo: "Oferta do carro-chefe",
    onde: "Estratégia › Produtos e ofertas › Oferta",
  },
  {
    passo: "P23",
    chave: "planejamento-empresarial",
    titulo: "Planejamento empresarial",
    onde: "Estratégia › Planejamento empresarial",
  },
  {
    passo: "P25",
    chave: "estudo-de-persona--arquitetura-de-premissas",
    titulo: "Arquitetura de premissas",
    onde: "Estratégia › Estudo de persona › Arquitetura de premissas",
  },
  {
    passo: "P50",
    chave: "estrategia-de-marketing--estrategia",
    titulo: "Estratégia de marketing (o plano de 90 dias e, depois, uma página por motor ligado)",
    onde: "Estratégia › Estratégias de marketing",
  },
  {
    passo: "P57",
    chave: "playbook-de-conteudo",
    titulo: "Playbook de conteúdo",
    onde: "Conteúdo › Playbook de Conteúdo",
  },
];

/** O que a Trilha e o Caminho precisam para saber o que está em aberto. */
export interface TrilhaParaDossie {
  respostas: RespostasDaFase0;
  feitas: readonly string[];
  tarefas: Readonly<Record<string, { taskId: string | null; status: string | null }>>;
  motores: readonly MotorId[];
  medido?: MedidoNoCrm;
}

const PRIORIDADE: Partial<Record<PassoDiagnosticado["classificacao"], string>> = {
  E: "essencial",
  R: "recomendada",
  O: "opcional",
};
const QUEM = { agencia: "agência", cliente: "cliente", ambos: "agência e cliente" } as const;
const SITUACAO = { em_andamento: "em andamento", nao_iniciada: "não iniciada" } as const;
const celula = (s: string) => s.replace(/\|/g, "/").replace(/\s+/g, " ").trim();

function paginasQueFaltam(d: Diagnostico, publicadas: readonly string[]): string {
  const prontas: string[] = [];
  const faltam: string[] = [];
  for (const p of PAGINAS_DA_ESTRATEGIA) {
    const passo = d.passos.find((x) => x.id === p.passo);
    if (passo?.estado === "dispensado") continue;
    // O playbook é marcado à mão no Guia: a página publicada também conta. Sem o perfil, o passo não
    // é avaliado e só a página publicada diz que está pronta.
    const semLeitura =
      !passo || passo.estado === "nao_se_aplica" || p.chave === "playbook-de-conteudo";
    const publicada = publicadas.some((c) => c === p.chave || c.startsWith(`${p.chave}-`));
    if (passo?.estado === "feito" || (semLeitura && publicada)) {
      prontas.push(p.titulo);
      continue;
    }
    const como =
      passo && passo.estado !== "nao_se_aplica" ? passo.evidencia : "Nenhuma página publicada.";
    faltam.push(
      `| ${[`\`${p.chave}\``, p.titulo, (passo && PRIORIDADE[passo.classificacao]) ?? "a definir", como, p.onde].map(celula).join(" | ")} |`,
    );
  }
  return [
    faltam.length > 0
      ? [
          "| chave | Página | Prioridade | Situação | Onde fica no CRM |",
          "| --- | --- | --- | --- | --- |",
          ...faltam,
        ].join("\n")
      : "_Todas as páginas da Estratégia já estão publicadas._",
    prontas.length > 0 ? `Já prontas (não refaça): ${prontas.join(" · ")}.` : null,
  ]
    .filter((x): x is string => x !== null)
    .join("\n\n");
}

function linhaDaAcao(x: AcaoDaTrilha, estado: keyof typeof SITUACAO, temTarefa: boolean): string {
  return `- ${x.id} ${celula(x.titulo)} (${QUEM[x.quem]}; ${SITUACAO[estado]}${temTarefa ? "; já é tarefa" : ""}) · onde: ${celula(x.onde)}`;
}

function acoesAbertas(d: Diagnostico, t: TrilhaParaDossie): string {
  const passosFeitos = new Set(d.passos.filter((p) => p.estado === "feito").map((p) => p.id));
  const ctx = comTarefasLigadas(
    comMotoresLigados(contextoDasRespostas(t.respostas), t.motores),
    t.tarefas,
  );
  const feitas = new Set(t.feitas);
  // As que saíram da lista principal do Guia não seguram a fase nem entram aqui.
  const valem = new Set(FASES_DA_TRILHA.flatMap((f) => acoesQueValem(f, ctx).map((x) => x.id)));
  const sai = (x: AcaoDaTrilha) =>
    !t.tarefas[x.id]?.taskId &&
    estadoDaAcao(x, ctx, feitas, passosFeitos) === "nao_iniciada" &&
    motivoForaDaLista(x, valem) !== null;
  const fase =
    FASES_DA_TRILHA.find((f) =>
      acoesQueValem(f, ctx).some(
        (x) => !sai(x) && estadoDaAcao(x, ctx, feitas, passosFeitos) !== "concluida",
      ),
    ) ?? 3;
  const linhas = acoesQueValem(fase, ctx).flatMap((x) => {
    const e = estadoDaAcao(x, ctx, feitas, passosFeitos);
    return e === "concluida" || sai(x) ? [] : [linhaDaAcao(x, e, !!t.tarefas[x.id]?.taskId)];
  });
  return [
    `### Ações abertas da Trilha (fase ${fase}: ${NOME_DA_FASE[fase]})`,
    linhas.length > 0 ? linhas.join("\n") : "_Nenhuma ação aberta nesta fase._",
  ].join("\n");
}

/** A meta combinada na conta da meta, com o que ela pede e de onde vêm os contatos. */
function aMeta(c: Caminho): string[] {
  if (!c.plano) return [];
  const conta = contaDaMeta(c);
  const fontes = c.origens
    .filter((o) => o.contatos > 0)
    .map(
      (o) =>
        `${o.nome}: ${o.contatos}, ${numeroBR(o.qualidade, 1)}% MQL${o.custoCents > 0 ? `, ${reaisBR(o.custoCents)} por mês` : ""}${o.definida || o.id === "anuncios" ? "" : " (sugestão)"}`,
    );
  return [
    `- **Meta:** ${reaisBR(c.entrada.meta!)} por mês (${prazoEmTexto(c.plano)}). ${porqueDoPrazo(c.plano, c.ticketUsado)}`,
    `- **O que ela pede por mês:** ${conta.contatos} contatos, ${conta.mqls} MQL, ${c.plano.porMes} clientes novos e ${reaisBR(conta.verba)} em anúncio.`,
    `- **De onde vêm os contatos:** já chegam ${c.contatosHoje ?? 0}${c.contatosHoje ? `, ${numeroBR(c.mqlUsada, 1)}% MQL` : ""}${fontes.length > 0 ? ` · ${fontes.join(" · ")}` : ""}${conta.faltam > 0 ? ` · ainda sem fonte: ${conta.faltam} MQL` : ""}`,
  ];
}

const numeroBR = (n: number, casas = 0) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: casas });

/** O lucro por cliente, o tempo de venda, a melhoria que mais rende e quem está parado no CRM. */
function oDinheiro(c: Caminho): string[] {
  const { lucro: l, parado: p, alavancas: a } = c;
  const [tempo, margem] = [c.numeros.tempo, c.numeros.margem];
  return [
    ...(tempo.valor !== null
      ? [`- **Tempo de venda:** cerca de ${numeroBR(tempo.valor)} dias entre o contato e a venda.`]
      : []),
    ...(l
      ? [
          `- **Lucro por cliente:** ${reaisBR(l.porCliente)} em ${l.meses} ${l.meses === 1 ? "mês" : "meses"}, com ${numeroBR(margem.valor!, 1)}% de margem${margem.origem === "hipotese" ? " (hipótese)" : ""}. Vale pagar até ${reaisBR(l.maximo)} por cliente${l.custo === null ? "" : `; hoje o plano custa ${reaisBR(l.custo)}, e o dinheiro volta: ${voltaEmTexto(l, c.mensal).toLowerCase()}`}.`,
        ]
      : []),
    ...(a[0] && a[0].ganho > 0
      ? [
          `- **O que mais rende melhorar:** ${a
            .filter((x) => x.ganho > 0)
            .slice(0, 3)
            .map((x) => `${x.nome.toLowerCase()} (+ ${reaisBR(x.ganho)} de lucro por mês)`)
            .join(" · ")}.`,
        ]
      : []),
    ...(p && p.nuncaCompraram + p.sumidos > 0
      ? [
          `- **Parados no CRM:** ${numeroBR(p.nuncaCompraram)} que nunca compraram e ${numeroBR(p.sumidos)} clientes sem comprar há ${p.meses} ${p.meses === 1 ? "mês" : "meses"}.`,
        ]
      : []),
  ];
}

function tarefasDoCaminho(d: Diagnostico, t: TrilhaParaDossie): string | null {
  if (Object.keys(t.respostas).length === 0) return null;
  const x = semanaDaEmpresa({
    ...t,
    passosFeitos: new Set(d.passos.filter((p) => p.estado === "feito").map((p) => p.id)),
    medido: t.medido ?? NADA_MEDIDO,
  });
  const c = x?.caminho ?? calcularCaminho(t.respostas, t.medido ?? NADA_MEDIDO);
  const etapas = x?.semana.foco ? [x.semana.foco, ...x.semana.depois] : [];
  const tiradas = new Set(planoDasRespostas(t.respostas).tiradas);
  const abertas = c.tarefas.filter((x) => t.tarefas[x.id]?.status !== "done" && !tiradas.has(x.id));
  return [
    `### Caminho para a meta`,
    `- **Foco agora:** ${c.titulo}. ${c.motivo}`,
    ...aMeta(c),
    ...oDinheiro(c),
    ...(etapas[0]
      ? [
          `- **Etapa desta semana:** ${celula(etapas[0].titulo)}. ${celula(etapas[0].porque)}`,
          `- **Ordem das etapas:** ${etapas.map((e) => celula(e.titulo)).join(" → ")}`,
        ]
      : []),
    ...(c.usaHipotese ? ["- Parte das contas usa hipótese, por falta do número da empresa."] : []),
    ...(c.faltaMedir.length > 0
      ? [`- **Falta medir:** ${c.faltaMedir.map((f) => celula(f.nome)).join(" · ")}`]
      : []),
    ...abertas.map(
      (x) =>
        `- ${x.id} ${celula(x.titulo)} (${QUEM[x.quem]}${x.contratada ? "" : "; fora do contrato atual"}${t.tarefas[x.id]?.taskId ? "; já é tarefa" : ""})`,
    ),
  ].join("\n");
}

/** A seção inteira. No resumido vão só as páginas: as tarefas não caberiam em qualquer IA. */
export function oQueFalta(
  d: Diagnostico,
  publicadas: readonly string[],
  trilha: TrilhaParaDossie | undefined,
  completo: boolean,
): string {
  return [
    `### Páginas da Estratégia que faltam\n${paginasQueFaltam(d, publicadas)}`,
    completo && trilha ? acoesAbertas(d, trilha) : null,
    completo && trilha ? tarefasDoCaminho(d, trilha) : null,
  ]
    .filter((x): x is string => x !== null)
    .join("\n\n");
}
