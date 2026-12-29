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
import { ROTULO_DO_RITMO, previsaoDaFase, tarefaParaCriar } from "@/lib/guia/trilha-tarefas";
import { estiloDaEtiqueta, type BASE_DA_COR } from "@/lib/motor/cores";
import { deCampoLocal } from "@/lib/motor/datas-do-campo";
import type { OpcaoDeStatus } from "@/lib/tarefas/opcoes-de-status";
import type { SituacaoDaTarefa } from "@/lib/tarefas/tipos";
import {
  Briefcase,
  CaretDown,
  CheckCircle,
  ClipboardText,
  Gear,
  Handshake,
  Lightning,
  Megaphone,
  Plus,
  Rocket,
  Target,
  UsersThree,
  Wallet,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { CriarTarefas, type ItemParaCriar } from "./_criar-tarefas";
import { MotoresDoGuia } from "./_motores";
import { mudancaDeStatus, useDadosDasTarefas } from "./_tarefa-celulas";
import { InfoDaTarefa, QUEM, rotuloDoPrazo } from "./_tarefa-info";
import { ListaDeTarefas, type LinhaDoGuia } from "./_tarefa-lista";
import { PopupDaTarefa } from "./_tarefa-popup";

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

const SEMANA: Record<EtapaDoCaminho, string> = {
  1: "Semana 1",
  2: "Semana 2",
  3: "Semana 4",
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
 * AS TAREFAS DO GUIA: uma lista só, por área, com quatro recortes: "Fazer agora" (o que o Caminho calculou
 * para esta empresa, o que está em andamento e os próximos passos) e cada uma das três fases.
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
}: {
  /** `null` enquanto a empresa não respondeu nada: ficam só as fases. */
  caminho: Caminho | null;
  trilha: RespostaDaTrilha;
  perfil: PerfilGravado | null;
  passosFeitos: ReadonlySet<string>;
  onMarcar?: (itemId: string, feito: boolean) => void;
  vistaInicial?: Vista;
}) {
  const dados = useDadosDasTarefas();
  const gerar = useGerarTarefasDaFase();
  const criarDoCaminho = useCriarTarefasDoCaminho();
  const reordenar = useReordenarTarefasDoGuia();
  const [vista, setVista] = useState<Vista>(vistaInicial);
  const [criando, setCriando] = useState(false);
  const [inicioEscolhido, setInicioEscolhido] = useState<string | null>(null);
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

  const pedido = {
    caminho,
    ctx,
    feitas,
    passosFeitos,
    tarefas: trilha.tarefas,
    ordem: trilha.ordem,
  };
  const itens = listaUnica(pedido);
  const porId = new Map(itens.map((i) => [i.id, i]));
  const agora = fazerAgora(itens, pedido);
  const daVista = vista === "agora" ? agora : itens.filter((i) => i.fase === vista);
  // Em "Fazer agora", o que o contrato não cobre fica à parte; na fase, é uma linha com a etiqueta.
  const fora = vista === "agora" ? daVista.filter((i) => i.fora) : [];
  const areas = porArea(
    vista === "agora" ? daVista.filter((i) => !i.fora) : daVista,
    vista === "agora" ? null : vista,
  );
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
      QUEM[i.caminho?.quem ?? i.acao!.quem],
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
  const temOQueCriar = daVista.some(semTarefa);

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

  const emCurso = faseEmCurso(itens);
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
                ? "O que o caminho pede para as próximas 4 semanas, o que está em andamento e os próximos passos da fase em curso."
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

      <div className="grid gap-3">
        {areas.map(({ area, itens: linhas }) => {
          const chave = `${vista}-${area}`;
          const p = progressoDe(linhas);
          const padrao = vista === "agora" ? p.pct < 100 : area === primeiraAberta;
          return (
            <Area
              key={chave}
              area={area}
              progresso={p}
              aberta={mexidas[chave] ?? padrao}
              aoAlternar={() => setMexidas((m) => ({ ...m, [chave]: !(m[chave] ?? padrao) }))}
            >
              {lista(`Tarefas de ${NOME_DA_AREA[area]}`, linhas)}
            </Area>
          );
        })}
        {areas.length === 0 || (vista === "agora" && resumo.pct === 100) ? (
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
            ...areas.map(({ area, itens: linhas }) => ({
              nome: NOME_DA_AREA[area],
              itens: paraCriar(linhas),
            })),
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

function Area({
  area,
  progresso: p,
  aberta,
  aoAlternar,
  children,
}: {
  area: AreaDaTrilha;
  progresso: { total: number; concluidas: number; pct: number };
  aberta: boolean;
  aoAlternar: () => void;
  children: React.ReactNode;
}) {
  const v = VISUAL_DA_AREA[area];
  const Icone = v.icone;
  const pronta = p.total > 0 && p.concluidas === p.total;
  return (
    <section aria-label={NOME_DA_AREA[area]} className="overflow-hidden rounded-2xl border bg-card">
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
          <span className="min-w-0 flex-1 text-lg leading-tight font-semibold">
            {NOME_DA_AREA[area]}
          </span>
          <span
            className={cn(
              "flex shrink-0 items-center gap-1.5 text-sm tabular-nums",
              pronta ? "font-semibold text-success-fg" : "text-muted-foreground",
            )}
          >
            {pronta ? <CheckCircle size={18} weight="fill" aria-hidden /> : null}
            {p.concluidas} de {p.total}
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
