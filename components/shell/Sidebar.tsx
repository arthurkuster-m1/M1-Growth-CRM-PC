"use client";
import { ehModoAgencia, gruposDoModoAgencia, itemAtivo } from "@/lib/agencia/menu";
import { EmBreveTag } from "@/components/ui/EmBreveTag";
import { ehEmBreve } from "@/lib/navigation/em-breve";
import { IA_SUSPENSA } from "@/lib/navigation/suspensao";
import type { Icon as IconeDoApp } from "@phosphor-icons/react";
import Link from "next/link";
import { useT } from "@/hooks/i18n/useT";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  Buildings,
  CaretDoubleLeft,
  CaretLeft,
  CaretRight,
  CurrencyDollar,
  FlowArrow,
  Gear,
  Handshake,
  House,
  Inbox,
  Kanban,
  ListChecks,
  Megaphone,
  Note,
  PencilSimple,
  PlugsConnected,
  Robot,
  Signpost,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/auth/AuthProvider";
import { ConnectionHealthDot } from "@/components/connections/ConnectionHealthDot";
import { ContadorDeCasos } from "@/components/shell/ContadorDeCasos";
import { ContadorDaFila } from "@/components/shell/ContadorDaFila";
import { UserMenu } from "@/components/shell/UserMenu";
import { VersionFooter } from "@/components/shell/VersionFooter";
import { LogotipoDoProduto, SimboloDoProduto } from "@/components/branding/MarcaDoProduto";
import { marcaEhADoProduto } from "@/lib/branding";
import { useMarcaDaInstalacao } from "@/lib/branding/contexto";
import { MENU_DO_ESSENCIAL, portaDoEssencialAtiva } from "@/lib/navigation/menu-do-essencial";
import { MENU_DAS_FINANCAS, RAIZ_DAS_FINANCAS } from "@/lib/navigation/menu-das-financas";
import { GRUPO_NO_RODAPE, searchable, sidebarGroups } from "@/lib/navigation/registry";

/** O ícone de cada grupo no menu principal. */
const ICONE_DO_GRUPO: Record<string, IconeDoApp> = {
  marketing: Megaphone,
  atendimento: Inbox,
  crm: Kanban,
  vendas: Handshake,
  ia: Robot,
  canais: PlugsConnected,
  organizacao: Buildings,
  financeiro: CurrencyDollar,
  conteudo: PencilSimple,
};

/** A Visão geral das Finanças é a raiz das outras telas: só fica marcada nela mesma. */
const itemEstaAtivo = (href: string, pathname: string) =>
  pathname === href || (href !== RAIZ_DAS_FINANCAS && pathname.startsWith(href + "/"));

const naRota = (href: string, pathname: string) =>
  pathname === href || pathname.startsWith(href + "/");

/** A linha do menu: uma só, para página, grupo e submenu (44px de altura, para o toque). */
function classeDaLinha(ativo: boolean, soIcone: boolean) {
  return cn(
    "relative flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-semibold transition-colors",
    ativo ? "bg-accent-soft text-primary" : "text-foreground hover:bg-surface-elevated",
    soIcone && "justify-center px-0",
  );
}

function ItemDoMenu({
  href,
  rotulo,
  Icone,
  ativo,
  soIcone = false,
  aoClicar,
  children,
}: {
  href: string;
  rotulo: string;
  Icone: IconeDoApp;
  ativo: boolean;
  soIcone?: boolean;
  aoClicar?: () => void;
  /** O que vem depois do nome: contador, bolinha de conexão. */
  children?: ReactNode;
}) {
  const t = useT();
  return (
    <Link
      href={href}
      title={soIcone ? rotulo : undefined}
      aria-label={soIcone ? rotulo : undefined}
      aria-current={ativo ? "page" : undefined}
      onClick={aoClicar}
      // Na faixa de ícones o fundo é só do grupo aberto; a página atual fica com o ícone cheio.
      className={classeDaLinha(ativo && !soIcone, soIcone)}
    >
      <Icone
        size={20}
        weight={ativo ? "fill" : "regular"}
        className={cn("shrink-0", ativo && "text-primary")}
        aria-hidden
      />
      {!soIcone && <span className="min-w-0 truncate">{rotulo}</span>}
      {!soIcone && ehEmBreve(href) ? (
        <EmBreveTag texto={t("Em breve")} className="ml-auto" />
      ) : null}
      {children}
    </Link>
  );
}

/** O avatar com a inicial, para quem não tem logo (ou tem um largo demais para a faixa de ícones). */
function InicialDaMarca({ nome }: { nome: string }) {
  return (
    <span
      aria-hidden
      className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary text-sm font-bold text-primary-foreground shadow-sm"
    >
      {/* Spread e não `[0]`: nome começando com emoji ou acento composto quebraria no meio do code
          point. A inicial acompanha o nome que a barra mostra, senão recolher trocaria a marca. */}
      {[...nome][0]?.toUpperCase() ?? "?"}
    </span>
  );
}

function BotaoRecolher({ aoRecolher }: { aoRecolher: () => void }) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={aoRecolher}
      title={t("Recolher o menu")}
      aria-label={t("Recolher o menu")}
      className="ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground"
    >
      <CaretDoubleLeft size={16} aria-hidden />
    </button>
  );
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
  soIcone,
}: {
  logo: string | null;
  logoEscuro: string | null;
  nome: string;
  /** Na faixa de ícones só cabe o símbolo; um logotipo largo dá lugar à inicial. */
  soIcone: boolean;
}) {
  const [simbolo, setSimbolo] = useState(false);
  const medir = (img: HTMLImageElement | null) => {
    if (!img || img.naturalHeight === 0) return;
    setSimbolo(img.naturalWidth / img.naturalHeight <= 1.4);
  };
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {soIcone && !simbolo ? <InicialDaMarca nome={nome} /> : null}
      {/* Sem arte própria para o escuro, preserva a proteção de contraste. */}
      <div
        className={cn(
          "shrink-0 rounded-md",
          !logoEscuro &&
            (soIcone
              ? "dark:bg-white dark:p-0.5 dark:shadow-sm"
              : "dark:bg-white dark:px-2 dark:py-1 dark:shadow-sm"),
          soIcone && !simbolo && "sr-only",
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
      {logo && simbolo && !soIcone ? (
        <span className="min-w-0 truncate text-base font-semibold tracking-tight">{nome}</span>
      ) : null}
    </div>
  );
}

/**
 * O MENU, em dois níveis (pedido do dono, 28/12/2026: "tá muita informação").
 *
 * O principal tem só as portas: páginas soltas e grupos. Clicar num grupo encolhe o principal a uma
 * faixa de ícones e abre AO LADO o submenu, só com as páginas daquele grupo; "voltar" (a seta do
 * submenu, o logo, o ícone do próprio grupo ou o espaço vazio da faixa) devolve o menu inteiro.
 * Os dois juntos ocupam a largura do menu aberto: abrir um grupo não empurra o conteúdo da tela.
 *
 * Quem vê o quê não se decide aqui: `sidebarGroups()` (lib/navigation/registry.ts) resolve.
 */
export function SidebarContent({
  aoRecolher,
  onNavigate,
  comecaNoMenu = false,
}: {
  /** Sem ele não há botão de recolher (a gaveta do celular). */
  aoRecolher?: () => void;
  onNavigate?: () => void;
  /** Abre no menu inteiro mesmo numa página de grupo: a gaveta do celular é o inventário. */
  comecaNoMenu?: boolean;
}) {
  const t = useT();
  const pathname = usePathname();
  // MODO AGÊNCIA: é uma "organização" própria — dentro dela o menu é o da agência, não o de uma empresa.
  const noModoAgencia = ehModoAgencia(pathname);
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
  // O CRM não é mais um grupo: a página CRM (Clientes) vem solta, logo abaixo de Início,
  // e o que sobrou do grupo só é alcançado pelo ⌘K.
  // Três grupos com submenu: Marketing (sem Automações), Atendimento (Inbox, Agenda e CRM) e
  // Produção de conteúdo.
  // Os demais destinos — Automações, Agentes de IA, Conexões e Anotações — levam direto à página, sem
  // submenu (a mesma linha dos grupos, sem a seta).
  // O plano Essencial tem menu próprio: seis portas soltas, sem grupo nem submenu.
  const essencial = activeOrg?.plano === "essencial";
  const itemDe = (href: string) => todos.flatMap(({ items }) => items).find((i) => i.href === href);
  const marketing = todos.find((g) => g.group.id === "marketing");
  const itensDeAtendimento = ["/app/inbox", "/app/agenda", "/app/clientes"]
    .map(itemDe)
    .filter((i): i is NonNullable<typeof i> => Boolean(i));
  const vendas = todos.find((g) => g.group.id === "vendas");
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
    ...(vendas ? [vendas] : []),
    ...(conteudo ? [conteudo] : []),
  ];
  // Financeiro: um grupo com as telas das Finanças, na ordem do app da família. Fica depois de Conexões
  // (é desenhado lá embaixo), mas abre o submenu como os outros grupos.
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
  const todosOsGrupos = essencial ? [] : financeiro ? [...grupos, financeiro] : grupos;
  // Conexões é a última porta solta do menu (abaixo dos grupos); Webhooks vive dentro dela.
  const temConexoes = todos.some(({ items }) => items.some((i) => i.href === "/app/connections"));
  const temIA = todos.some((g) => g.group.id === "ia");
  const rodape = todos.find((g) => g.group.id === GRUPO_NO_RODAPE)?.group.hub;

  const grupoAtivo =
    todosOsGrupos.find(({ items }) => items.some((item) => itemEstaAtivo(item.href, pathname)))
      ?.group.id ?? null;
  const [submenu, setSubmenu] = useState<string | null>(comecaNoMenu ? null : grupoAtivo);
  // Navegou: entrar noutro grupo abre o submenu dele; ir para uma página sem grupo devolve o menu
  // inteiro. Dentro do mesmo grupo nada muda (quem voltou ao menu inteiro continua nele).
  // Ajuste durante a renderização (padrão do React para "reagir a algo que mudou"), e não um
  // efeito: o efeito pintaria um quadro com o menu errado.
  const [visto, setVisto] = useState({ pathname, grupoAtivo });
  if (visto.pathname !== pathname || visto.grupoAtivo !== grupoAtivo) {
    setVisto({ pathname, grupoAtivo });
    if (grupoAtivo === null || grupoAtivo !== visto.grupoAtivo) setSubmenu(grupoAtivo);
  }
  const aberto = noModoAgencia
    ? null
    : (todosOsGrupos.find(({ group }) => group.id === submenu) ?? null);
  const soIcone = aberto !== null;
  const voltar = () => setSubmenu(null);
  // Página solta: o submenu fecha já no clique, sem esperar a página nova chegar.
  const irDireto = () => {
    voltar();
    onNavigate?.();
  };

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

  const desenhoDaMarca =
    logo || logoEscuro ? (
      <LogoDaMarca
        logo={logo || null}
        logoEscuro={logoEscuro ?? null}
        nome={nome}
        soIcone={soIcone}
      />
    ) : marcaDoProduto ? (
      // O desenho do produto, inline (ver `components/branding/MarcaDoProduto.tsx`).
      soIcone ? (
        <SimboloDoProduto nome={nome} className="h-8 w-8" />
      ) : (
        <LogotipoDoProduto nome={nome} className="h-8 w-auto" />
      )
    ) : (
      <div className="flex min-w-0 items-center gap-3">
        <InicialDaMarca nome={nome} />
        {soIcone ? (
          <span className="sr-only">{nome}</span>
        ) : (
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-base font-semibold tracking-tight">{nome}</span>
            {activeOrg?.name && activeOrg.name !== nome ? (
              <span className="block truncate text-xs text-muted-foreground">{activeOrg.name}</span>
            ) : null}
          </span>
        )}
      </div>
    );

  const desenharGrupo = ({ group, items }: (typeof todosOsGrupos)[number]) => {
    const Icone = ICONE_DO_GRUPO[group.id] ?? Kanban;
    const esteAberto = submenu === group.id;
    const ativo = soIcone ? esteAberto : grupoAtivo === group.id;
    const rotulo = t(group.label);
    return (
      <li key={group.id}>
        <button
          type="button"
          onClick={() => setSubmenu(esteAberto ? null : group.id)}
          aria-expanded={esteAberto}
          title={soIcone ? rotulo : undefined}
          aria-label={soIcone ? rotulo : undefined}
          className={classeDaLinha(ativo, soIcone)}
        >
          <Icone size={20} weight={ativo ? "fill" : "regular"} className="shrink-0" aria-hidden />
          {!soIcone && <span className="min-w-0 flex-1 truncate">{rotulo}</span>}
          {/* Quem espera na fila aparece já na porta do grupo: o Inbox está um clique adentro. */}
          {items.some((i) => i.contador === "fila") && !esteAberto ? (
            <ContadorDaFila compacto={soIcone} />
          ) : null}
          {!soIcone && (
            <CaretRight size={14} className="shrink-0 text-muted-foreground" aria-hidden />
          )}
        </button>
      </li>
    );
  };

  const paginaSolta = (href: string, rotulo: string, Icone: IconeDoApp, extra?: ReactNode) => (
    <li key={href}>
      <ItemDoMenu
        href={href}
        rotulo={rotulo}
        Icone={Icone}
        ativo={naRota(href, pathname)}
        soIcone={soIcone}
        aoClicar={irDireto}
      >
        {extra}
      </ItemDoMenu>
    </li>
  );

  return (
    <div className="flex min-h-0 flex-1">
      <div
        className={cn(
          "flex min-h-0 shrink-0 flex-col transition-[width] duration-base",
          soIcone ? "w-14 border-r border-border" : "w-full",
        )}
      >
        <div
          className={cn(
            "flex h-16 shrink-0 items-center",
            soIcone ? "justify-center" : "pr-2 pl-5",
          )}
        >
          {soIcone ? (
            <button
              type="button"
              onClick={voltar}
              title={t("Voltar ao menu")}
              aria-label={t("Voltar ao menu")}
              className="grid min-h-11 w-full place-items-center overflow-hidden"
            >
              {desenhoDaMarca}
            </button>
          ) : (
            desenhoDaMarca
          )}
          {!soIcone && aoRecolher ? <BotaoRecolher aoRecolher={aoRecolher} /> : null}
        </div>
        <nav
          className={cn(
            "flex min-h-0 flex-1 flex-col overflow-y-auto py-2",
            soIcone ? "px-1.5" : "px-2",
          )}
          aria-label={t("Navegação principal")}
        >
          {noModoAgencia ? (
            <ItensDoModoAgencia pathname={pathname} onNavigate={onNavigate} />
          ) : essencial ? (
            <ItensDoEssencial pathname={pathname} onNavigate={onNavigate} />
          ) : (
            <>
              {/* As portas também estão no catálogo (⌘K e teste de completude); aqui só são desenhadas. */}
              <ul className="space-y-0.5">
                {paginaSolta("/app/inicio", t("Início"), House)}
                {/* O Guia é só de gerente para cima: o filtro de papel vem do catálogo. */}
                {itemDe("/app/guia") ? paginaSolta("/app/guia", t("Guia"), Signpost) : null}
                {paginaSolta("/app/tarefas", t("Tarefas"), ListChecks)}
                {grupos.map(desenharGrupo)}
                {itemDe("/app/automacoes")
                  ? paginaSolta("/app/automacoes", t("Automações"), FlowArrow)
                  : null}
                {temIA || IA_SUSPENSA
                  ? paginaSolta(
                      "/app/ai",
                      t("Agentes de IA"),
                      Robot,
                      <ContadorDeCasos compacto={soIcone} />,
                    )
                  : null}
                {temConexoes
                  ? paginaSolta(
                      "/app/connections",
                      t("Conexões"),
                      PlugsConnected,
                      <ConnectionHealthDot
                        className={soIcone ? "absolute top-1.5 right-1.5" : "ml-auto"}
                      />,
                    )
                  : null}
                {financeiro ? desenharGrupo(financeiro) : null}
                {paginaSolta("/app/anotacoes", t("Anotações"), Note)}
              </ul>
              {soIcone ? (
                // O espaço vazio da faixa também volta. Fora do teclado: a seta do submenu já o serve.
                <button
                  type="button"
                  onClick={voltar}
                  aria-hidden
                  tabIndex={-1}
                  className="min-h-0 w-full flex-1 cursor-pointer"
                />
              ) : null}
            </>
          )}
        </nav>
        <div className={cn("border-t border-border py-2", soIcone ? "px-1.5" : "px-2")}>
          <UserMenu soIcone={soIcone} onNavigate={onNavigate} />
          {rodape && !noModoAgencia ? (
            <ItemDoMenu
              href={rodape.href}
              rotulo={t(rodape.label)}
              Icone={Gear}
              ativo={pathname.startsWith(rodape.href)}
              soIcone={soIcone}
              aoClicar={irDireto}
            />
          ) : null}
          <VersionFooter collapsed={soIcone} onNavigate={onNavigate} />
        </div>
      </div>

      {aberto ? (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {/* Sem o botão de recolher é a gaveta do celular: o canto é do X que a fecha. */}
          <div
            className={cn(
              "flex h-16 shrink-0 items-center gap-1 pl-2",
              aoRecolher ? "pr-2" : "pr-12",
            )}
          >
            <h2 className="min-w-0">
              <button
                type="button"
                onClick={voltar}
                title={t("Voltar ao menu")}
                className="flex min-h-11 w-full items-center gap-2 rounded-xl px-2 text-left text-base leading-tight font-bold hover:bg-surface-elevated"
              >
                <CaretLeft size={16} className="shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0">{t(aberto.group.label)}</span>
                <span className="sr-only">{t("(voltar ao menu)")}</span>
              </button>
            </h2>
            {aoRecolher ? <BotaoRecolher aoRecolher={aoRecolher} /> : null}
          </div>
          <nav
            className="min-h-0 flex-1 overflow-y-auto px-2 py-2"
            aria-label={t(aberto.group.label)}
          >
            <ul className="space-y-0.5">
              {aberto.items.map((item) => (
                <li key={item.href}>
                  <ItemDoMenu
                    href={item.href}
                    rotulo={t(item.label)}
                    Icone={item.icon}
                    ativo={itemEstaAtivo(item.href, pathname)}
                    aoClicar={onNavigate}
                  >
                    {item.healthDot ? <ConnectionHealthDot className="ml-auto" /> : null}
                    {item.contador === "casos" ? <ContadorDeCasos compacto={false} /> : null}
                    {item.contador === "fila" ? <ContadorDaFila compacto={false} /> : null}
                  </ItemDoMenu>
                </li>
              ))}
              {aberto.group.hub ? (
                <li>
                  <ItemDoMenu
                    href={aberto.group.hub.href}
                    rotulo={t(aberto.group.hub.label)}
                    Icone={ArrowRight}
                    ativo={pathname === aberto.group.hub.href}
                    aoClicar={onNavigate}
                  />
                </li>
              ) : null}
            </ul>
          </nav>
        </div>
      ) : null}
    </div>
  );
}

/** O menu do plano Essencial (`lib/navigation/menu-do-essencial.ts`), dentro do que a pessoa vê. */
function ItensDoEssencial({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const t = useT();
  const { user, activeOrg } = useAuth();
  const visiveis = new Map(
    searchable(
      user.is_platform_admin && !user.support,
      activeOrg?.role ?? null,
      activeOrg?.interface_settings,
    ).map((d) => [d.href as string, d]),
  );
  return (
    <ul className="space-y-0.5" data-testid="menu-do-essencial">
      {MENU_DO_ESSENCIAL.map((porta) => {
        const destino = visiveis.get(porta.href);
        if (!destino) return null;
        return (
          <li key={porta.href}>
            <ItemDoMenu
              href={porta.href}
              rotulo={t(porta.rotulo)}
              Icone={destino.icon}
              ativo={portaDoEssencialAtiva(porta, pathname)}
              aoClicar={onNavigate}
            >
              {destino.contador === "fila" ? <ContadorDaFila compacto={false} /> : null}
            </ItemDoMenu>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * O menu do MODO AGÊNCIA — a agência como uma organização própria: cada item é uma tela que mostra
 * TODOS os clientes (ou os escolhidos no seletor da tela). Equipe e clientes é só do super-admin.
 */
function ItensDoModoAgencia({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  const t = useT();
  const { user } = useAuth();
  const ehSuperAdmin = user.is_platform_admin && !user.support;
  return (
    <div className="space-y-3">
      {gruposDoModoAgencia(ehSuperAdmin).map(({ titulo, itens }) => (
        <div key={titulo ?? itens[0]!.href} className="space-y-0.5">
          {titulo ? (
            <p className="px-3 pb-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {t(titulo)}
            </p>
          ) : null}
          {itens.map((item) => (
            <ItemDoMenu
              key={item.href}
              href={item.href}
              rotulo={t(item.rotulo)}
              Icone={item.Icone}
              ativo={itemAtivo(item, pathname)}
              aoClicar={onNavigate}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** O menu do computador. Recolhido, some por completo: quem reabre é o botão da barra de cima. */
export function Sidebar({
  collapsed,
  aoRecolher,
}: {
  collapsed: boolean;
  aoRecolher?: () => void;
}) {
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
        "sticky top-0 z-30 h-dvh shrink-0 overflow-hidden bg-surface transition-[width,visibility] duration-base",
        collapsed ? "invisible w-0" : "w-64 border-r border-border",
      )}
    >
      {/* Largura própria: enquanto a barra encolhe, o conteúdo não se espreme. */}
      <div className="flex h-full w-64 flex-col">
        <SidebarContent aoRecolher={aoRecolher} />
      </div>
    </aside>
  );
}
