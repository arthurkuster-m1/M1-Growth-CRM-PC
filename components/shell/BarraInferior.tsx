"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ContadorDaFila } from "@/components/shell/ContadorDaFila";
import { ContadorDeCasos } from "@/components/shell/ContadorDeCasos";
import { GavetaDeNavegacao } from "@/components/shell/MobileSidebar";
import { useAuth } from "@/hooks/auth/AuthProvider";
import { useT } from "@/hooks/i18n/useT";
import { destinosDaInterface } from "@/lib/navigation/interface";
import { MENU_DO_ESSENCIAL, portaDoEssencialAtiva } from "@/lib/navigation/menu-do-essencial";
import { NAV_DESTINATIONS, sidebarGroups, type NavDestination } from "@/lib/navigation/registry";
import { usePecaDoRodape, type PecaDoRodape } from "@/lib/ui/rodape-ocupado";
import { cn } from "@/lib/utils";

/**
 * O que a barra OCUPA no rodapé, para a casca descontar (contrato em
 * `lib/ui/rodape-ocupado.tsx`, issue #1305).
 *
 * `distancia: 0` porque ela encosta na borda de baixo — é barra de abas, não
 * painel flutuante.
 *
 * ─── `altura: 0` é deliberado, e contraria o uso normal do contrato ─────────
 *
 * O contrato pede um PISO em `altura` — a conta do próprio CSS da peça, para a
 * reserva valer antes de o navegador medir a caixa. Para esta peça, piso é
 * defeito.
 *
 * Esta barra existe em toda largura e quem a esconde acima de `md` é CSS
 * (`md:hidden`), não condição de render. Então no laptop ela está no DOM com
 * `display: none` — e `ocupacaoDaPeca` é `distancia + max(altura, medida)`: com
 * `altura: 56`, o `<main>` do desktop perderia 56px de rodapé por uma barra que
 * não está na tela. O Inbox e o quadro do funil, que leem a mesma variável para
 * calcular a própria altura, encolheriam junto.
 *
 * Com zero, quem decide é só a medição: `getBoundingClientRect()` devolve altura
 * 0 para elemento `display: none`, e o hook só grava medida maior que zero — no
 * desktop a reserva fica em 0 e nada encolhe; no celular ela passa a valer o que
 * a barra mede de verdade, incluindo a área segura do iOS, que nenhuma constante
 * aqui saberia prever.
 *
 * O custo é um quadro: na primeira pintura do celular a reserva ainda é 0, e o
 * `ResizeObserver` a corrige em seguida. Trocado por reservar espaço errado em
 * toda tela grande, é barato.
 */
export const BARRA_INFERIOR: PecaDoRodape = {
  dono: "components/shell/BarraInferior.tsx",
  distancia: 0,
  altura: 0,
};

/**
 * A ordem de preferência das abas — e por que ela é uma lista, não um filtro.
 *
 * Barra de abas de celular cabe quatro destinos mais o "Mais". Quais quatro não
 * é derivável do catálogo: `sidebar: true` marca 21 destinos como "uso diário",
 * o que é verdade no laptop e não resolve a escolha aqui. Então a preferência é
 * declarada, e o primeiro que a organização PUDER ver ganha a vaga.
 *
 * A ordem é a escolhida pelo dono (26/10/2026): Inbox, Agenda, CRM e Tarefas. A lista tem
 * sobra depois dessas quatro porque toda uma dessas portas pode estar fechada — o plano da
 * empresa pode não incluir uma área, a organização pode não ter ligado a Agenda —, e uma barra
 * com um buraco no meio é pior que uma barra com outra aba. Funis, Dashboards e Contatos
 * entram nessa ordem como reserva.
 */
const PREFERIDAS = [
  "/app/inbox",
  "/app/agenda",
  "/app/clientes",
  "/app/tarefas",
  // Reservas, só entram se uma das quatro de cima estiver fechada para a organização.
  "/app/kanban",
  "/app/marketing/dashboards",
  "/app/contacts",
] as const;

const VAGAS = 4;

/**
 * Barra de abas do rodapé no celular.
 *
 * ─── Por que ela existe ─────────────────────────────────────────────────────
 *
 * Até aqui a única navegação do celular era o hambúrguer: dois toques e uma
 * gaveta por cima da tela para trocar de seção. É o padrão de site. Barra de
 * abas fixa é o padrão de app — um toque, destino sempre visível, e a pessoa
 * sabe onde está sem abrir nada. É a mudança que mais aproxima o produto de
 * parecer nativo no celular.
 *
 * ─── O que ela NÃO decide ───────────────────────────────────────────────────
 *
 * Nada sobre permissão. As abas saem de `sidebarGroups()`, a MESMA função que
 * desenha o sidebar e a gaveta, com os mesmos argumentos — papel, módulos
 * ligados, capacidades da organização e áreas do plano. Uma porta que o sidebar
 * não mostraria não aparece aqui, e não há uma segunda régua para divergir.
 *
 * `areas_disponiveis` vai CRU, sem `?? []`, pelo mesmo motivo documentado no
 * `SidebarContent`: ausente quer dizer "não filtra por área", e um `?? []`
 * esconderia Análise e Agente de IA de uma vez.
 */
export function BarraInferior() {
  const t = useT();
  const pathname = usePathname();
  const { user, activeOrg } = useAuth();
  const ancora = usePecaDoRodape(BARRA_INFERIOR);

  const argumentos = [
    user.is_platform_admin && !user.support,
    activeOrg?.role ?? null,
    activeOrg?.interface_settings,
    activeOrg?.modulos_ligados ?? [],
    activeOrg?.capacidades_ligadas ?? [],
  ] as const;
  const visiveis = new Map<string, NavDestination>();
  // Tudo o que a organização PODE ver (mesma régua do sidebar), e não só o que está no sidebar:
  // Tarefas é porta do grupo Atendimento sem ser item do sidebar.
  const permitidos = new Set(
    destinosDaInterface(
      argumentos[2],
      argumentos[0],
      argumentos[1],
      argumentos[3],
      argumentos[4],
    ).map((d) => d.href),
  );
  for (const d of NAV_DESTINATIONS) if (permitidos.has(d.href)) visiveis.set(d.href, d);
  for (const { items } of sidebarGroups(...argumentos)) {
    for (const item of items) visiveis.set(item.href, item);
  }

  // No plano Essencial a barra é o menu dele, com os nomes dele (o que não cabe fica em "Mais").
  const abas =
    activeOrg?.plano === "essencial"
      ? MENU_DO_ESSENCIAL.flatMap((porta) => {
          const d = porta.foraDaBarra ? undefined : visiveis.get(porta.href);
          return d
            ? [{ ...d, label: porta.rotulo, aqui: portaDoEssencialAtiva(porta, pathname ?? "") }]
            : [];
        })
      : PREFERIDAS.map((href) => visiveis.get(href))
          .filter((d): d is NavDestination => d !== undefined)
          .slice(0, VAGAS)
          .map((d) => ({
            ...d,
            aqui: pathname === d.href || pathname.startsWith(`${d.href}/`),
          }));

  // Sem nenhuma aba não há barra: um rodapé com só o "Mais" ocuparia altura da
  // tela para repetir o hambúrguer que já está na barra de cima. Acontece com
  // papel `viewer` numa instalação com quase tudo desligado.
  if (abas.length === 0) return null;

  return (
    <nav
      ref={ancora}
      aria-label={t("Navegação rápida")}
      // Âncora de medição para `tests/e2e/celular-cabe-na-tela.spec.ts`, no
      // padrão `data-*` que o quadro do funil já usa (`data-quadro-do-funil`,
      // `data-etapa-do-quadro`). Procurar a barra pelo `aria-label` quebraria a
      // spec no espanhol, que é idioma de produção aqui.
      data-barra-inferior
      // A distância até o fundo vem do contrato, não de um `bottom-0` escrito
      // aqui: é o mesmo número que a casca desconta (issue #1305).
      style={{ bottom: BARRA_INFERIOR.distancia }}
      /*
        `pb-[env(safe-area-inset-bottom)]`: a barra encosta na borda de baixo, e
        no iOS em tela cheia os últimos ~34px dali são do indicador de home. Sem
        esta linha os rótulos ficariam por baixo dele — e é esta barra, de todas
        as peças do produto, a que mais obviamente precisa disso, porque ela
        mora exatamente onde o indicador mora.

        `md:hidden` é o mesmo corte que a casca usa para trocar o sidebar pela
        gaveta (`hidden md:block` no `AppShell`): acima de 768px a barra lateral
        já está na tela e uma segunda navegação seria redundante.
      */
      className="ds-surge fixed inset-x-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur md:hidden"
    >
      <ul className="flex items-stretch justify-around py-1">
        {abas.map((aba) => {
          const Icone = aba.icon;
          // `startsWith` e não igualdade: em `/app/inbox/[id]` a aba Inbox
          // continua sendo onde a pessoa está. A igualdade deixaria a barra
          // inteira apagada justamente na tela de conversa, que é onde se passa
          // mais tempo no celular.
          const aqui = aba.aqui;
          return (
            <li key={aba.href} className="flex min-w-0 flex-1">
              <Link
                href={aba.href}
                aria-current={aqui ? "page" : undefined}
                className={cn(
                  "relative flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1",
                  "transition-[color,background-color] duration-fast",
                  aqui ? "text-accent" : "text-muted-foreground",
                )}
              >
                {/* O contador mora no ícone, e não na aba: solto no canto da aba, o ponto parecia
                    pertencer à aba vizinha. */}
                <span className="relative -m-1 p-1">
                  <Icone size={22} weight={aqui ? "fill" : "regular"} aria-hidden />
                  {aba.contador === "fila" && <ContadorDaFila compacto />}
                  {aba.contador === "casos" && <ContadorDeCasos compacto />}
                </span>
                <span className="w-full truncate text-center text-[10px] leading-tight">
                  {t(aba.label)}
                </span>
                {/*
                  `compacto` desenha o contador como um PONTO de 8px absoluto, em
                  vez do número ao lado do rótulo. Numa aba de ~70px o número não
                  caberia junto do texto, e o ponto é o que um app nativo mostra:
                  "tem coisa aqui", sem pedir leitura. O rótulo acessível com a
                  contagem exata continua no `aria-label` do próprio contador.
                */}
              </Link>
            </li>
          );
        })}
        {/*
          A quinta vaga é a gaveta com o inventário completo. O botão dela mora
          dentro da própria `GavetaDeNavegacao`, e não aqui: o gate
          `tests/unit/controle-decorativo.test.ts` só aceita botão sem `onClick`
          quando ele está IMEDIATAMENTE dentro de um gatilho `asChild` — e ele
          mede isso pelas duas linhas anteriores. Passar o botão por prop daqui
          o faria acusar um botão correto. O porquê está em `MobileSidebar.tsx`.
        */}
        <li className="flex min-w-0 flex-1">
          <GavetaDeNavegacao comoAba />
        </li>
      </ul>
    </nav>
  );
}
