"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { useCriarTarefasDoCaminho } from "@/hooks/guia/useCaminhoDoGuia";
import { useEditarTarefaDoGuia } from "@/hooks/guia/useEditarTarefaDoGuia";
import {
  useGerarTarefasDaFase,
  useReordenarTarefasDoGuia,
  type RespostaDaTrilha,
  type TarefaEscolhida,
} from "@/hooks/guia/useTrilhaDoGuia";
import type { AjusteDaTarefa } from "@/lib/guia/ajustes-da-tarefa";
import {
  NOME_DO_SERVICO,
  jaCriada,
  tarefaDoCaminhoParaCriar,
  type Caminho,
  type EtapaDoCaminho,
} from "@/lib/guia/caminho";
import {
  contextoDoGuia,
  ehDoCaminho,
  faseEmCurso,
  fazerAgora,
  listaUnica,
  porArea,
  progressoDe,
  type ItemDoGuia,
} from "@/lib/guia/lista-unica";
import type { PerfilGravado } from "@/lib/guia/tipos";
import {
  FASES_DA_TRILHA,
  MOTORES,
  NOME_DA_AREA,
  NOME_DA_FASE,
  OBJETIVO_DA_FASE,
  type AcaoDaTrilha,
  type AreaDaTrilha,
  type FaseDaTrilha,
  type MotorId,
} from "@/lib/guia/trilha";
import {
  comMotoresLigados,
  comTarefasLigadas,
  configuracoesQueValem,
  contextoDoPerfil,
  estadoDaAcao,
  passoDoApp,
  tarefaDaAcao,
  type EstadoDaAcao,
} from "@/lib/guia/trilha-calculos";
import { limparPlano, planoDasRespostas, type PlanoEditado } from "@/lib/guia/plano-editado";
import { organizarSemana, type ProjetoDaSemana } from "@/lib/guia/semana";
import { validacaoDasRespostas } from "@/lib/guia/validacao";
import { ROTULO_DO_RITMO, previsaoDaFase, tarefaParaCriar } from "@/lib/guia/trilha-tarefas";
import { BASE_DA_COR, estiloDaEtiqueta } from "@/lib/motor/cores";
import { deCampoLocal } from "@/lib/motor/datas-do-campo";
import type { OpcaoDeStatus } from "@/lib/tarefas/opcoes-de-status";
import type { SituacaoDaTarefa } from "@/lib/tarefas/tipos";
import {
  Archive,
  ArrowCounterClockwise,
  Briefcase,
  CaretDown,
  CheckCircle,
  ClipboardText,
  Gear,
  Handshake,
  Lightning,
  MagnifyingGlass,
  Megaphone,
  PencilSimple,
  Phone,
  Plus,
  Rocket,
  Target,
  UsersThree,
  VideoCamera,
  Wallet,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { CriarTarefas, type ItemParaCriar } from "./_criar-tarefas";
import { EditarPlano } from "./_editar-plano";
import { MotoresDoGuia } from "./_motores";
import { mudancaDeStatus, useDadosDasTarefas } from "./_tarefa-celulas";
import { InfoDaTarefa, QUEM, rotuloDoPrazo } from "./_tarefa-info";
import { ListaDeTarefas, type LinhaDoGuia } from "./_tarefa-lista";
import { PopupDaTarefa } from "./_tarefa-popup";
import { ConversasDeValidacao } from "./_validacao";

type Cor = keyof typeof BASE_DA_COR;
type Vista = "agora" | FaseDaTrilha;

const VISUAL_DA_AREA: Record<AreaDaTrilha, { icone: typeof Target; cor: Cor }> = {
  onboarding: { icone: ClipboardText, cor: "green" },
  produto: { icone: Target, cor: "purple" },
  marketing: { icone: Megaphone, cor: "blue" },
  motores: { icone: Rocket, cor: "blue" },
  vendas: { icone: Handshake, cor: "orange" },
  cs: { icone: UsersThree, cor: "pink" },
  financeiro: { icone: Wallet, cor: "yellow" },
  gestao: { icone: Briefcase, cor: "gray" },
};

const VISUAL_DO_PROJETO: Readonly<Record<string, { icone: typeof Target; cor: Cor }>> = {
  onboarding: { icone: ClipboardText, cor: "green" },
  estudos: { icone: MagnifyingGlass, cor: "blue" },
  "criar-oferta": { icone: Target, cor: "purple" },
  base: { icone: Gear, cor: "gray" },
  oferta: { icone: Target, cor: "purple" },
  anuncios: { icone: Megaphone, cor: "blue" },
  conhecidos: { icone: UsersThree, cor: "green" },
  conteudo: { icone: VideoCamera, cor: "pink" },
  fria: { icone: Phone, cor: "orange" },
  vendas: { icone: Handshake, cor: "orange" },
  parado: { icone: ArrowCounterClockwise, cor: "green" },
  clientes: { icone: UsersThree, cor: "pink" },
  medir: { icone: Wallet, cor: "gray" },
  fase: { icone: ClipboardText, cor: "gray" },
};
/** A etapa "Validar a oferta" do Caminho: é nela que moram as conversas de validação. */
const ETAPA_DE_VALIDAR = "oferta";
/** A etapa que a pessoa criou não tem visual próprio. */
const visualDe = (p: ProjetoDaSemana) =>
  VISUAL_DO_PROJETO[p.id] ?? { icone: Lightning, cor: "yellow" as const };

const SEMANA: Record<EtapaDoCaminho, string> = {
  1: "Em 7 dias",
  2: "Em 14 dias",
  3: "Em 28 dias",
};

const SITUACAO: Record<EstadoDaAcao, SituacaoDaTarefa> = {
  concluida: "done",
  em_andamento: "in_progress",
  nao_iniciada: "pending",
};

const SEM_0709 = "Para guardar o andamento, o banco precisa da migration 0709.";

/** Hoje, no relógio de quem está na tela, em YYYY-MM-DD. */
const hoje = (): string => new Date().toLocaleDateString("sv-SE");
const quantas = (n: number) => `${n} ${n === 1 ? "tarefa" : "tarefas"}`;

/**
 * AS TAREFAS DO GUIA: uma lista só, com quatro recortes. "Fazer agora" tem UM foco da semana (uma etapa do
 * plano com as tarefas dela), as tarefas menores e o que vem depois; cada uma das três fases vem por área.
 *
 * Linha com tarefa É a tarefa de Tarefas: o que muda lá muda aqui, e o contrário. Mudar o prazo, a pessoa
 * ou o andamento de uma linha sem tarefa cria a tarefa dela; concluir direto uma ação da fase só marca.
 */
export function TarefasDoGuia({
  caminho,
  trilha,
  perfil,
  passosFeitos,
  onMarcar,
  vistaInicial = "agora",
  aoSalvarPlano,
}: {
  /** `null` enquanto a empresa não respondeu nada: ficam só as fases. */
  caminho: Caminho | null;
  trilha: RespostaDaTrilha;
  perfil: PerfilGravado | null;
  passosFeitos: ReadonlySet<string>;
  onMarcar?: (itemId: string, feito: boolean) => void;
  vistaInicial?: Vista;
  /** Guarda o que a pessoa mudou no plano; `null` volta ao sugerido. */
  aoSalvarPlano?: (plano: PlanoEditado | null) => void;
}) {
  const dados = useDadosDasTarefas();
  const gerar = useGerarTarefasDaFase();
  const criarDoCaminho = useCriarTarefasDoCaminho();
  const reordenar = useReordenarTarefasDoGuia();
  const [vista, setVista] = useState<Vista>(vistaInicial);
  const [criando, setCriando] = useState(false);
  const [inicioEscolhido, setInicioEscolhido] = useState<string | null>(null);
  /** A janela de editar o plano: `null` fechada, `""` aberta, ou a etapa que já abre para editar. */
  const [editandoPlano, setEditandoPlano] = useState<string | null>(null);
  const [tocada, setTocada] = useState<ItemDoGuia | null>(null);
  const [verMotores, setVerMotores] = useState(vistaInicial !== "agora");
  /** O que a pessoa abriu ou fechou à mão; o resto segue o padrão da vista. */
  const [mexidas, setMexidas] = useState<Readonly<Record<string, boolean>>>({});
  const idDosMotores = useId();

  const feitas: ReadonlySet<string> = new Set(trilha.feitas);
  const marcar = trilha.disponivel ? onMarcar : undefined;
  const podeCriar = trilha.disponivel && trilha.tarefasDisponivel;
  const conhecidos = new Set<string>(MOTORES.map((m) => m.id));
  const ligados = trilha.motores
    .map((m) => m.motorId)
    .filter((id): id is MotorId => conhecidos.has(id));
  const ctx = comTarefasLigadas(
    trilha.disponivel && Object.keys(trilha.respostas).length > 0
      ? contextoDoGuia(trilha.respostas, ligados, caminho)
      : comMotoresLigados(contextoDoPerfil(perfil), ligados),
    trilha.tarefas,
  );

  const plano = planoDasRespostas(trilha.respostas);
  const pedido = {
    caminho,
    ctx,
    feitas,
    passosFeitos,
    tarefas: trilha.tarefas,
    ordem: trilha.ordem,
    tiradas: plano.tiradas,
  };
  const itens = listaUnica(pedido);
  const porId = new Map(itens.map((i) => [i.id, i]));
  const agora = fazerAgora(itens, pedido);
  const daVista = vista === "agora" ? agora : itens.filter((i) => i.fase === vista);
  // Em "Fazer agora", o que o contrato não cobre fica à parte; na fase, é uma linha com a etiqueta.
  const fora = vista === "agora" ? daVista.filter((i) => i.fora) : [];
  const emCurso = faseEmCurso(itens);
  const semana =
    vista === "agora"
      ? organizarSemana(
          daVista.filter((i) => !i.fora),
          caminho,
          emCurso,
          plano,
        )
      : null;
  // Na semana, o prazo sugerido segue a ordem das etapas.
  for (const p of semana ? [semana.foco, ...semana.depois] : [])
    for (const i of p?.itens ?? []) porId.set(i.id, i);
  const validacao = validacaoDasRespostas(trilha.respostas);
  const naValidacao = caminho?.foco === "validar";
  const conversas =
    naValidacao || validacao.conversas.length > 0 ? (
      <ConversasDeValidacao
        validacao={validacao}
        podeEditar={trilha.disponivel}
        aoSeguir={
          naValidacao && aoSalvarPlano
            ? () => aoSalvarPlano(limparPlano({ ...plano, foco: { id: "leads" } }))
            : undefined
        }
      />
    ) : null;
  /** Passada a validação, a etapa some do plano, mas o que se aprendeu continua à mão. */
  const conversasSoltas =
    validacao.conversas.length > 0 &&
    semana !== null &&
    ![semana.foco, ...semana.depois, ...semana.prontos].some((p) => p?.id === ETAPA_DE_VALIDAR);
  // O que saiu da lista principal da fase fica recolhido no fim, com o motivo.
  const recolhidas = vista === "agora" ? [] : daVista.filter((i) => i.recolhida !== null);
  const areas =
    vista === "agora"
      ? []
      : porArea(
          daVista.filter((i) => i.recolhida === null),
          vista,
        );
  const grupos: Array<{ nome: string; itens: ItemDoGuia[] }> = semana
    ? [
        ...(semana.foco ? [{ nome: semana.foco.titulo, itens: semana.foco.itens }] : []),
        { nome: "Tarefas menores", itens: semana.curtas },
        ...semana.depois.map((p) => ({ nome: p.titulo, itens: p.itens })),
      ]
    : areas.map((a) => ({ nome: NOME_DA_AREA[a.area], itens: a.itens }));
  const vinculo = (id: string) => trilha.tarefas[id];

  // ─── criar e editar ───────────────────────────────────────────────────────────────────────────

  const contexto = {
    tipo: ctx.tipo,
    motores: [...ctx.motores],
    fechamento: [...ctx.fechamento],
    temTime: ctx.temTime,
  };
  const criarUma = (id: string, ajuste: AjusteDaTarefa) => {
    if (ehDoCaminho(id))
      return criarDoCaminho.mutateAsync({
        inicio: hoje(),
        tarefas: [id],
        ajustes: { [id]: ajuste },
      });
    const fase = porId.get(id)?.fase ?? 1;
    return gerar.mutateAsync({
      fase,
      inicio: trilha.inicios[fase] ?? hoje(),
      contexto,
      acoes: [id],
      ajustes: { [id]: ajuste },
      comecarFase: false,
    });
  };
  const editar = useEditarTarefaDoGuia(criarUma);
  /** Tarefa que nasce de um toque na linha: só com o que a pessoa escolheu, sem inventar prazo. */
  const editarOuCriar = (id: string, enviar: AjusteDaTarefa, local = {}) =>
    void editar(id, vinculo(id)?.taskId ? enviar : { due_date: null, ...enviar }, local);

  function mudarStatus(id: string, opcao: OpcaoDeStatus) {
    const item = porId.get(id);
    if (!item) return;
    const { enviar, local } = mudancaDeStatus(opcao);
    const comTarefa = !!vinculo(id)?.taskId;
    const pronta = opcao.grupo === "done";
    // Só a ação da fase se marca à mão; a tarefa do Caminho vive em Tarefas.
    const acao = item.caminho ? null : item.acao;
    if (acao && !pronta) {
      const semMarca = new Set([...feitas].filter((x) => x !== id));
      if (estadoDaAcao(acao, { ...ctx, situacoes: {} }, semMarca, passosFeitos) === "concluida") {
        toast.info(
          "As configurações desta ação já estão prontas. Abra e desmarque uma para reabrir.",
        );
        return;
      }
      if (feitas.has(id)) marcar?.(id, false);
    }
    if (comTarefa) return editarOuCriar(id, enviar, local);
    if (acao && pronta && !passoDoApp(acao.passo)) return marcar?.(id, true);
    // Voltar para "A fazer" o que não tem tarefa é só tirar a marca.
    if (opcao.id === dados.opcoes.find((o) => o.grupo === "pending")?.id) return;
    if (!podeCriar) {
      toast.error(SEM_0709);
      return;
    }
    editarOuCriar(id, enviar, local);
  }

  /** Marcar a última configuração conclui a ação: a tarefa da linha, se houver, conclui junto. */
  const marcarConfiguracao =
    (linhaId: string, acao: AcaoDaTrilha) => (itemId: string, feito: boolean) => {
      marcar?.(itemId, feito);
      const depois = new Set(feitas);
      if (feito) depois.add(itemId);
      const ligada = vinculo(linhaId);
      const concluido = dados.opcoes.find((o) => o.grupo === "done");
      if (!feito || !concluido || !ligada?.taskId || ligada.status === "done") return;
      if (estadoDaAcao(acao, { ...ctx, situacoes: {} }, depois, passosFeitos) !== "concluida")
        return;
      const { enviar, local } = mudancaDeStatus(concluido);
      editarOuCriar(linhaId, enviar, local);
    };

  // ─── as linhas ────────────────────────────────────────────────────────────────────────────────

  const linhaDe = (i: ItemDoGuia): LinhaDoGuia => {
    const v = vinculo(i.id);
    const notas = [
      vista !== "agora" && i.caminho && !i.fora ? "Prioridade" : null,
      vista !== "agora" && i.fora ? "Fora do contrato" : null,
      i.acao?.opcional && !i.caminho ? "Opcional" : null,
      i.recolhida ?? QUEM[i.caminho?.quem ?? i.acao!.quem],
    ];
    const doApp = !i.caminho && passoDoApp(i.acao?.passo) && passosFeitos.has(i.acao!.passo!);
    return {
      id: i.id,
      titulo: i.titulo,
      nota: notas.filter(Boolean).join(" · "),
      sugestaoDePrazo: v?.taskId
        ? undefined
        : i.caminho
          ? SEMANA[i.caminho.etapa]
          : rotuloDoPrazo(i.fase, i.acao!.prazo),
      situacao:
        i.estado !== "concluida" && v?.taskId && v.status
          ? (v.status as SituacaoDaTarefa)
          : SITUACAO[i.estado],
      tarefa: v?.taskId ? (v.tarefa ?? null) : null,
      statusTravado: doApp ? "O app detectou que isto já está pronto." : undefined,
    };
  };
  const lista = (rotulo: string, linhas: ItemDoGuia[]) => (
    <ListaDeTarefas
      rotulo={rotulo}
      linhas={linhas.map(linhaDe)}
      dados={dados}
      podeEditar={!!marcar}
      podeMudarTarefa={podeCriar}
      aoAbrir={(id) => setTocada(porId.get(id) ?? null)}
      aoMudar={(id, enviar) => editarOuCriar(id, enviar, enviar)}
      aoMudarStatus={mudarStatus}
      aoReordenar={
        trilha.ordemDisponivel
          ? (ids) => reordenar.mutate(ids, { onError: showApiError })
          : undefined
      }
    />
  );

  // ─── o pop-up de criar ────────────────────────────────────────────────────────────────────────

  const inicio =
    inicioEscolhido ?? (vista === "agora" ? undefined : trilha.inicios[vista]) ?? hoje();
  const inicioValido = /^\d{4}-\d{2}-\d{2}$/.test(inicio) ? inicio : hoje();
  const jaTem = new Set(
    Object.entries(trilha.tarefas)
      .filter(([, l]) => l.taskId !== null)
      .map(([id]) => id),
  );
  const semTarefa = (i: ItemDoGuia) =>
    i.caminho ? !jaCriada(i.caminho, vinculo(i.id)) : !jaTem.has(i.id) && i.estado !== "concluida";
  const paraCriar = (linhas: ItemDoGuia[]): ItemParaCriar[] => {
    const daTrilha = new Map<string, Omit<ItemParaCriar, "nota">>(
      FASES_DA_TRILHA.flatMap((f) => {
        const p = previsaoDaFase(f, ctx, inicioValido, feitas, passosFeitos, jaTem);
        return [
          ...p.criar.map((x) => [x.acaoId, { ...x, marcada: true }] as const),
          ...p.semData.map((x) => [x.acaoId, { ...x, marcada: false }] as const),
        ];
      }),
    );
    return linhas.filter(semTarefa).flatMap((i): ItemParaCriar[] => {
      if (i.caminho)
        return [
          {
            ...tarefaDoCaminhoParaCriar(i.caminho, inicioValido),
            marcada: i.caminho.contratada,
            nota: QUEM[i.caminho.quem],
          },
        ];
      const x = daTrilha.get(i.id);
      if (!x) return [];
      const nota = x.ritmo
        ? `Repete ${ROTULO_DO_RITMO[x.ritmo]}: esta é a primeira vez`
        : x.marcada
          ? undefined
          : "Quando houver demanda";
      return [{ ...x, nota, emAndamento: i.estado === "em_andamento" }];
    });
  };
  const temOQueCriar = daVista.some((i) => i.recolhida === null && semTarefa(i));

  async function criarEscolhidas(escolhidas: TarefaEscolhida[]) {
    const doLote = (lote: TarefaEscolhida[]) => ({
      inicio: inicioValido,
      ajustes: Object.fromEntries(lote.map((e) => [e.id, e.ajuste])),
    });
    let criadas = 0;
    try {
      const doPlano = escolhidas.filter((e) => ehDoCaminho(e.id));
      if (doPlano.length > 0) {
        const r = await criarDoCaminho.mutateAsync({
          ...doLote(doPlano),
          tarefas: doPlano.map((e) => e.id),
        });
        criadas += r.criadas.length;
      }
      for (const fase of FASES_DA_TRILHA) {
        const daFase = escolhidas.filter(
          (e) => !ehDoCaminho(e.id) && porId.get(e.id)?.fase === fase,
        );
        if (daFase.length === 0) continue;
        const r = await gerar.mutateAsync({
          ...doLote(daFase),
          fase,
          contexto,
          acoes: daFase.map((e) => e.id),
          // Só quem cria a partir da fase está começando a fase.
          comecarFase: vista !== "agora",
        });
        criadas += r.criadas.length;
      }
      setCriando(false);
      if (criadas === 0) toast.info("Nenhuma tarefa nova: a lista mudou. Confira de novo.");
      else toast.success(`${quantas(criadas)} em Tarefas.`);
    } catch (e) {
      // O que já nasceu fica (e some do pop-up); a pessoa tenta de novo só o que faltou.
      if (criadas > 0) toast.info(`${quantas(criadas)} em Tarefas. O resto não foi criado.`);
      showApiError(e);
    }
  }

  // ─── o pop-up de uma tarefa ───────────────────────────────────────────────────────────────────

  // Marcar a última configuração pode trocar a linha pela ação já feita: a janela aberta não some.
  const aberta = tocada ? (porId.get(tocada.id) ?? tocada) : null;
  const sugestao = (i: ItemDoGuia) => {
    const base = i.caminho
      ? tarefaDoCaminhoParaCriar(i.caminho, hoje())
      : tarefaParaCriar(
          tarefaDaAcao(i.acao!, ctx, trilha.inicios[i.fase] ?? hoje(), feitas, passosFeitos),
          i.fase,
        );
    return {
      title: base.titulo,
      description: base.descricao,
      due_date: base.prazo ? deCampoLocal(`${base.prazo}T00:00`, dados.fuso) : null,
      cronograma_lado: base.lado,
      status: SITUACAO[i.estado],
    };
  };
  async function criarDoPopup(id: string, ajuste: AjusteDaTarefa): Promise<boolean> {
    try {
      const { criadas } = await criarUma(id, ajuste);
      toast.success(criadas.length > 0 ? "Tarefa criada em Tarefas." : "Esta tarefa já existia.");
      return true;
    } catch (e) {
      showApiError(e);
      return false;
    }
  }
  const irParaMotores = () => {
    setTocada(null);
    setVista((v) => (v === 3 ? 3 : 2));
    setVerMotores(true);
    setTimeout(() => document.getElementById(idDosMotores)?.scrollIntoView({ block: "start" }), 50);
  };

  const resumo = progressoDe(daVista);
  const primeiraAberta = areas.find((a) => a.itens.some((i) => i.estado !== "concluida"))?.area;
  const servicosFora = [
    ...new Set(fora.flatMap((i) => (i.caminho?.servico ? [i.caminho.servico] : []))),
  ];
  const nomesDosMotores = ctx.motores.map((id) => MOTORES.find((m) => m.id === id)?.nome ?? id);

  return (
    <section
      aria-label="Tarefas do Guia"
      className="grid gap-5 rounded-3xl border bg-card p-4 shadow-sm sm:p-6"
    >
      <div className="grid gap-1">
        <h2 className="text-xl font-bold tracking-tight sm:text-2xl">O que fazer</h2>
        <p className="text-base text-muted-foreground">
          Toque no título para ver como e onde fazer. Prazo, responsável e status se mudam na linha.
        </p>
      </div>

      <div
        role="group"
        aria-label="Etapas"
        className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4"
      >
        <BotaoDaVista
          ativa={vista === "agora"}
          sobre="Prioridades"
          nome="Fazer agora"
          progresso={progressoDe(agora)}
          aoEscolher={() => setVista("agora")}
        />
        {FASES_DA_TRILHA.map((f) => (
          <BotaoDaVista
            key={f}
            ativa={vista === f}
            sobre={f === emCurso ? `Fase ${f} · em curso` : `Fase ${f}`}
            nome={NOME_DA_FASE[f]}
            progresso={progressoDe(itens.filter((i) => i.fase === f))}
            aoEscolher={() => setVista(f)}
          />
        ))}
      </div>

      <p className="flex gap-3 rounded-2xl bg-secondary px-4 py-3 text-base leading-snug">
        {vista === "agora" ? (
          <>
            <Lightning size={20} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
            <span>
              {caminho
                ? "Uma etapa por vez, nesta ordem: onboarding, gargalos e estudos, oferta e só então vender. As tarefas menores cabem nos intervalos."
                : "O que está em andamento e os próximos passos da fase em curso. Com as perguntas iniciais respondidas, entram as tarefas feitas para esta empresa."}
            </span>
          </>
        ) : (
          <>
            <Target size={20} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
            <span>{OBJETIVO_DA_FASE[vista]}</span>
          </>
        )}
      </p>

      {podeCriar ? (
        <div className="flex flex-wrap items-center gap-2">
          {temOQueCriar ? (
            <button
              type="button"
              onClick={() => setCriando(true)}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground sm:flex-none"
            >
              <Plus size={18} weight="bold" aria-hidden />
              Criar tarefas
            </button>
          ) : null}
          {jaTem.size > 0 ? (
            <Link
              href="/app/tarefas"
              className="inline-flex min-h-12 items-center rounded-xl border px-4 text-base font-medium"
            >
              Ver em Tarefas
            </Link>
          ) : null}
        </div>
      ) : trilha.disponivel ? (
        <p className="rounded-2xl bg-warning-bg px-4 py-3 text-base text-warning-fg">
          Para criar as tarefas, o banco precisa da migration 0709. Peça para aplicá-la na VPS.
        </p>
      ) : null}

      {semana ? (
        <ASemana
          semana={semana}
          lista={lista}
          topo={(id) => (id === ETAPA_DE_VALIDAR ? conversas : null)}
          mexidas={mexidas}
          aoAlternar={(chave, aberta) => setMexidas((m) => ({ ...m, [chave]: !aberta }))}
          aoEditar={trilha.disponivel && aoSalvarPlano ? setEditandoPlano : undefined}
          aoEscolherFoco={
            trilha.disponivel && aoSalvarPlano
              ? (id) => {
                  const ordem = [
                    semana.foco,
                    ...semana.depois,
                    ...semana.prontos,
                    ...semana.fora,
                  ].flatMap((p) => (p && p.id !== id ? [p.id] : []));
                  aoSalvarPlano(limparPlano({ ...plano, ordem: [id, ...ordem] }));
                }
              : undefined
          }
        />
      ) : null}

      <div className="grid gap-3 empty:hidden">
        {areas.map(({ area, itens: linhas }) => {
          const chave = `${vista}-${area}`;
          const p = progressoDe(linhas);
          const padrao = area === primeiraAberta;
          return (
            <Recolhivel
              key={chave}
              nome={NOME_DA_AREA[area]}
              visual={VISUAL_DA_AREA[area]}
              progresso={p}
              aberta={mexidas[chave] ?? padrao}
              aoAlternar={() => setMexidas((m) => ({ ...m, [chave]: !(m[chave] ?? padrao) }))}
            >
              {lista(`Tarefas de ${NOME_DA_AREA[area]}`, linhas)}
            </Recolhivel>
          );
        })}
        {conversasSoltas ? (
          <Recolhivel
            nome="Conversas de validação"
            nota="O que as pessoas disseram quando ouviram a oferta."
            visual={VISUAL_DO_PROJETO[ETAPA_DE_VALIDAR]!}
            contagem={String(validacao.conversas.length)}
            aberta={mexidas["agora-conversas"] ?? false}
            aoAlternar={() =>
              setMexidas((m) => ({ ...m, "agora-conversas": !(m["agora-conversas"] ?? false) }))
            }
          >
            {conversas}
          </Recolhivel>
        ) : null}
        {recolhidas.length > 0 ? (
          <Recolhivel
            nome="Fora da lista principal"
            nota="Repetidas ou que o app já resolve. Não contam no progresso."
            visual={{ icone: Archive, cor: "gray" }}
            contagem={quantas(recolhidas.length)}
            aberta={mexidas[`${vista}-fora`] ?? false}
            aoAlternar={() =>
              setMexidas((m) => ({ ...m, [`${vista}-fora`]: !(m[`${vista}-fora`] ?? false) }))
            }
          >
            {lista("Tarefas fora da lista principal", recolhidas)}
          </Recolhivel>
        ) : null}
        {(semana ? !semana.foco && resumo.pct === 100 : areas.length === 0) ? (
          <p className="rounded-2xl bg-success-bg px-4 py-3 text-base text-success-fg">
            Tudo pronto por aqui. Escolha outra fase para continuar.
          </p>
        ) : null}
      </div>

      {fora.length > 0 ? (
        <section
          aria-label="Fora do contrato"
          className="overflow-hidden rounded-2xl border border-dashed"
        >
          <div className="grid gap-1 border-b border-dashed p-4">
            <h3 className="text-lg font-semibold">O plano precisa, mas não foi contratado</h3>
            <p className="text-base text-muted-foreground">
              Ofereça como ampliação do serviço ou combine que o cliente faz:{" "}
              {servicosFora.map((s) => NOME_DO_SERVICO[s].toLowerCase()).join(", ")}.
            </p>
          </div>
          {lista("Tarefas fora do contrato", fora)}
        </section>
      ) : null}

      {vista !== "agora" && vista >= 2 && trilha.disponivel && trilha.motoresDisponivel ? (
        <div id={idDosMotores} className="grid scroll-mt-20 gap-3">
          <button
            type="button"
            aria-expanded={verMotores}
            onClick={() => setVerMotores((x) => !x)}
            className="flex min-h-14 items-center gap-3 rounded-2xl border px-4 py-3 text-left"
          >
            <Gear size={22} className="shrink-0 text-muted-foreground" aria-hidden />
            <span className="grid min-w-0 flex-1">
              <span className="text-base font-semibold">De onde vêm os contatos</span>
              <span className="text-sm text-muted-foreground">
                {ligados.length > 0 ? "Motores ligados: " : "Sugeridos pelo plano: "}
                {nomesDosMotores.join(", ")}
              </span>
            </span>
            <CaretDown
              size={20}
              aria-hidden
              className={cn("shrink-0 transition-transform", verMotores && "rotate-180")}
            />
          </button>
          {verMotores ? <MotoresDoGuia trilha={trilha} /> : null}
        </div>
      ) : null}

      {semana && editandoPlano !== null && aoSalvarPlano ? (
        <EditarPlano
          semana={semana}
          itens={itens}
          plano={plano}
          usados={Object.keys(trilha.tarefas)}
          aberta={editandoPlano}
          aoSalvar={aoSalvarPlano}
          aoFechar={() => setEditandoPlano(null)}
        />
      ) : null}
      {criando ? (
        <CriarTarefas
          titulo={
            vista === "agora"
              ? "Criar as tarefas de agora"
              : `Criar as tarefas: ${NOME_DA_FASE[vista]}`
          }
          descricao="Marque o que entra e preencha o que quiser. Só vai para Tarefas quando você clicar em Criar."
          rotuloDoInicio={vista === "agora" ? "Começar em" : "Início da fase"}
          inicio={inicio}
          aoMudarInicio={setInicioEscolhido}
          grupos={[
            ...grupos.map((g) => ({ nome: g.nome, itens: paraCriar(g.itens) })),
            { nome: "Fora do contrato", itens: paraCriar(fora) },
          ]}
          criando={gerar.isPending || criarDoCaminho.isPending}
          aoCriar={(e) => void criarEscolhidas(e)}
          aoFechar={() => setCriando(false)}
        />
      ) : null}
      {aberta ? (
        <PopupDaTarefa
          key={aberta.id}
          tarefa={vinculo(aberta.id)?.taskId ? (vinculo(aberta.id)?.tarefa ?? null) : null}
          sugestao={sugestao(aberta)}
          info={
            <InfoDaTarefa
              caminho={aberta.caminho}
              acao={aberta.acao}
              passosFeitos={passosFeitos}
              feitas={feitas}
              onMarcar={
                marcar && aberta.acao ? marcarConfiguracao(aberta.id, aberta.acao) : undefined
              }
              configuracoes={aberta.acao ? configuracoesQueValem(aberta.acao, ctx) : []}
              aoVerMotores={irParaMotores}
            />
          }
          podeEditar={!!marcar && podeCriar}
          aoCriar={(ajuste) => criarDoPopup(aberta.id, ajuste)}
          aoFechar={() => setTocada(null)}
        />
      ) : null}
    </section>
  );
}

function BotaoDaVista({
  ativa,
  sobre,
  nome,
  progresso: p,
  aoEscolher,
}: {
  ativa: boolean;
  sobre: string;
  nome: string;
  progresso: { total: number; concluidas: number; pct: number };
  aoEscolher: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativa}
      onClick={aoEscolher}
      className={cn(
        "grid content-start gap-1.5 rounded-2xl border-2 p-3.5 text-left transition-colors sm:p-4",
        ativa
          ? "border-primary bg-accent-soft"
          : "border-transparent bg-secondary hover:border-border",
      )}
    >
      <span className="text-sm text-muted-foreground">{sobre}</span>
      <span className="text-lg leading-tight font-bold tracking-tight">{nome}</span>
      <span className="mt-auto h-1.5 overflow-hidden rounded-full bg-card">
        <span
          className={cn("block h-full rounded-full", p.pct === 100 ? "bg-success" : "bg-primary")}
          style={{ width: `${p.pct}%` }}
        />
      </span>
      <span className="text-sm text-muted-foreground tabular-nums">
        {p.concluidas} de {p.total} prontas
      </span>
    </button>
  );
}

/** O foco da semana, as tarefas menores e o que vem depois, na ordem em que se faz. */
function ASemana({
  semana: s,
  lista,
  topo,
  mexidas,
  aoAlternar,
  aoEditar,
  aoEscolherFoco,
}: {
  semana: ReturnType<typeof organizarSemana>;
  lista: (rotulo: string, linhas: ItemDoGuia[]) => React.ReactNode;
  /** O que vai no topo de uma etapa, antes das tarefas. */
  topo: (etapa: string) => React.ReactNode;
  mexidas: Readonly<Record<string, boolean>>;
  aoAlternar: (chave: string, aberta: boolean) => void;
  /** Abre a janela do plano, já na etapa. */
  aoEditar?: (etapa: string) => void;
  aoEscolherFoco?: (id: string) => void;
}) {
  const curtas = progressoDe(s.curtas);
  const projeto = (p: ProjetoDaSemana, vez?: number) => {
    const chave = `agora-${p.id}`;
    const aberta = mexidas[chave] ?? false;
    return (
      <Recolhivel
        key={p.id}
        nome={p.titulo}
        nota={vez === undefined ? undefined : p.porque}
        visual={visualDe(p)}
        numero={vez === undefined ? undefined : vez + 2}
        progresso={progressoDe(p.itens)}
        aberta={aberta}
        aoAlternar={() => aoAlternar(chave, aberta)}
      >
        {vez !== undefined && aoEscolherFoco ? (
          <div className="flex flex-wrap gap-2 border-b p-4">
            <button type="button" onClick={() => aoEscolherFoco(p.id)} className={BOTAO_DA_ETAPA}>
              <Target size={20} aria-hidden />
              Fazer primeiro
            </button>
            <button type="button" onClick={() => aoEditar?.(p.id)} className={BOTAO_DA_ETAPA}>
              <PencilSimple size={20} aria-hidden />
              Editar etapa
            </button>
          </div>
        ) : null}
        {topo(p.id)}
        {p.itens.length > 0 ? lista(`Tarefas de ${p.titulo}`, p.itens) : <SemTarefas />}
      </Recolhivel>
    );
  };
  const f = s.foco;
  const v = f ? visualDe(f) : null;
  const p = f ? progressoDe(f.itens) : null;
  return (
    <>
      {f && v && p ? (
        <section
          aria-label="Foco da semana"
          className="overflow-hidden rounded-2xl border-2 border-primary bg-card"
        >
          <div className="grid gap-3 bg-accent-soft p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <span
                className="grid size-12 shrink-0 place-items-center rounded-xl text-white"
                style={{ backgroundColor: BASE_DA_COR[v.cor] }}
              >
                <v.icone size={26} weight="fill" aria-hidden />
              </span>
              <div className="grid min-w-0 flex-1 gap-0.5">
                <span className="text-sm font-semibold text-primary">Foco da semana</span>
                <h3 className="text-xl leading-tight font-bold sm:text-2xl">{f.titulo}</h3>
              </div>
              {aoEditar ? (
                <button
                  type="button"
                  aria-label="Editar o foco da semana"
                  onClick={() => aoEditar(f.id)}
                  className="inline-flex size-11 shrink-0 items-center justify-center gap-2 rounded-xl border bg-card text-base font-semibold hover:bg-secondary sm:w-auto sm:px-4"
                >
                  <PencilSimple size={18} aria-hidden />
                  <span className="max-sm:hidden">Editar</span>
                </button>
              ) : null}
            </div>
            {f.porque ? <p className="text-base text-muted-foreground">{f.porque}</p> : null}
            <div className="flex items-center gap-3">
              <span aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-card">
                <span
                  className="block h-full rounded-full bg-primary"
                  style={{ width: `${p.pct}%` }}
                />
              </span>
              <span className="shrink-0 text-sm tabular-nums">
                {p.concluidas} de {p.total} prontas
              </span>
            </div>
          </div>
          <div className="border-t">
            {topo(f.id)}
            {f.itens.length > 0 ? lista("Tarefas do foco da semana", f.itens) : <SemTarefas />}
          </div>
        </section>
      ) : aoEditar ? (
        <button type="button" onClick={() => aoEditar("")} className={cn(BOTAO_DO_PLANO, "w-fit")}>
          <PencilSimple size={18} aria-hidden />
          Editar plano
        </button>
      ) : null}

      {s.curtas.length > 0 ? (
        <section
          aria-label="Tarefas menores"
          className="overflow-hidden rounded-2xl border bg-card"
        >
          <div className="flex items-start gap-3 border-b p-4">
            <span
              className="grid size-10 shrink-0 place-items-center rounded-xl"
              style={estiloDaEtiqueta("yellow")}
            >
              <Lightning size={22} weight="duotone" aria-hidden />
            </span>
            <div className="grid min-w-0 flex-1 gap-0.5">
              <h3 className="text-lg leading-tight font-semibold">Tarefas menores</h3>
              <p className="text-sm text-muted-foreground">
                Cada uma se resolve num dia, no intervalo do foco.
              </p>
            </div>
            <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
              {curtas.concluidas} de {curtas.total}
            </span>
          </div>
          {lista("Tarefas menores", s.curtas)}
        </section>
      ) : null}

      {s.depois.length > 0 ? (
        <section aria-label="Depois do foco" className="grid gap-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-lg font-semibold">Depois, nesta ordem</h3>
            {aoEditar ? (
              <button type="button" onClick={() => aoEditar("")} className={BOTAO_DO_PLANO}>
                <PencilSimple size={18} aria-hidden />
                Editar plano
              </button>
            ) : null}
          </div>
          {s.depois.map((x, i) => projeto(x, i))}
        </section>
      ) : null}
      {s.prontos.length > 0 ? (
        <section aria-label="Projetos prontos" className="grid gap-3">
          <h3 className="text-lg font-semibold">Prontos</h3>
          {s.prontos.map((x) => projeto(x))}
        </section>
      ) : null}
    </>
  );
}

const BOTAO_DA_ETAPA =
  "inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border px-4 text-base font-semibold whitespace-nowrap hover:bg-secondary sm:flex-none";
const BOTAO_DO_PLANO =
  "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-4 text-base font-semibold hover:bg-secondary";

function SemTarefas() {
  return (
    <p className="p-4 text-base text-muted-foreground">
      Esta etapa ainda não tem tarefa. Toque em Editar para acrescentar.
    </p>
  );
}

function Recolhivel({
  nome,
  numero,
  nota,
  visual: v,
  progresso: p,
  contagem,
  aberta,
  aoAlternar,
  children,
}: {
  nome: string;
  /** O lugar na fila do plano. */
  numero?: number;
  nota?: string;
  visual: { icone: typeof Target; cor: Cor };
  progresso?: { total: number; concluidas: number; pct: number };
  /** No lugar do progresso, quando ele não faz sentido. */
  contagem?: string;
  aberta: boolean;
  aoAlternar: () => void;
  children: React.ReactNode;
}) {
  const Icone = v.icone;
  const pronta = !!p && p.total > 0 && p.concluidas === p.total;
  return (
    <section aria-label={nome} className="overflow-hidden rounded-2xl border bg-card">
      <h3>
        <button
          type="button"
          aria-expanded={aberta}
          onClick={aoAlternar}
          className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left hover:bg-secondary/60"
        >
          <span
            className="grid size-10 shrink-0 place-items-center rounded-xl"
            style={estiloDaEtiqueta(v.cor)}
          >
            <Icone size={22} weight="duotone" aria-hidden />
          </span>
          <span className="grid min-w-0 flex-1 gap-0.5">
            <span className="text-lg leading-tight font-semibold">
              {numero ? <span aria-hidden>{numero}. </span> : null}
              {nome}
            </span>
            {nota ? (
              <span className={cn("text-sm text-muted-foreground", !aberta && "max-sm:hidden")}>
                {nota}
              </span>
            ) : null}
          </span>
          <span
            className={cn(
              "flex shrink-0 items-center gap-1.5 text-sm tabular-nums",
              pronta ? "font-semibold text-success-fg" : "text-muted-foreground",
            )}
          >
            {pronta ? <CheckCircle size={18} weight="fill" aria-hidden /> : null}
            {p ? `${p.concluidas} de ${p.total}` : contagem}
          </span>
          <CaretDown
            size={20}
            aria-hidden
            className={cn("shrink-0 transition-transform", aberta && "rotate-180")}
          />
        </button>
      </h3>
      {aberta ? <div className="border-t">{children}</div> : null}
    </section>
  );
}
