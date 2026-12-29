import type { NavDestinationId } from "./catalogo";

/**
 * O menu do plano ESSENCIAL: seis portas, sem grupos nem submenu. Os nomes são os de quem tem um
 * pequeno negócio ("Clientes", e não "CRM"). Configurações fica no rodapé, como no Completo.
 *
 * `tambem`: as páginas de dentro que mantêm a porta marcada (a ficha do cliente, o quadro do funil).
 * `foraDaBarra`: no celular fica só em "Mais"; a barra de baixo comporta cinco portas.
 */
export const MENU_DO_ESSENCIAL: ReadonlyArray<{
  href: NavDestinationId;
  rotulo: string;
  tambem?: readonly string[];
  foraDaBarra?: true;
}> = [
  { href: "/app/inicio", rotulo: "Início" },
  { href: "/app/agenda", rotulo: "Agenda" },
  { href: "/app/inbox", rotulo: "Inbox" },
  { href: "/app/clientes", rotulo: "Clientes", tambem: ["/app/contacts", "/app/leads"] },
  { href: "/app/kanban", rotulo: "Kanban", tambem: ["/app/pipelines"] },
  { href: "/app/site", rotulo: "Meu site", foraDaBarra: true },
];

export function portaDoEssencialAtiva(
  porta: (typeof MENU_DO_ESSENCIAL)[number],
  caminho: string,
): boolean {
  return [porta.href, ...(porta.tambem ?? [])].some(
    (raiz) => caminho === raiz || caminho.startsWith(`${raiz}/`),
  );
}
