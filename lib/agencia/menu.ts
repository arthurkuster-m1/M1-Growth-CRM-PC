import { ITENS_DE_CONFIGURACAO, ROTA_DAS_CONFIGURACOES } from "@/lib/admin/configuracoes";
import {
  Buildings,
  CalendarBlank,
  ChartLineUp,
  Gauge,
  Gear,
  House,
  ListChecks,
  Megaphone,
  Note,
  PencilSimple,
  Target,
  UserCircle,
  Users,
} from "@/lib/ui/icons";
import type { Icon as PhosphorIcon } from "@phosphor-icons/react";

/**
 * O MENU DO MODO AGÊNCIA — uma lista só, usada pelo menu do app (`components/shell/Sidebar.tsx`)
 * e pelo do painel de plataforma (`components/admin/AdminSidebar.tsx`). O Modo agência É a visão
 * multi-empresa: as telas que mostram todos os clientes e, para o super-admin, a gestão das
 * empresas e das configurações da instalação.
 */
export interface ItemDoMenuDaAgencia {
  href: string;
  /** Texto em português; quem renderiza passa por `t()`. */
  rotulo: string;
  Icone: PhosphorIcon;
  /** Rotas que também acendem este item (ex.: as telas de Configurações). */
  tambemAtivoEm?: string[];
  /** Só acende na própria página, e não nas de dentro (o Início é o prefixo de todas as outras). */
  exato?: boolean;
}

/** O item solto do alto do menu: o dia da agência, com as tarefas de todos os clientes. */
export function itensDoTopo(): ItemDoMenuDaAgencia[] {
  return [{ href: "/app/agencia", rotulo: "Início", Icone: House, exato: true }];
}

/** "Operações": o trabalho com os clientes, na ordem do menu. */
export function itensDaAgencia(ehSuperAdmin: boolean): ItemDoMenuDaAgencia[] {
  return [
    { href: "/app/agencia/tarefas", rotulo: "Tarefas", Icone: ListChecks },
    { href: "/app/agencia/cronograma", rotulo: "Cronogramas", Icone: CalendarBlank },
    { href: "/app/agencia/campanhas", rotulo: "Campanhas", Icone: Megaphone },
    { href: "/app/agencia/conteudo", rotulo: "Conteúdo", Icone: PencilSimple },
    { href: "/app/agencia/dashboards", rotulo: "Dashboards", Icone: ChartLineUp },
    { href: "/app/agencia/placar", rotulo: "Placar", Icone: Target },
    ...(ehSuperAdmin ? [{ href: "/app/agencia/equipe", rotulo: "Equipe", Icone: Users }] : []),
  ];
}

/** "Plataforma": só o super-admin — o painel da instalação, empresas, pessoas e configurações da instalação. */
export function itensDaPlataforma(): ItemDoMenuDaAgencia[] {
  return [
    { href: "/admin/dashboard", rotulo: "Painel geral", Icone: Gauge },
    { href: "/admin/tenants", rotulo: "Empresas", Icone: Buildings },
    { href: "/admin/users", rotulo: "Usuários", Icone: UserCircle },
    {
      href: ROTA_DAS_CONFIGURACOES,
      rotulo: "Configurações",
      Icone: Gear,
      tambemAtivoEm: ITENS_DE_CONFIGURACAO.map((i) => i.href),
    },
  ];
}

/** "Anotações": o bloco de notas da agência, no fim do menu (abaixo de Configurações). */
export function itensDeAnotacoes(): ItemDoMenuDaAgencia[] {
  return [{ href: "/app/agencia/anotacoes", rotulo: "Anotações", Icone: Note }];
}

/** O menu inteiro do Modo agência: [título (ou null), itens], na ordem em que aparece. */
export function gruposDoModoAgencia(
  ehSuperAdmin: boolean,
): Array<{ titulo: string | null; itens: ItemDoMenuDaAgencia[] }> {
  return [
    { titulo: null, itens: itensDoTopo() },
    { titulo: "Operações", itens: itensDaAgencia(ehSuperAdmin) },
    ...(ehSuperAdmin ? [{ titulo: "Plataforma", itens: itensDaPlataforma() }] : []),
    { titulo: null, itens: itensDeAnotacoes() },
  ].filter((g) => g.itens.length > 0);
}

export function itemAtivo(item: ItemDoMenuDaAgencia, pathname: string): boolean {
  if (item.exato) return pathname === item.href;
  return [item.href, ...(item.tambemAtivoEm ?? [])].some(
    (h) => pathname === h || pathname.startsWith(h + "/"),
  );
}

/**
 * "Estou no Modo agência?": as telas da agência (`/app/agencia/*`) e o painel de plataforma
 * (`/admin/*`) são UMA visão só, com o mesmo menu e a mesma barra de cima.
 */
export function ehModoAgencia(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return ["/app/agencia", "/admin"].some(
    (raiz) => pathname === raiz || pathname.startsWith(raiz + "/"),
  );
}

/** Para onde "Modo agência" leva: o Início da agência, para todo mundo. */
export const ENTRADA_DO_MODO_AGENCIA = "/app/agencia";
