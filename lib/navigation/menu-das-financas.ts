import {
  CalendarBlank,
  CalendarDots,
  ChartLineUp,
  CreditCard,
  GearSix,
  ListBullets,
  PlusCircle,
  UsersThree,
} from "@/lib/ui/icons";

/** A Visão geral: a raiz das telas das Finanças. */
export const RAIZ_DAS_FINANCAS = "/app/financas";

/**
 * As telas das Finanças no menu lateral (o toggle "Financeiro"), na ordem e com os ícones do app Família
 * Kuster, de onde a ferramenta veio. Quem pode ver é decidido pelo catálogo (`minRole` da raiz).
 */
export const MENU_DAS_FINANCAS = [
  { href: RAIZ_DAS_FINANCAS, label: "Visão geral", icon: ChartLineUp },
  { href: "/app/financas/mes", label: "Mês", icon: CalendarBlank },
  { href: "/app/financas/ano", label: "Ano", icon: CalendarDots },
  { href: "/app/financas/clientes", label: "Clientes", icon: UsersThree },
  { href: "/app/financas/faturas", label: "Faturas", icon: CreditCard },
  { href: "/app/financas/lancamentos", label: "Lançamentos", icon: ListBullets },
  { href: "/app/financas/configuracoes", label: "Configurações", icon: GearSix },
  { href: "/app/financas/lancar", label: "Lançar", icon: PlusCircle },
];
