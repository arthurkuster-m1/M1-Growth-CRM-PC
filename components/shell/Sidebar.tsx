"use client";
import { ehModoAgencia, gruposDoModoAgencia, itemAtivo } from "@/lib/agencia/menu";
import { EmBreveTag } from "@/components/ui/EmBreveTag";
import { ehEmBreve } from "@/lib/navigation/em-breve";
import { IA_SUSPENSA } from "@/lib/navigation/suspensao";
import Link from "next/link";
import { useT } from "@/hooks/i18n/useT";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import {
  ArrowRight,
  Buildings,
  CaretDoubleLeft,
  CaretDoubleRight,
  CaretDown,
  CurrencyDollar,
  Note,
  PencilSimple,
  Gear,
  House,
  Inbox,
  Kanban,
  ListChecks,
  PlugsConnected,
  Robot,
  Signpost,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import { toggleSidebar } from "@/app/actions/shell/toggleSidebar";
import { useAuth } from "@/hooks/auth/AuthProvider";
import { ConnectionHealthDot } from "@/components/connections/ConnectionHealthDot";
import { ContadorDeCasos } from "@/components/shell/ContadorDeCasos";
import { ContadorDaFila } from "@/components/shell/ContadorDaFila";
import { VersionFooter } from "@/components/shell/VersionFooter";
import { LogotipoDoProduto, SimboloDoProduto } from "@/components/branding/MarcaDoProduto";
import { marcaEhADoProduto } from "@/lib/branding";
import { useMarcaDaInstalacao } from "@/lib/branding/contexto";
import { MENU_DAS_FINANCAS, RAIZ_DAS_FINANCAS } from "@/lib/navigation/menu-das-financas";
import { GRUPO_NO_RODAPE, searchable, sidebarGroups } from "@/lib/navigation/registry";

const CHAVE_GRUPO_ABERTO = "sidebar-grupo-aberto";

/** O ícone de cada grupo — vira o "azulejo" colorido ao lado do título do grupo. */
const ICONE_DO_GRUPO: Record<string, typeof Kanban> = {
  atendimento: Inbox,
  crm: Kanban,
  ia: Robot,
  canais: PlugsConnected,
  organizacao: Buildings,
  financeiro: CurrencyDollar,
  conteudo: PencilSimple,
};

/** A Visão geral das Finanças é a raiz das outras telas: só fica marcada nela mesma. */
const itemEstaAtivo = (href: string, pathname: string) =>
  pathname === href || (href !== RAIZ_DAS_FINANCAS && pathname.startsWith(href + "/"));

interface SidebarContentProps {
  collapsed: boolean;
  showCollapseControl?: boolean;
  onNavigate?: () => void;
}

/**
 * O logo da marca no alto da barra aberta, com o NOME DO APP ao lado (o definido em Marca).
 *
 * O nome só aparece quando a imagem é um SÍMBOLO (quadrada ou quase): um logotipo largo já traz o
 * nome desenhado, e escrevê-lo de novo ao lado duplicaria. A proporção é medida na imagem real,
 * quando ela carrega (a URL vem de quem hospeda, então não há como saber antes).
 */
function LogoDaMarca({
  logo,
  logoEscuro,
  nome,
}: {
  logo: string | null;
  logoEscuro: string | null;
  nome: string;
}) {
  const [simbolo, setSimbolo] = useState(false);
  const medir = (img: HTMLImageElement | null) => {
    if (!img || img.naturalHeight === 0) return;
    setSimbolo(img.naturalWidth / img.naturalHeight <= 1.4);
  };
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {/* Sem arte própria para o escuro, preserva a proteção de contraste. */}
      <div
        className={cn(
          "shrink-0 rounded-md",
          !logoEscuro && "dark:bg-white dark:px-2 dark:py-1 dark:shadow-sm",
        )}
      >
        {/* <img> em vez de next/image de propósito: a URL vem de quem hospeda
          (banco ou .env), e next/image exige allowlist de domínios fechada em
          build — a imagem pré-buildada rejeitaria o domínio do self-hoster.
          Altura fixa e largura livre porque a arte enviada tem proporção
          desconhecida; forçar as duas distorceria o logo de quem configurou. */}
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            // A imagem pode já ter carregado antes da hidratação: `onLoad` não dispara de novo.
            ref={(el) => {
              if (el?.complete) medir(el);
            }}
            src={logo}
            alt={nome}
            onLoad={(e) => medir(e.currentTarget)}
            className={cn("h-8 w-auto max-w-[10rem] object-contain", logoEscuro && "dark:hidden")}
          />
        ) : (
          <span className="dark:hidden">{nome}</span>
        )}
        {logoEscuro ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            ref={(el) => {
              if (!logo && el?.complete) medir(el);
            }}
            src={logoEscuro}
            alt={nome}
            onLoad={(e) => {
              if (!logo) medir(e.currentTarget);
            }}
            className="hidden h-8 w-auto max-w-[10rem] object-contain dark:block"
          />
        ) : null}
      </div>
      {logo && simbolo ? (
        <span className="min-w-0 truncate text-sm font-semibold tracking-tight">{nome}</span>
      ) : null}
    </div>
  );
}

/**
 * Navegação principal, agrupada por objetivo.
 *
 * Não decide nada: `sidebarGroups()` (lib/navigation/registry.ts) resolve quais
 * grupos e destinos este papel vê, e este componente desenha. Antes, a lista de
 * itens e sete `usePermission()` viviam aqui — e divergiam do hub de
 * Configurações e das abas de IA, que mantinham suas próprias listas.
 */
export function SidebarContent({
  collapsed,
  showCollapseControl = true,
  onNavigate,
}: SidebarContentProps) {
  // A barra lateral aparece em TODA tela — traduzi-la aqui é o que faz a
  // escolha de idioma virar algo visível no primeiro clique.
  const t = useT();
  const pathname = usePathname();
  // MODO AGÊNCIA: é uma "organização" própria — dentro dela o menu é o da agência, não o de uma empresa.
  const noModoAgencia = ehModoAgencia(pathname);
  const [isPending, startTransition] = useTransition();
  const { user, activeOrg } = useAuth();
  const todos = sidebarGroups(
    user.is_platform_admin && !user.support,
    activeOrg?.role ?? null,
    activeOrg?.interface_settings,
    activeOrg?.modulos_ligados ?? [],
    activeOrg?.capacidades_ligadas ?? [],
  );
  // Configurações sai da área que rola e vai para o rodapé fixo: medido em
  // 1280x768, ele caía fora da dobra mesmo em telas de 1080px.
  // O CRM não é mais um grupo com toggle: a página CRM (Clientes) vem solta, logo abaixo de Início,
  // e o que sobrou do grupo só é alcançado pelo ⌘K.
  // Três toggles: Marketing (sem Automações), Atendimento (Inbox, Agenda, CRM e Automações juntos) e
  // Produção de conteúdo.
  // Os demais destinos — Agentes de IA, Conexões e Anotações — são cabeçalhos em negrito que levam
  // direto à página, sem abrir (mesmo desenho do cabeçalho de um toggle, sem a seta).
  const itemDe = (href: string) => todos.flatMap(({ items }) => items).find((i) => i.href === href);
  const marketing = todos.find((g) => g.group.id === "marketing");
  const itensDeAtendimento = ["/app/inbox", "/app/agenda", "/app/clientes", "/app/automacoes"]
    .map(itemDe)
    .filter((i): i is NonNullable<typeof i> => Boolean(i));
  const conteudo = todos.find((g) => g.group.id === "conteudo");
  const grupos = [
    ...(marketing
      ? [
          {
            group: marketing.group,
            items: marketing.items.filter(
              (i) => i.href !== "/app/automacoes" && i.href !== "/app/guia",
            ),
          },
        ]
      : []),
    ...(itensDeAtendimento.length > 0
      ? [
          {
            group: { id: "atendimento", label: "Atendimento" } as (typeof todos)[number]["group"],
            items: itensDeAtendimento,
          },
        ]
      : []),
    ...(conteudo ? [conteudo] : []),
  ];
  // Financeiro: um toggle com as telas das Finanças, na ordem do app da família. Fica depois de Conexões
  // (é desenhado lá embaixo), mas abre, fecha e lembra o estado como os outros grupos.
  const financeiro = searchable(
    user.is_platform_admin && !user.support,
    activeOrg?.role ?? null,
    activeOrg?.interface_settings,
    activeOrg?.modulos_ligados ?? [],
    activeOrg?.capacidades_ligadas ?? [],
  ).some((d) => d.href === RAIZ_DAS_FINANCAS)
    ? {
        // "financeiro" não é um grupo do catálogo (lá as Finanças são só uma porta): o id só serve ao menu
        group: {
          id: "financeiro",
          label: "Financeiro",
        } as unknown as (typeof todos)[number]["group"],
        items: MENU_DAS_FINANCAS as (typeof todos)[number]["items"],
      }
    : null;
  const todosOsGrupos = financeiro ? [...grupos, financeiro] : grupos;
  // Conexões é a última porta solta do menu (abaixo dos grupos); Webhooks vive dentro dela.
  const temConexoes = todos.some(({ items }) => items.some((i) => i.href === "/app/connections"));
  const temIA = todos.some((g) => g.group.id === "ia");
  const rodape = todos.find((g) => g.group.id === GRUPO_NO_RODAPE)?.group.hub;

  /**
   * UM GRUPO ABERTO POR VEZ (pedido do dono, 24/12/2026): abrir um fecha os outros, e o menu rola
   * até ele. Começa no grupo da tela atual; numa tela sem grupo (Início, Tarefas…) vale o último
   * que a pessoa abriu neste navegador, lido só depois do mount para o servidor e a primeira
   * pintura desenharem o mesmo.
   */
  const grupoAtivo =
    todosOsGrupos.find(({ items }) => items.some((item) => itemEstaAtivo(item.href, pathname)))
      ?.group.id ?? null;
  const [grupoAberto, setGrupoAberto] = useState<string | null>(grupoAtivo);
  useEffect(() => {
    if (grupoAtivo) return;
    try {
      setGrupoAberto(window.localStorage.getItem(CHAVE_GRUPO_ABERTO));
    } catch {
      // Storage bloqueado (aba privada): todos começam fechados.
    }
    // Só ao montar: depois disso quem manda é o clique e a navegação.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Navegou para outro grupo (pelo ⌘K, por um link…): abre o grupo da tela, sem gravar.
  // Ajuste de estado durante a renderização (padrão do React para "reagir a uma prop
  // que mudou"), e não um efeito: o efeito pintaria um quadro com o grupo ainda fechado.
  const [grupoVisto, setGrupoVisto] = useState(grupoAtivo);
  if (grupoAtivo !== grupoVisto) {
    setGrupoVisto(grupoAtivo);
    if (grupoAtivo) setGrupoAberto(grupoAtivo);
  }
  function toggleGrupo(id: string) {
    const novo = grupoAberto === id ? null : id;
    setGrupoAberto(novo);
    try {
      if (novo) window.localStorage.setItem(CHAVE_GRUPO_ABERTO, novo);
      else window.localStorage.removeItem(CHAVE_GRUPO_ABERTO);
    } catch {
      // Clique continua funcionando nesta sessão; só não sobrevive a um F5.
    }
  }

  // O grupo que abriu aparece inteiro: se alguma opção ficou fora da vista, o título dele vai para
  // o alto da área que rola. Rola só o menu, nunca a página. Na primeira pintura, sem animação.
  const areaQueRola = useRef<HTMLElement>(null);
  const jaPintou = useRef(false);
  useLayoutEffect(() => {
    const suave = jaPintou.current;
    jaPintou.current = true;
    const area = areaQueRola.current;
    if (!area || !grupoAberto || collapsed) return;
    const grupo = area.querySelector(`[data-grupo="${CSS.escape(grupoAberto)}"]`);
    if (!grupo) return;
    const vista = area.getBoundingClientRect();
    const caixa = grupo.getBoundingClientRect();
    if (caixa.top >= vista.top && caixa.bottom <= vista.bottom) return;
    const semMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    area.scrollTo({
      top: area.scrollTop + caixa.top - vista.top - 8,
      behavior: suave && !semMovimento ? "smooth" : "auto",
    });
  }, [grupoAberto, collapsed]);

  const brand = useMarcaDaInstalacao();
  /**
   * O CONSUMIDOR do nome por organização.
   *
   * Sem ele, `settings.branding.app_name` seria campo decorativo: medido, o nome
   * da org não aparece em lugar nenhum da casca para o cliente típico de um
   * revendedor — o único leitor é o `TenantSwitcher`, e ele devolve `null` com
   * uma organização só.
   *
   * A marca da INSTALAÇÃO continua embaixo: a organização que não definiu nome
   * vê exatamente o que via antes. O que mudou é POR ONDE ela chega — era
   * `branding()`, que no navegador lê `window.__PUBLIC_ENV__` e no servidor lê
   * `process.env`, e essas duas fontes passaram a divergir quando o layout raiz
   * começou a injetar a marca do BANCO. Divergência entre SSR e cliente aqui não
   * é detalhe: com logo no banco e `APP_LOGO_URL` vazio, o servidor desenhava o
   * `<span>` de baixo e o cliente desenhava o `<img>` — React #418 em toda tela.
   * Hoje a marca vem por PROP do servidor (`useMarcaDaInstalacao`), pela mesma
   * rota de `activeOrg`, e os dois lados leem o mesmo objeto por construção.
   */
  const nome = activeOrg?.marca?.nome ?? brand.name;
  /**
   * O mesmo desenho para o LOGO — e é este par de linhas que fecha o caminho do
   * `logo_url` gravado até a tela.
   *
   * `||` e não `??`: vazio é AUSÊNCIA de logo, não "logo em branco". É a regra
   * que `resolveBranding` e `primeiroDefinido` já aplicam nas camadas de baixo, e
   * com `??` um `""` vindo de cima apagaria o logo do revendedor em vez de
   * descer para ele — que é o contrário do que a precedência por campo promete.
   */
  const logo = activeOrg?.marca?.logoUrl || brand.logoUrl;
  const logoEscuro =
    activeOrg?.marca?.logoDarkUrl !== undefined
      ? activeOrg.marca.logoDarkUrl
      : activeOrg?.marca?.logoUrl
        ? null
        : brand.logoDarkUrl;
  // Só quando NINGUÉM — nem a instalação, nem a organização — pôs marca própria:
  // é a condição de `lib/branding.ts`, avaliada sobre o que a barra vai mostrar.
  const marcaDoProduto = marcaEhADoProduto({ name: nome, logoUrl: logo ?? null });

  const desenharGrupo = ({ group, items }: (typeof grupos)[number]) => {
    const tituloId = `nav-grupo-${group.id}`;
    // Recolhido o sidebar inteiro (rail de 64px), o grupo sempre mostra
    // seus itens — não há onde desenhar cabeçalho nem seta para fechá-lo.
    const aberto = collapsed || grupoAberto === group.id;
    return (
      <div key={group.id} data-grupo={group.id} className="space-y-1">
        {/* Colapsado, o sidebar tem 64px: seis rótulos ali seriam ilegíveis.
                  Vira um filete separador, que preserva o agrupamento sem texto. */}
        {collapsed ? (
          <div aria-hidden className="mx-2 border-t first:hidden" />
        ) : (
          <h2 id={tituloId}>
            <button
              type="button"
              onClick={() => toggleGrupo(group.id)}
              aria-expanded={aberto}
              className="flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase transition-colors hover:bg-card/60 hover:text-foreground"
            >
              <span className="flex items-center gap-2.5">
                <span
                  aria-hidden
                  className="grid h-6 w-6 place-items-center rounded-lg bg-accent-soft text-primary"
                >
                  {(() => {
                    const IconeDoGrupo = ICONE_DO_GRUPO[group.id] ?? Kanban;
                    return <IconeDoGrupo size={14} weight="fill" />;
                  })()}
                </span>
                {t(group.label)}
              </span>
              <CaretDown
                size={12}
                weight="bold"
                className={cn(
                  "shrink-0 text-text-subtle transition-transform",
                  !aberto && "-rotate-90",
                )}
                aria-hidden
              />
            </button>
          </h2>
        )}
        {aberto && (
          <ul
            aria-labelledby={collapsed ? undefined : tituloId}
            aria-label={collapsed ? t(group.label) : undefined}
            className="space-y-1"
          >
            {items.map((item) => {
              const isActive = itemEstaAtivo(item.href, pathname);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    title={collapsed ? t(item.label) : undefined}
                    aria-current={isActive ? "page" : undefined}
                    onClick={onNavigate}
                    className={cn(
                      "relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition-colors",
                      isActive
                        ? "bg-deep font-bold text-deep-foreground shadow-sm before:absolute before:top-1/2 before:left-0 before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-full before:bg-accent-200"
                        : "font-medium text-foreground hover:bg-surface-elevated",
                      collapsed && "justify-center px-2",
                    )}
                  >
                    <Icon
                      size={18}
                      weight={isActive ? "fill" : "regular"}
                      className={isActive ? "text-deep-foreground" : undefined}
                      aria-hidden
                    />
                    {!collapsed && <span className="truncate">{t(item.label)}</span>}
                    {!collapsed && ehEmBreve(item.href) ? (
                      <EmBreveTag texto={t("Em breve")} className="ml-auto" />
                    ) : null}
                    {item.healthDot && (
                      <ConnectionHealthDot
                        className={cn(collapsed ? "absolute top-1.5 right-1.5" : "ml-auto")}
                      />
                    )}
                    {item.contador === "casos" && <ContadorDeCasos compacto={collapsed} />}
                    {item.contador === "fila" && <ContadorDaFila compacto={collapsed} />}
                  </Link>
                </li>
              );
            })}
            {group.hub && (
              <li>
                <Link
                  href={group.hub.href}
                  title={collapsed ? t(group.hub.label) : undefined}
                  aria-current={pathname === group.hub.href ? "page" : undefined}
                  onClick={onNavigate}
                  className={cn(
                    "relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition-colors",
                    pathname === group.hub.href
                      ? "bg-deep font-bold text-deep-foreground shadow-sm before:absolute before:top-1/2 before:left-0 before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-full before:bg-accent-200"
                      : "font-medium text-foreground hover:bg-surface-elevated",
                    collapsed && "justify-center px-2",
                  )}
                >
                  <ArrowRight size={18} aria-hidden />
                  {!collapsed && <span className="truncate">{t(group.hub.label)}</span>}
                </Link>
              </li>
            )}
          </ul>
        )}
      </div>
    );
  };

  return (
    <>
      <div
        className={cn(
          "flex h-16 items-center px-4",
          collapsed ? "justify-center" : "justify-start",
        )}
      >
        {(logo || logoEscuro) && !collapsed ? (
          <LogoDaMarca logo={logo || null} logoEscuro={logoEscuro ?? null} nome={nome} />
        ) : marcaDoProduto ? (
          // O desenho do produto, inline (ver `components/branding/MarcaDoProduto.tsx`):
          // logotipo com a barra aberta, só o símbolo com ela recolhida.
          collapsed ? (
            <SimboloDoProduto nome={nome} className="h-8 w-8" />
          ) : (
            <LogotipoDoProduto nome={nome} className="h-8 w-auto" />
          )
        ) : (
          // Visual M1: avatar arredondado com a inicial + nome da marca + nome da empresa.
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary text-sm font-bold text-primary-foreground shadow-sm"
            >
              {/* Spread e não `[0]`: nome começando com emoji ou acento composto
                  quebraria no meio do code point. Mesma regra de `resolveBranding`
                  — a inicial precisa acompanhar o nome que a barra mostra, senão
                  recolher o menu troca a marca. */}
              {[...nome][0]?.toUpperCase() ?? brand.initial}
            </span>
            {collapsed ? (
              <span className="sr-only">{nome}</span>
            ) : (
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-semibold tracking-tight">{nome}</span>
                {activeOrg?.name && activeOrg.name !== nome ? (
                  <span className="block truncate text-xs text-muted-foreground">
                    {activeOrg.name}
                  </span>
                ) : null}
              </span>
            )}
          </div>
        )}
      </div>
      {/*
        A DENSIDADE É MEDIDA, NÃO ESTÉTICA.

        O e2e `navegacao.spec.ts` exige que o menu inteiro caiba em 1280×900 sem
        rolar — porque um grupo abaixo da dobra é indistinguível de um grupo que
        não existe. Com 18 links a margem era de ~4px: a tela nova de Produtos
        estourou a dobra por uma linha, e reprovou no CI.

        `py-1.5` → `py-1` (linha de 32px para 28px) e o intervalo entre grupos de
        12px para 8px devolvem ~90px — folga para o próximo item, em vez de
        deixar a próxima tela nova repetir esta corrida.

        ⚠️ Isto é remendo de densidade, não conserto estrutural. O menu vai
        estourar de novo: a saída existente é o HUB (o grupo IA já a usa — nove
        das treze telas dele moram atrás do "Ver tudo em IA"), e o CRM ainda não
        tem um. Quando o quinto destino de CRM aparecer, é hub que se cria, não
        mais 4px que se raspa.

        ✅ O QUINTO APARECEU, e a promessa foi paga. Tarefas (PR #546) levou o
        CRM a cinco telas e a dobra estourou em 13px — medido em 1280×900,
        `scrollHeight` 776 contra 763 de altura. O conserto foi `/app/crm`, o
        hub do grupo: Produtos e Etapas do funil saíram do menu para dentro
        dele, e nenhum valor deste arquivo mudou por causa disso.

        Fica valendo o mesmo, agora para o próximo grupo: com hub em CRM, IA e
        Organização, tela nova de qualquer um dos três não pressiona mais o
        menu. Quem pressionar é um grupo SEM hub — Atendimento (4), Canais (3)
        ou Análise (3). Quando um deles passar de quatro, a resposta é a mesma:
        cria-se o hub, não se raspa densidade.

        ✅ ANÁLISE FOI A SEGUINTE, e a regra valeu igual. Atividades (PR #583)
        levou o grupo a cinco telas e a dobra estourou de novo — medido em
        1280×900, logado como admin: `scrollHeight` 776 contra 763 de altura
        visível, 13px de excesso, com o link "Audit Log" 13px abaixo da caixa de
        conteúdo da nav. O conserto foi `/app/analise`, o hub do grupo: Evolução
        da IA e Audit Log saíram do menu para dentro dele, e NENHUM valor deste
        arquivo mudou por causa disso. Sobrou 19px de folga — a mesma que havia
        antes de Atividades chegar.

        Ficam sem hub Atendimento e Canais (4 e 2 destinos quando isto foi
        medido) — em qualquer um deles, o quinto destino é que cria o hub, nunca
        mais densidade raspada. A conta é fechada e vale conferir antes de abrir
        o PR: cada linha custa 32px (28px de altura + 4px de `space-y-1`), e
        trocar N destinos do menu por um único link de hub devolve (N-1)×32px.
      */}
      <nav
        ref={areaQueRola}
        className="flex-1 space-y-3 overflow-y-auto px-3 py-2 max-md:flex max-md:flex-col max-md:justify-between max-md:gap-3 max-md:space-y-0 max-md:py-3"
        aria-label={t("Navegação principal")}
      >
        {noModoAgencia ? (
          <ItensDoModoAgencia collapsed={collapsed} pathname={pathname} onNavigate={onNavigate} />
        ) : (
          <>
            {/* Visual M1: itens SOLTOS, acima dos grupos. As portas também estão no catálogo
            (⌘K e teste de completude); aqui só são desenhadas. */}
            <div className="space-y-0.5">
              {[
                { href: "/app/inicio", rotulo: t("Início"), Icone: House },
                // O Guia (só gerente ou acima: o filtro de papel vem do catálogo) fica logo abaixo de Início.
                ...(itemDe("/app/guia")
                  ? [{ href: "/app/guia", rotulo: t("Guia"), Icone: Signpost }]
                  : []),
                { href: "/app/tarefas", rotulo: t("Tarefas"), Icone: ListChecks },
              ].map(({ href, rotulo, Icone }) => {
                const ativo = pathname === href || pathname.startsWith(href + "/");
                return (
                  <Link
                    key={href}
                    href={href}
                    title={collapsed ? rotulo : undefined}
                    aria-current={ativo ? "page" : undefined}
                    onClick={onNavigate}
                    className={cn(
                      "relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition-colors",
                      ativo
                        ? "bg-deep font-bold text-deep-foreground shadow-sm before:absolute before:top-1/2 before:left-0 before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-full before:bg-accent-200"
                        : "font-medium text-foreground hover:bg-surface-elevated",
                      collapsed && "justify-center px-2",
                    )}
                  >
                    <Icone
                      size={18}
                      weight={ativo ? "fill" : "regular"}
                      className={ativo ? "text-deep-foreground" : undefined}
                      aria-hidden
                    />
                    {!collapsed && <span className="truncate">{rotulo}</span>}
                  </Link>
                );
              })}
            </div>
            {grupos.map(desenharGrupo)}
            {/* Agentes de IA, Conexões e Anotações: cabeçalho em negrito, no desenho do título de um
            toggle (azulejo + rótulo), mas que leva direto à página — sem seta e sem abrir. */}
            {[
              temIA || IA_SUSPENSA
                ? {
                    href: "/app/ai",
                    rotulo: t("Agentes de IA"),
                    Icone: Robot,
                    extra: "casos" as const,
                  }
                : null,
              temConexoes
                ? {
                    href: "/app/connections",
                    rotulo: t("Conexões"),
                    Icone: PlugsConnected,
                    extra: "saude" as const,
                  }
                : null,
              financeiro ? { grupo: financeiro } : null,
              {
                href: "/app/anotacoes",
                rotulo: t("Anotações"),
                Icone: Note,
                extra: null,
              },
            ].map((d) => {
              if (!d) return null;
              if ("grupo" in d && d.grupo) return desenharGrupo(d.grupo);
              const { href, rotulo, Icone, extra } = d;
              const ativo = pathname === href || pathname.startsWith(href + "/");
              return (
                <Link
                  key={href}
                  href={href}
                  title={collapsed ? rotulo : undefined}
                  aria-current={ativo ? "page" : undefined}
                  onClick={onNavigate}
                  className={cn(
                    "relative flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-[11px] font-semibold tracking-wider uppercase transition-colors",
                    ativo
                      ? "bg-deep font-bold text-deep-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
                    collapsed && "justify-center px-2",
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      aria-hidden
                      className="grid h-6 w-6 place-items-center rounded-lg bg-accent-soft text-primary"
                    >
                      <Icone size={14} weight="fill" />
                    </span>
                    {!collapsed && <span className="truncate">{rotulo}</span>}
                  </span>
                  {!collapsed && ehEmBreve(href) ? <EmBreveTag texto={t("Em breve")} /> : null}
                  {extra === "casos" && <ContadorDeCasos compacto={collapsed} />}
                  {extra === "saude" && (
                    <ConnectionHealthDot
                      className={cn(collapsed ? "absolute top-1.5 right-1.5" : "ml-auto")}
                    />
                  )}
                </Link>
              );
            })}
          </>
        )}
      </nav>
      <div className="border-t p-2">
        {rodape && !noModoAgencia && (
          <Link
            href={rodape.href}
            title={collapsed ? t(rodape.label) : undefined}
            aria-current={pathname.startsWith(rodape.href) ? "page" : undefined}
            onClick={onNavigate}
            className={cn(
              "relative mb-1 flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition-colors",
              pathname.startsWith(rodape.href)
                ? "bg-deep font-bold text-deep-foreground shadow-sm before:absolute before:top-1/2 before:left-0 before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-full before:bg-accent-200"
                : "font-medium text-foreground hover:bg-surface-elevated",
              collapsed && "justify-center px-2",
            )}
          >
            <Gear size={18} aria-hidden />
            {!collapsed && <span className="truncate">{t(rodape.label)}</span>}
          </Link>
        )}
        <VersionFooter collapsed={collapsed} onNavigate={onNavigate} />
        {showCollapseControl && (
          <button
            type="button"
            onClick={() => startTransition(() => toggleSidebar(collapsed))}
            disabled={isPending}
            className={cn(
              "flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs text-muted-foreground hover:bg-card/70 hover:text-foreground",
              collapsed && "justify-center px-2",
            )}
            aria-label={collapsed ? t("Expandir sidebar") : t("Recolher sidebar")}
          >
            {collapsed ? (
              <CaretDoubleRight size={14} aria-hidden />
            ) : (
              <CaretDoubleLeft size={14} aria-hidden />
            )}
            {!collapsed && <span>{t("Recolher")}</span>}
          </button>
        )}
      </div>
    </>
  );
}

/**
 * O menu do MODO AGÊNCIA — a agência como uma organização própria: cada item é uma tela que mostra
 * TODOS os clientes (ou os escolhidos no seletor da tela). Equipe e clientes é só do super-admin.
 */
function ItensDoModoAgencia({
  collapsed,
  pathname,
  onNavigate,
}: {
  collapsed: boolean;
  pathname: string;
  onNavigate?: () => void;
}) {
  const t = useT();
  const { user } = useAuth();
  const ehSuperAdmin = user.is_platform_admin && !user.support;
  const grupos = gruposDoModoAgencia(ehSuperAdmin);
  return (
    <div className="space-y-3">
      {grupos.map(({ titulo, itens }) => (
        <div key={titulo ?? "topo"} className="space-y-0.5">
          {collapsed || !titulo ? null : (
            <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {t(titulo)}
            </p>
          )}
          {itens.map((item) => {
            const { href, Icone } = item;
            const rotulo = t(item.rotulo);
            const ativo = itemAtivo(item, pathname);
            return (
              <Link
                key={href}
                href={href}
                title={collapsed ? rotulo : undefined}
                aria-current={ativo ? "page" : undefined}
                onClick={onNavigate}
                className={cn(
                  "relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition-colors",
                  ativo
                    ? "bg-deep font-bold text-deep-foreground shadow-sm before:absolute before:top-1/2 before:left-0 before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-full before:bg-accent-200"
                    : "font-medium text-foreground hover:bg-surface-elevated",
                  collapsed && "justify-center px-2",
                )}
              >
                <Icone
                  size={18}
                  weight={ativo ? "fill" : "regular"}
                  className={ativo ? "text-deep-foreground" : undefined}
                  aria-hidden
                />
                {!collapsed && <span className="truncate">{rotulo}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function Sidebar({ collapsed }: { collapsed: boolean }) {
  return (
    <aside
      className={cn(
        // ⚠️ `sticky`, e NUNCA `fixed`.
        //
        // Com `fixed` a barra sai do fluxo: ela não ocupa lugar nenhum na linha,
        // e quem afastava o conteúdo era um `md:ml-16`/`md:ml-60` do lado de lá.
        // Duas medidas para a mesma coisa, em componentes diferentes — e no dia
        // em que discordassem (largura de 60 com margem de 16), a barra passava
        // POR CIMA da lista de conversas, escondendo o começo de cada linha.
        //
        // Foi assim que apareceu numa instalação real: a barra expandida, com as
        // etiquetas legíveis, e a lista atrás dela cortada. Um F5 "consertava",
        // que é a assinatura de servidor e navegador terem pintado estados
        // diferentes — e `AppShell` e `Sidebar` são ambos `"use client"`.
        //
        // `sticky top-0 h-dvh` dá o mesmo efeito visual (a barra não rola com
        // a página) e ela VOLTA a ocupar lugar: sobra para o conteúdo exatamente
        // o que ela não usou, e não há segunda medida para discordar.
        //
        // `h-dvh` e não `h-screen`: `100vh` é a janela com a barra de endereço
        // RECOLHIDA, e o navegador nunca corrige esse valor. No tablet entre 768
        // e 1023px — onde esta barra JÁ aparece, porque a casca a mostra a partir
        // de `md` — a barra media mais que a janela e o fim dela ficava fora do
        // alcance. `dvh` acompanha a barra do navegador aparecendo e sumindo.
        // Princípio 2 de `docs/design-system/screen-flow/07-responsive-strategy.md`.
        //
        // `shrink-0` porque item de flex encolhe por padrão, e uma barra de 60
        // espremida para caber é o mesmo defeito por outro caminho.
        //
        // `duration-base` em vez do `duration-200` literal: 200ms é o mesmo
        // número, mas vindo de `--duration-base`. A Lei de movimento fecha a
        // tabela de durações, e número solto é o que a faz apodrecer.
        "sticky top-0 z-30 flex h-dvh shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-base",
        collapsed ? "w-16" : "w-64",
      )}
    >
      <SidebarContent collapsed={collapsed} />
    </aside>
  );
}
