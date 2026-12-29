"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { DiasBloqueados } from "@/components/agenda/DiasBloqueados";
import { CartaoDaPaginaPublica } from "@/components/agenda/essencial/CartaoDaPaginaPublica";
import { ConfiguracaoDoEssencial } from "@/components/agenda/essencial/ConfiguracaoDoEssencial";
import {
  ConfiguracaoDaAgenda,
  type PropsDaConfiguracao,
} from "@/components/agenda/configuracao/ConfiguracaoDaAgenda";
import type { ConexaoComGoogle } from "@/components/agenda/configuracao/GoogleDaAgenda";
import { GuiaDaAgenda } from "@/components/agenda/configuracao/GuiaDaAgenda";
import { BlocoRecolhivel } from "@/components/agenda/BlocoRecolhivel";
import { abrirNovoCompromisso } from "@/lib/agenda/abrir-novo";
import { EntradaDaAgenda } from "@/components/agenda/EntradaDaAgenda";
import { useLocaleDeData } from "@/hooks/i18n/useLocaleDeData";

import { useT } from "@/hooks/i18n/useT";

import { addDays, format, startOfWeek } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import * as React from "react";

import { AvisoDaConexaoGoogle } from "./_components/AvisoDaConexaoGoogle";
import { CartaoDaConexaoGoogle } from "./_components/CartaoDaConexaoGoogle";

import { AgendaInterativa } from "@/components/agenda/AgendaInterativa";
import { FiltroDaAgenda, aplicaFiltroDaAgenda } from "@/components/agenda/FiltroDaAgenda";
import { FiltroDePessoas } from "@/components/agenda/FiltroDePessoas";
import type { Agendamento, VisaoDaAgenda } from "@/components/agenda/tipos";
import { ancoraLocalDoDia } from "@/lib/agenda/semana-semente";
import { direcaoDoGesto, gestoPodeComecarEm } from "@/lib/agenda/gesto-de-troca";
import { recorteDaGrade as recorteDaGradeDe } from "@/lib/agenda/recorte-da-grade";
import { Capa } from "@/components/marketing/Capa";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAgendamentos } from "@/hooks/agenda/useAgendamentos";
import { usePessoasDaAgenda } from "@/hooks/agenda/usePessoasDaAgenda";
import {
  ArrowsClockwise,
  CalendarBlank,
  CalendarPlus,
  CaretDown,
  CaretLeft,
  CaretRight,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/** As visões do menu, na ordem do Google Agenda. */
const VISOES: Array<{ id: VisaoDaAgenda; rotulo: string }> = [
  { id: "dia", rotulo: "Dia" },
  { id: "tres_dias", rotulo: "3 dias" },
  { id: "semana", rotulo: "Semana" },
  { id: "mes", rotulo: "Mês" },
];

/**
 * A tela da Agenda.
 *
 * ⚠️ SEM DADO NENHUM até a frente 1 (API + motor) integrar. A tela cai no
 * estado vazio de propósito, e a razão é de SEGURANÇA PERCEBIDA, não de
 * pureza:
 *
 * dado falso PLAUSÍVEL numa tela real de produto multi-tenant é
 * indistinguível de VAZAMENTO. "Ana Prado", "Marina Alves", "Visita ao imóvel"
 * são nomes brasileiros críveis nos nichos que este produto atende — e o
 * relato que chega de quem vê isso não é "tem dado de teste na tela", é
 * "estou vendo paciente de outra clínica na minha agenda". O time então queima
 * horas caçando um furo de RLS que não existe. Achado do QAVivo, decisão 18.
 *
 * Repare na inversão, porque ela é o ponto: os MESMOS nomes são ACERTO na
 * vitrine (`/vitrine-agenda`), onde tornam o desenho julgável, e o pior
 * formato possível aqui. Mesmo dado, valor oposto conforme onde está pendurado.
 *
 * E o vazio é mais VERDADEIRO: numa instalação nova a agenda está vazia mesmo.
 * De quebra exercita o estado vazio, que é onde mora a primeira impressão.
 *
 * `data-fonte` declara isso no DOM para ser verificável de fora — e
 * `tests/unit/telas-sem-dado-de-mentira.test.ts` impede que alguém religue os
 * imports sem querer.
 */
const CHAVE_DA_VISAO = "m1.agenda.visao";
const VISOES_VALIDAS: readonly VisaoDaAgenda[] = ["dia", "tres_dias", "semana", "mes"];
function lerVisaoGuardada(): VisaoDaAgenda | null {
  try {
    const v = window.localStorage.getItem(CHAVE_DA_VISAO);
    return VISOES_VALIDAS.find((x) => x === v) ?? null;
  } catch {
    return null;
  }
}

export function AgendaClient({
  fusoDaAgenda,
  fusoDeApresentacao,
  hojeNaOrganizacao,
  usuarioId,
  essencial = false,
  google = null,
  tiposIniciais,
  agendamentosIniciais,
  podeMarcar,
  configuracao = null,
  podeGerenciarEquipe,
}: {
  /** A configuração do plano Completo, no fim da página. `null` = Essencial, ou quem só lê. */
  configuracao?: PropsDaConfiguracao | null;
  podeGerenciarEquipe?: boolean;
  /**
   * O fuso RESOLVIDO da organização (`fusoUtilizavel(activeOrg.timezone)`,
   * calculado em `page.tsx`). É a régua da grade: sem ele a agenda desenha
   * hora de parede no relógio do navegador (issue #1362).
   */
  fusoDaAgenda: string;
  fusoDeApresentacao: string | null;
  /**
   * A data de HOJE no fuso da ORGANIZAÇÃO, resolvida pelo servidor
   * (`yyyy-MM-dd`). É a mesma que gerou a semente de compromissos.
   */
  hojeNaOrganizacao: string;
  /** Id de quem está logado — a única fonte para o rótulo "Você". */
  usuarioId: string;
  /** Plano Essencial: a configuração é a simples (serviços, profissionais e bloqueios). */
  essencial?: boolean;
  /** A conexão com o Google; `null` = não faz parte do plano da empresa. */
  google?: ConexaoComGoogle | null;
  /** Tipos ativos, resolvidos no servidor: não há rota que os liste ainda. */
  tiposIniciais: Array<{
    id: string;
    nome: string;
    duracaoMin: number;
    donoId: string | null;
    localKind: string | null;
    localDetalhes: string | null;
  }>;
  /** A semana corrente, resolvida no servidor: `GET /agendamentos` não existe. */
  agendamentosIniciais: Agendamento[];
  /**
   * Quem está logado pode MARCAR — o mesmo piso da rota (`requireRole("agent")`
   * em `app/api/v1/agenda/agendamentos/route.ts`).
   *
   * É a MESMA porta, com o MESMO piso, em todos os gestos de escrita desta tela:
   * o botão "Novo agendamento", o clique num bloco livre da grade, o encaixe
   * ("Outro horário") do painel e o "Marcar compromisso" que chega por
   * `?contato=`. Oferecer qualquer uma delas a quem só lê é oferecer um 403 —
   * com a recusa chegando DEPOIS do gesto, que é o defeito que este nome veio
   * fechar. Esconder aqui é cortesia: quem decide segue sendo a rota.
   */
  podeMarcar: boolean;
}) {
  const localeDaData = useLocaleDeData();
  const t = useT();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [sincronizando, setSincronizando] = React.useState(false);
  const [guiaAberto, setGuiaAberto] = React.useState(false);
  // Quem pode resolver "não aparece horário" recebe o botão que resolve; os outros, só a explicação.
  const configurarAAgenda = !podeGerenciarEquipe
    ? undefined
    : essencial
      ? () => router.push("/app/agenda?configurar=profissionais#configuracao-da-agenda")
      : configuracao
        ? () => setGuiaAberto(true)
        : undefined;
  const sincronizarComGoogle = async () => {
    setSincronizando(true);
    try {
      const r = await fetch("/api/v1/agenda/google/sincronizar", { method: "POST" });
      if (!r.ok) {
        const j = await r.json().catch(() => null);
        toast.error(j?.error?.message ?? t("Não foi possível sincronizar com o Google agora."));
      } else {
        toast.success(t("Sincronizado com o Google."));
        await queryClient.invalidateQueries();
        router.refresh();
      }
    } catch {
      toast.error(t("Não foi possível sincronizar com o Google agora."));
    } finally {
      setSincronizando(false);
    }
  };
  // ⚠️ ERA `tiposIniciais[0] ?? null` — uma constante, sem seletor em lugar
  // nenhum. `page.tsx` ordena os tipos por NOME, então a tela marcava sempre o
  // primeiro em ordem alfabética e não havia como marcar outro: numa org com
  // "Atendimento", "Consulta", "Reunião", só "Atendimento" era alcançável pela
  // tela. As categorias existiam no banco, no seed e na API — e a tela oferecia
  // uma. Achado escrevendo a spec de marcar, não lendo o código.
  // ⚠️ E O TIPO ESCOLHIDO ERA SÓ ESTADO DO REACT — o outro lado do mesmo achado.
  // A escolha na grade ia para um `useState` sem URL, sem armazenamento e sem
  // leitor de query nenhuma: no F5 ela morria e a grade voltava ao primeiro tipo
  // em ordem alfabética (#1657). Quem estava olhando "Avaliação" recarregava e
  // via "Atendimento" — e, sem jornada publicada para o primeiro, a tela inteira
  // dizia "a jornada de atendimento ainda não foi publicada". Evidência na
  // issue: as runs 36061761510 e 36164033754, que acharam o defeito pelo aviso
  // nascendo entre duas leituras de bounding box no e2e do arraste (#1656).
  //
  // O tipo passa a viver na URL (`?tipo=`), no mesmo formato do `?id=` da Inbox
  // (#1629). LER no inicializador, e não num efeito: o servidor pinta a página
  // com a MESMA query que o cliente lê, então primeira pintura e recarregamento
  // concordam — sem um piscar voltando ao primeiro tipo. `?tipo=` de um tipo já
  // desativado cai no `?? tiposIniciais[0]` da linha seguinte, que é o
  // comportamento de sempre para quem não escolheu nada.
  const busca = useSearchParams();
  const caminho = usePathname();
  const [tipoId, setTipoId] = React.useState<string | null>(
    () => busca.get("tipo") ?? tiposIniciais[0]?.id ?? null,
  );
  const tipo = tiposIniciais.find((t) => t.id === tipoId) ?? tiposIniciais[0] ?? null;
  // "Novo agendamento" abre a página única do compromisso (a mesma de qualquer tela).
  const abrirMarcacao = React.useCallback(() => {
    abrirNovoCompromisso({ eventTypeId: tipo?.id ?? null });
  }, [tipo?.id]);
  /**
   * ESCOLHER O TIPO GRAVA NA URL — a outra metade do `useState` acima.
   *
   * `window.history.replaceState` e não `router.replace`, pela razão medida na
   * Inbox (#1629): a History API troca a query SEM pedir um novo Server
   * Component a cada clique — e esta rota tem cinco consultas de servidor atrás
   * dela (`page.tsx`), que rodariam a cada troca de tipo. `replace` e não
   * `push`: trocar de tipo não é uma navegação nova, e com `push` o "voltar"
   * do navegador acumularia um passo por clique.
   */
  const escolherTipo = React.useCallback(
    (id: string) => {
      setTipoId(id);
      const parametros = new URLSearchParams(busca.toString());
      if (id) parametros.set("tipo", id);
      else parametros.delete("tipo");
      const query = parametros.toString();
      window.history.replaceState(null, "", query ? `${caminho}?${query}` : caminho);
    },
    [busca, caminho],
  );
  const [visao, setVisao] = React.useState<VisaoDaAgenda>("semana");
  /**
   * No CELULAR a agenda abre no DIA, não na semana.
   *
   * Duas razões, e a segunda é consequência da primeira. A semana em 360px é
   * ilegível — por isso a grade esconde as outras colunas abaixo de `md`. Mas o
   * passo de navegação da semana é de SETE dias: quem visse um dia só e tocasse
   * em avançar pularia a semana inteira, sem alcançar os outros seis. Abrindo no
   * dia, o passo é 1 e cada toque anda um dia.
   *
   * Em `useEffect`, e não no estado inicial, porque `window` não existe no
   * servidor: decidir a visão na primeira renderização faria o HTML do servidor
   * discordar do cliente. Roda uma vez, na montagem, então não desfaz escolha
   * de quem trocou a visão depois.
   */
  React.useEffect(() => {
    // O aviso da regra é justo em geral; aqui trocar a visão É o ponto do efeito.
    // A largura só existe no cliente, e decidir antes divergiria da hidratação.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    // A visão que a pessoa deixou é a que volta (sair, voltar ou atualizar a página); só quem nunca
    // escolheu cai no padrão: Dia no celular, Semana no computador.
    const guardada = lerVisaoGuardada();
    if (guardada) setVisao(guardada);
    else if (window.matchMedia("(max-width: 767px)").matches) setVisao("dia");
  }, []);
  const escolherVisao = (nova: VisaoDaAgenda) => {
    setVisao(nova);
    try {
      window.localStorage.setItem(CHAVE_DA_VISAO, nova);
    } catch {
      /* navegador sem armazenamento: a escolha vale só nesta sessão */
    }
  };
  const [isolada, setIsolada] = React.useState<string | null>(null);
  // Filtro do gestor: vários atendentes e vários tipos (vazio = todos).
  const [pessoasEscolhidas, setPessoasEscolhidas] = React.useState<string[]>([]);
  const [tiposEscolhidos, setTiposEscolhidos] = React.useState<string[]>([]);
  /**
   * A ÂNCORA NASCE DO RELÓGIO DA ORGANIZAÇÃO, não do navegador.
   *
   * Era `useState(() => new Date())`. O servidor desenha a semana no fuso da
   * organização (decisão do dono em #1350) e o cliente recalculava no fuso do
   * NAVEGADOR: das 21h de sábado à meia-noite em São Paulo, com servidor em UTC,
   * os dois discordavam e a tela piscava a semana seguinte — e, para quem abre o
   * CRM fora do fuso da empresa, discordava sempre.
   *
   * O que atravessa a fronteira é a DATA (`hojeNaOrganizacao`), nunca o
   * instante: `domingo 00:00` em São Paulo é `sábado 22:00` em UTC-5, e
   * `startOfWeek` sobre esse instante, em hora local, cairia na semana anterior.
   * `ancoraLocalDoDia` transforma a data numa `Date` local ao meio-dia — a doze
   * horas de qualquer borda de horário de verão.
   */
  const gestoDoToque = React.useRef<{ x: number; y: number } | null>(null);
  const [ancora, setAncora] = React.useState(() => ancoraLocalDoDia(hojeNaOrganizacao));

  // AS PESSOAS SÃO REAIS, e vêm da lista MÍNIMA da agenda — `/api/v1/agenda/pessoas`
  // (`ROTA_DA_LISTA_DE_PESSOAS`, `lib/agenda/lista-de-pessoas.ts`), papel mínimo
  // `agent` e só id/nome. Com a trilha de cor derivada do `user_id`.
  //
  // ⚠️ ESTA LINHA DIZIA `/api/v1/team`, E A FRASE MENTIA. Ela descrevia o estado
  // de antes do item 1 da issue 896, quando a agenda pedia a equipe à rota de
  // administração — que é `manager+` e devolve e-mail e último acesso — e o
  // Atendente levava 403 só por abrir a tela (virava aviso de falta de
  // permissão sobre uma grade que continuava lá). A rota mínima consertou isso;
  // a prosa ficou. Medido nesta rodada:
  //   grep -rn "api/v1/team" app/app/agenda/ | grep -v "\(//\|\*\)"  → vazio
  // É por isso que a frase foi reescrita em vez de apagada: quem lê o código
  // para entender o 403 do Atendente precisa saber que ele JÁ não existe, e um
  // comentário que afirma o contrário é o defeito de novo.
  const { data: pessoas = [] } = usePessoasDaAgenda();

  // A JANELA ACOMPANHA O MÊS QUE O PAINEL MOSTRA.
  //
  // ⚠️ Isto era `hoje + 30 dias`, fixo na abertura. O mês visível era estado
  // LOCAL do painel, a consulta não ia junto, e "Próximo mês" desligava assim
  // que acabavam os dias já pedidos — daqui a dois meses o calendário parava
  // e a ocupação do Google acusava período sem cobertura, mesmo com a janela
  // de agendamento do tipo (60 dias por padrão, até 365) ainda valendo.
  //
  // A estabilidade continua: a chave do React Query só muda quando o mês, o
  // tipo ou a abertura mudam — nunca a cada render. `new Date()` aqui corre
  // uma vez por essas mudanças, não no corpo.
  // Mesmo relógio da grade: o mini-calendário abre no mês da ORGANIZAÇÃO.

  // OS AGENDAMENTOS SÃO REAIS, e agora TAMBÉM se atualizam sem recarregar.
  //
  // ⚠️ O comentário que estava aqui dizia que `GET /api/v1/agenda/agendamentos`
  // "ainda não existe (a rota tem POST, PATCH e DELETE)". Era verdade quando foi
  // escrito e VENCEU: `grep -n "^export async function" app/api/v1/agenda/agendamentos/route.ts`
  // devolve GET:95. A prosa descrevia um estado, o estado mudou, e a frase ficou
  // — junto com o `useAgendamentos`, que existia inteiro e não era montado por
  // ninguém (1 ocorrência no repo: a própria definição).
  //
  // A prop do RSC segue sendo a PRIMEIRA pintura (sem piscar, sem spinner) e o
  // hook assume dali: `useMarcarAgendamento` já invalida `["agenda"]`, então
  // marcar pela tela repinta a grade sozinho.
  // O recorte acompanha o que a grade DESENHA — mesma visão, mesma âncora.
  // Instante ISO, nunca o filtro `dia`: o cabeçalho do hook mede por que
  // (`dia=` corta em UTC e some com o compromisso das 22h no fuso de São Paulo).
  // A conta mora em `lib/agenda/recorte-da-grade.ts`, junto com a do desenho:
  // a visão Mês desenha seis semanas, e buscar só o mês deixava vazios os dias
  // do mês vizinho que ela mostra.
  const recorteDaGrade = React.useMemo(() => {
    const { de, ate } = recorteDaGradeDe(visao, ancora);
    return { de: de.toISOString(), ate: ate.toISOString() };
  }, [visao, ancora]);

  // A janela que o SERVIDOR pintou. Sem esta comparação, navegar para outra
  // semana mostraria os compromissos DESTA por um instante — o fallback estaria
  // respondendo a uma pergunta que ninguém fez. Cair para lista vazia é pior de
  // aparência e melhor de verdade: a grade fica vazia por um piscar, em vez de
  // mostrar compromisso no dia errado.
  // ⚠️ `useState` com inicializador, e NÃO `useRef(...).current`.
  //
  // A intenção é a mesma — congelar a janela da primeira pintura —, mas ler
  // `.current` durante o render é violação de regra do React, e o `pnpm lint`
  // reprova com "Cannot access refs during render". Foi o CI que me disse: eu
  // tinha rodado typecheck e vitest e NÃO tinha rodado lint. O `verify` cai nos
  // três, e eu só olhei dois.
  //
  // `useState(() => x)[0]` faz o mesmo congelamento sem tocar em ref no render.
  const [recorteDoServidor] = React.useState(() => recorteDaGrade);
  const naJanelaDoServidor =
    recorteDaGrade.de === recorteDoServidor.de && recorteDaGrade.ate === recorteDoServidor.ate;

  const { data: agendamentosVivos } = useAgendamentos(recorteDaGrade);
  const todos: Agendamento[] =
    agendamentosVivos ?? (naJanelaDoServidor ? agendamentosIniciais : []);

  const agendamentos = React.useMemo(
    () =>
      aplicaFiltroDaAgenda(
        isolada === null ? todos : todos.filter((a) => a.responsavelId === isolada),
        pessoasEscolhidas,
        tiposEscolhidos,
      ),
    [isolada, todos, pessoasEscolhidas, tiposEscolhidos],
  );

  // A GRADE não mostra cancelado: ela responde "o que está de pé". A lista de próximos,
  // aguardando, passados e cancelados saiu desta página (pedido de 26/10/2026) — o que
  // cumpre essa função está no Início e na página do compromisso.
  const agendamentosDaGrade = React.useMemo(
    () => agendamentos.filter((a) => a.situacao !== "cancelled"),
    [agendamentos],
  );

  const passo = visao === "mes" ? 30 : visao === "semana" ? 7 : visao === "tres_dias" ? 3 : 1;
  // O PADRÃO de formato também muda de idioma, não só o locale: em português
  // "d 'de' MMMM" tem a preposição escrita à mão dentro do padrão, e em
  // espanhol ela também é "de" — mas quem garante isso é a chave no dicionário,
  // não a coincidência. Passando o padrão por `t()`, um idioma que ordene a
  // data de outro jeito não precisa de código novo aqui.
  const periodo =
    visao === "mes"
      ? format(ancora, t("MMMM 'de' yyyy"), { locale: localeDaData })
      : visao === "tres_dias"
        ? `${format(ancora, t("d 'de' MMM"), { locale: localeDaData })} — ${format(addDays(ancora, 2), t("d 'de' MMM"), { locale: localeDaData })}`
        : visao === "semana"
          ? `${format(startOfWeek(ancora, { weekStartsOn: 0 }), t("d 'de' MMM"), { locale: localeDaData })} — ${format(addDays(startOfWeek(ancora, { weekStartsOn: 0 }), 6), t("d 'de' MMM"), { locale: localeDaData })}`
          : format(ancora, t("EEEE, d 'de' MMMM"), { locale: localeDaData });

  // O título CURTO do celular (uma linha só, sem "de"): "25 out — 31 out", "out 2026", "sáb, 25 out".
  // O completo fica para a tela larga; os dois nunca aparecem juntos.
  const curto = (d: Date, padrao: string) => format(d, t(padrao), { locale: localeDaData });
  // Dentro do mesmo mês o nome dele aparece uma vez só ("20 – 26 dez"): inteiro, não cabia no celular.
  const faixaCurta = (de: Date, ate: Date) =>
    `${curto(de, de.getMonth() === ate.getMonth() ? "d" : "d MMM")} – ${curto(ate, "d MMM")}`;
  const periodoCurto =
    visao === "mes"
      ? curto(ancora, "MMM yyyy")
      : visao === "tres_dias"
        ? faixaCurta(ancora, addDays(ancora, 2))
        : visao === "semana"
          ? faixaCurta(
              startOfWeek(ancora, { weekStartsOn: 0 }),
              addDays(startOfWeek(ancora, { weekStartsOn: 0 }), 6),
            )
          : curto(ancora, "EEEEEE, d MMM");

  // A cópia do celular do botão de sincronizar: mora no cartão do Google, no fim da página.
  const botaoDeSincronizarNoCelular =
    google?.contaConectada && podeMarcar ? (
      <Button
        variant="outline"
        size="sm"
        className="h-10 w-full max-w-xs gap-2 rounded-full px-4 text-sm"
        data-testid="sincronizar-google-celular"
        disabled={sincronizando}
        onClick={sincronizarComGoogle}
      >
        <ArrowsClockwise size={14} weight="bold" aria-hidden />
        <span>{sincronizando ? t("Sincronizando…") : t("Sincronizar com Google")}</span>
      </Button>
    ) : null;

  return (
    <div
      data-testid="tela-agenda"
      data-fonte={agendamentosIniciais.length > 0 ? "api" : "api-sem-dado"}
      data-fuso={fusoDeApresentacao ?? "organizacao"}
      className="flex w-full max-w-full min-w-0 flex-col gap-4 overflow-x-clip p-0 sm:gap-5 sm:px-5 sm:py-5"
    >
      {/*
        Em Suspense porque `useSearchParams` obriga: sem a fronteira, o Next
        reprova o build da rota. Fallback nulo porque a ausência do aviso é o
        estado normal — quem chega pela navegação não tem query nenhuma.
      */}
      <React.Suspense fallback={null}>
        <AvisoDaConexaoGoogle />
        <EntradaDaAgenda />
      </React.Suspense>

      {/* O título e a ação principal na capa colorida, como nas outras páginas do app. */}
      <Capa
        tom="green"
        icone={<CalendarBlank weight="duotone" aria-hidden />}
        comTexto
        className="rounded-3xl"
      >
        <header className="relative z-10 flex flex-col gap-5 p-6 sm:p-8">
          <div className="flex min-w-0 flex-col gap-2">
            <span className="text-xs font-semibold tracking-wider uppercase opacity-80">
              {t("Atendimento")}
            </span>
            <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">{t("Agenda")}</h1>
            <p className="max-w-2xl text-sm opacity-90 sm:text-base">
              {t("O que está marcado, com quem, e quem atende — seu e da equipe.")}
            </p>
          </div>
          <div className="flex w-full min-w-0 flex-col gap-2 empty:hidden sm:flex-row sm:flex-wrap sm:items-center">
            {/*
            DESABILITADO COM O MOTIVO À VISTA, e não ligado a um `onClick` vazio.
            Enquanto a frente 1 não expõe `/api/v1/agenda` não há o que marcar, e
            um botão primário, com cor de ação e sem `disabled`, que não faz nada
            ao clique é pior do que não existir: quem clica conclui que o produto
            está quebrado e não tem o que reportar além de "não abre". É o
            anti-pattern de controle decorativo, e esta base já pagou por ele.

            O motivo vai em texto ao lado, não só no `title`: atributo de
            hover não existe para quem usa toque, que é o dono de clínica no
            celular.
          */}
            {podeMarcar && !tipo && (
              // Sem NENHUM tipo de agendamento cadastrado não há o que marcar — e
              // isto é diferente de "a API não existe": a ação faz sentido, falta
              // configuração. Por isso o motivo à vista, e não um botão mudo.
              //
              // `podeMarcar` vem ANTES de `!tipo`, e a ordem é o ponto: para quem
              // só lê não existe botão desabilitado a explicar, então o motivo
              // seria conversa sobre um gesto que não está na tela dele.
              <span data-testid="motivo-novo-agendamento" className="order-last text-sm opacity-90">
                {t(
                  essencial
                    ? "Cadastre um serviço para começar"
                    : "Cadastre um tipo de agendamento para começar",
                )}
              </span>
            )}
            {/* PRIMEIRA PORTA da escrita nesta tela. Quem só lê não vê o botão: o
              403 da rota nunca chega a ser oferecido, e o rótulo segue igual (a
              spec e2e o acha por papel/rótulo, e não muda). */}
            {google?.contaConectada && podeMarcar && (
              <Button
                variant="ghost"
                className="order-1 hidden h-11 gap-2 rounded-full bg-white/15 px-5 text-sm font-semibold text-white hover:bg-white/25 hover:text-white sm:inline-flex lg:h-10"
                data-testid="sincronizar-google"
                disabled={sincronizando}
                onClick={sincronizarComGoogle}
              >
                <ArrowsClockwise size={14} weight="bold" aria-hidden />
                <span>{sincronizando ? t("Sincronizando…") : t("Sincronizar com Google")}</span>
              </Button>
            )}
            {podeMarcar && (
              <Button
                className="h-11 w-full gap-2 rounded-full bg-white px-5 text-sm font-semibold text-neutral-900 hover:bg-white/90 sm:w-auto lg:h-10"
                disabled={!tipo}
                // `data-testid` porque o RÓTULO deixou de ser estável: até este PR
                // ele era literal, e `agenda-escopo-da-organizacao.spec.ts` o acha
                // por `getByRole("button", { name: /Novo agendamento/i })`. Com o
                // texto passando por `t()`, casar por rótulo passa a depender do
                // idioma da conta de teste — hoje passa porque a conta nasce em
                // português, mas é acoplamento que não precisa existir. O testid é
                // o caminho estável; trocar a spec para usá-lo é decisão de quem a
                // escreveu, e vai anotada no PR.
                data-testid="novo-agendamento"
                title={
                  tipo
                    ? undefined
                    : t(
                        essencial
                          ? "Cadastre um serviço para começar"
                          : "Cadastre um tipo de agendamento para começar",
                      )
                }
                onClick={abrirMarcacao}
              >
                <CalendarPlus size={18} weight="bold" aria-hidden />
                <span>{t("Novo agendamento")}</span>
              </Button>
            )}
          </div>
        </header>
      </Capa>

      {!tipo && !essencial && configurarAAgenda ? (
        <div
          data-testid="comecar-a-agenda"
          className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm">
            <span className="block text-base font-semibold">Vamos deixar a agenda pronta?</span>
            <span className="text-muted-foreground">
              Quem atende, o que dá para marcar e, se quiser, o Google.
            </span>
          </p>
          <Button className="h-11 shrink-0 rounded-full px-5" onClick={configurarAAgenda}>
            Começar
          </Button>
        </div>
      ) : null}

      {/* UM cartão só: a barra do período em cima, o calendário e o dia escolhido embaixo. */}
      <section
        aria-label={t("Calendário")}
        className="flex min-w-0 flex-col gap-3 overflow-hidden rounded-3xl border border-border bg-card shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-3 sm:gap-3 sm:px-4 sm:pt-4">
          <div className="contents sm:flex sm:min-w-0 sm:items-center sm:gap-1">
            {/* "Hoje" é o hoje DA ORGANIZAÇÃO. Com `new Date()` o botão desfazia a âncora do servidor
              e devolvia a semana do navegador. Fica ao lado da seleção de data. */}
            <Button
              variant="outline"
              className="order-1 h-11 shrink-0 rounded-full px-4 text-sm font-semibold sm:order-none lg:h-9"
              onClick={() => setAncora(ancoraLocalDoDia(hojeNaOrganizacao))}
            >
              {t("Hoje")}
            </Button>
            {/* seta, nome do dia ou da semana no centro, seta */}
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 rounded-full"
              aria-label={t("Período anterior")}
              data-testid="periodo-anterior"
              onClick={() => setAncora((d) => addDays(d, -passo))}
            >
              <CaretLeft size={16} weight="bold" aria-hidden />
            </Button>
            {/* `first-letter:uppercase` e NÃO `capitalize`: o `capitalize` do CSS maiúscula toda
              palavra, e o date-fns em pt-br devolve "23 de ago" — virava "23 De Ago". */}
            <span
              data-testid="periodo"
              className="hidden min-w-[11rem] text-center text-base font-bold tracking-tight text-balance first-letter:uppercase sm:inline"
            >
              {periodo}
            </span>
            <span
              data-testid="periodo-curto"
              className="min-w-0 flex-1 basis-[calc(100%-7rem)] truncate text-center text-base font-bold tracking-tight first-letter:uppercase sm:hidden"
            >
              {periodoCurto}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 rounded-full"
              aria-label={t("Próximo período")}
              data-testid="periodo-seguinte"
              onClick={() => setAncora((d) => addDays(d, passo))}
            >
              <CaretRight size={16} weight="bold" aria-hidden />
            </Button>
          </div>

          {/* `flex-wrap` pelo mesmo motivo da vitrine, e aqui é conserto de CLASSE e
            não de instância: esta linha passou no gate por sorte de largura (a
            organização de teste tem cinco pessoas), não por estar certa. Com mais
            gente no filtro, ela estoura igual — e o `overflow-x: hidden` corta o
            alternador de visão em silêncio. */}
          {/* No celular o grupo "se desmancha" (`contents`): o menu de visões fica na linha do Hoje, e o
            filtro de atendentes desce para uma linha própria, antes do calendário. */}
          <div className="contents sm:flex sm:flex-wrap sm:items-center sm:gap-2">
            <div className="order-2 min-w-0 flex-1 sm:order-none sm:flex-none">
              {podeGerenciarEquipe ? (
                <FiltroDaAgenda
                  pessoas={pessoas}
                  tipos={tiposIniciais.map((x) => x.nome)}
                  pessoasEscolhidas={pessoasEscolhidas}
                  tiposEscolhidos={tiposEscolhidos}
                  aoMudarPessoas={setPessoasEscolhidas}
                  aoMudarTipos={setTiposEscolhidos}
                />
              ) : (
                <FiltroDePessoas pessoas={pessoas} isolada={isolada} onIsolar={setIsolada} />
              )}
            </div>
            {/* O MENU DE VISÕES, como no Google Agenda: um botão com a visão atual que abre a lista
              (Dia, 3 dias, Semana, Mês). Vale no celular e no computador. */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  data-testid="alternador-de-visao"
                  aria-label={t("Escolher a visualização")}
                  className="order-3 h-11 shrink-0 gap-2 rounded-full px-4 text-sm font-semibold sm:order-none lg:h-9"
                >
                  <span data-testid="visao-atual">
                    {t(VISOES.find((v) => v.id === visao)?.rotulo ?? "Semana")}
                  </span>
                  <CaretDown size={12} weight="bold" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-40">
                {VISOES.map((v) => (
                  <DropdownMenuItem
                    key={v.id}
                    data-testid={`visao-${v.id}`}
                    aria-checked={visao === v.id}
                    onSelect={() => escolherVisao(v.id)}
                    className={cn(visao === v.id && "font-semibold")}
                  >
                    {t(v.rotulo)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* A GRADE INTERATIVA — clicar num bloco livre marca ali, arrastar um card
          remarca. Toda a fiação (a consulta de horários da janela desenhada, a
          proposta de remarcação, o otimismo com volta atrás) mora em
          `AgendaInterativa`; aqui fica só o que esta tela já sabia. */}
        {/* No celular, arrastar para o lado troca o período (direita→esquerda avança, esquerda→direita
          volta), como as setas — vale para Dia, 3 dias, Semana e Mês. */}
        <div
          className="flex min-w-0 flex-col"
          data-testid="area-do-gesto-da-agenda"
          onTouchStart={(e) => {
            gestoDoToque.current =
              e.touches.length === 1 && gestoPodeComecarEm(e.target)
                ? { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY }
                : null;
          }}
          onTouchEnd={(e) => {
            const inicio = gestoDoToque.current;
            gestoDoToque.current = null;
            const fim = e.changedTouches[0];
            if (!inicio || !fim) return;
            const direcao = direcaoDoGesto(fim.clientX - inicio.x, fim.clientY - inicio.y);
            if (direcao !== 0) setAncora((d) => addDays(d, direcao * passo));
          }}
          onTouchCancel={() => {
            gestoDoToque.current = null;
          }}
        >
          <AgendaInterativa
            fuso={fusoDaAgenda}
            visao={visao}
            ancora={ancora}
            agora={new Date()}
            pessoas={pessoas}
            agendamentos={agendamentosDaGrade}
            recorte={recorteDaGrade}
            tipos={tiposIniciais.map((t) => ({ id: t.id, nome: t.nome, duracaoMin: t.duracaoMin }))}
            tipo={tipo ? { id: tipo.id, duracaoMin: tipo.duracaoMin } : null}
            onEscolherTipo={escolherTipo}
            aoConfigurar={configurarAAgenda}
            // SEGUNDA PORTA: o clique num bloco livre da grade. Sem `onMarcarEm`, a
            // `AgendaInterativa` não monta a interação, e a grade volta a ser o que
            // ela é para quem só lê — uma leitura, sem bloco clicável.
            onMarcarEm={
              podeMarcar
                ? (instante) => {
                    // Clicar num bloco livre abre o NOVO compromisso já nesse horário.
                    abrirNovoCompromisso({ startsAt: instante, eventTypeId: tipo?.id ?? null });
                  }
                : undefined
            }
            /* Tocar num card abre o detalhe. A prop já atravessava `AgendaInterativa`
           e `GradeDaAgenda` e chegava `undefined` aqui: o toque não fazia nada, e
           o detalhe só abria por `?compromisso=`, que apenas o Histórico e o Radar
           linkavam. Reusa o MESMO parâmetro que `EntradaDaAgenda` já lê — e `push`,
           não `replace`, porque é o que o Histórico faz com `<Link>` e é o que faz
           o botão voltar do celular fechar o detalhe. E o `?tipo=` vai JUNTO:
           sem ele, abrir um card trocava a URL por só `?compromisso=`, o fecho
           não achava tipo nenhum para manter e o F5 seguinte voltava ao
           primeiro (#1657). */
            onAbrirAgendamento={(id) => {
              const parametros = new URLSearchParams();
              if (tipo) parametros.set("tipo", tipo.id);
              parametros.set("compromisso", id);
              router.push(`/app/agenda?${parametros.toString()}`);
            }}
          />
        </div>
      </section>

      {/* Sem conta ligada, conectar mora na configuração (e no guia); ligada, a linha fica à mão. */}
      {google && (google.contaConectada || !configuracao) ? (
        <CartaoDaConexaoGoogle {...google} acaoDeSincronizar={botaoDeSincronizarNoCelular} />
      ) : null}

      {essencial && podeMarcar ? (
        podeGerenciarEquipe ? (
          <>
            <CartaoDaPaginaPublica />
            <ConfiguracaoDoEssencial aberta={!tipo} />
          </>
        ) : (
          <BlocoRecolhivel titulo="Dias sem atendimento" resumo="Feriados, férias e folgas">
            <DiasBloqueados podeEditar />
          </BlocoRecolhivel>
        )
      ) : null}

      {configuracao ? <ConfiguracaoDaAgenda recolhida {...configuracao} /> : null}
      {guiaAberto && configuracao ? (
        <GuiaDaAgenda
          google={configuracao.google}
          podeConvidar={configuracao.podeAdministrar}
          fuso={configuracao.fuso}
          aoFechar={() => setGuiaAberto(false)}
        />
      ) : null}
    </div>
  );
}
