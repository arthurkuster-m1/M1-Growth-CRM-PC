/**
 * O menu lateral em dois níveis. O que estes testes protegem:
 *
 *  - o menu principal tem só as portas (páginas soltas e grupos), na ordem combinada;
 *  - clicar num grupo encolhe o principal a uma faixa de ícones e abre o submenu dele, só com as
 *    páginas daquele grupo; voltar devolve o menu inteiro;
 *  - a permissão não deixa grupo vazio nem mostra página que o papel não vê;
 *  - o perfil e as Configurações ficam no pé, e o botão de recolher no alto.
 *
 * A regra de quem-vê-o-quê é do registro e está coberta em `navegacao-registry.test.ts`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Estes testes cobrem o menu COM a área de IA ligada; a suspensão tem teste próprio (lib/navigation/suspensao.test.ts).
vi.hoisted(() => {
  process.env.M1_IA_SUSPENSA = "false";
});
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

import { Sidebar, SidebarContent } from "@/components/shell/Sidebar";
import type { ActiveOrg, AuthUser } from "@/lib/auth/types";

const authRef: { user: Pick<AuthUser, "is_platform_admin">; activeOrg: ActiveOrg | null } = {
  user: { is_platform_admin: false },
  activeOrg: null,
};
const rota = { atual: "/app/inicio" };

vi.mock("@/hooks/auth/AuthProvider", () => ({
  useAuth: () => authRef,
  usePermission: () => false,
}));
vi.mock("next/navigation", () => ({ usePathname: () => rota.atual }));
vi.mock("@/components/connections/ConnectionHealthDot", () => ({
  ConnectionHealthDot: () => null,
}));
// Os contadores leem pelo React Query; o NÚMERO não é o objeto daqui (mora em
// contador-de-casos/contador-da-fila.test.tsx). O dublê marca ONDE o menu o põe.
vi.mock("@/components/shell/ContadorDeCasos", () => ({
  ContadorDeCasos: ({ compacto }: { compacto: boolean }) => (
    <span data-testid="marcador-casos" data-compacto={String(compacto)} />
  ),
}));
vi.mock("@/components/shell/ContadorDaFila", () => ({
  ContadorDaFila: ({ compacto }: { compacto: boolean }) => (
    <span data-testid="marcador-fila" data-compacto={String(compacto)} />
  ),
}));
vi.mock("@/components/shell/VersionFooter", () => ({ VersionFooter: () => null }));
vi.mock("@/components/shell/UserMenu", () => ({
  UserMenu: ({ soIcone }: { soIcone: boolean }) => (
    <button type="button" data-so-icone={String(soIcone)}>
      Menu do usuário
    </button>
  ),
}));

function comoPapel(role: ActiveOrg["role"]) {
  authRef.user = { is_platform_admin: false };
  authRef.activeOrg = { orgId: "org-1", name: "Org", role };
}

beforeEach(() => {
  rota.atual = "/app/inicio";
  comoPapel("admin");
});
afterEach(cleanup);

const principal = () => screen.getByRole("navigation", { name: "Navegação principal" });
const submenu = (nome: string) => screen.queryByRole("navigation", { name: nome });
const abrir = (nome: string) =>
  fireEvent.click(within(principal()).getByRole("button", { name: nome }));
const nomes = (nav: HTMLElement) =>
  within(nav)
    .getAllByRole("link")
    .map((a) => a.textContent?.trim());

describe("menu principal", () => {
  it("tem só as portas, na ordem combinada: nenhuma página de grupo solta", () => {
    render(<Sidebar collapsed={false} />);
    const linhas = [...principal().querySelectorAll("a, button")].map((e) => e.textContent?.trim());
    expect(linhas).toEqual([
      "Início",
      "Guia",
      "Tarefas",
      "Marketing",
      "Atendimento",
      "Produção de conteúdo",
      "Automações",
      "Agentes de IA",
      "Conexões",
      "Financeiro",
      "Anotações",
    ]);
  });

  it("a permissão tira a porta inteira: agente não vê Financeiro, Guia nem Conexões", () => {
    comoPapel("agent");
    render(<Sidebar collapsed={false} />);
    for (const nome of ["Financeiro", "Guia", "Conexões", "Automações"])
      expect(within(principal()).queryByText(nome)).toBeNull();
    abrir("Atendimento");
    expect(nomes(submenu("Atendimento")!)).toContain("Inbox");
  });

  it("perfil no pé, com Configurações logo abaixo, os dois fora da área que rola", () => {
    render(<Sidebar collapsed={false} />);
    const perfil = screen.getByRole("button", { name: "Menu do usuário" });
    const config = screen.getByRole("link", { name: "Configurações" });
    expect(config).toHaveAttribute("href", "/app/settings");
    expect(perfil.compareDocumentPosition(config)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(principal().contains(perfil)).toBe(false);
    expect(principal().contains(config)).toBe(false);
  });

  it("o botão de recolher vem antes do menu, e a gaveta do celular não o tem", () => {
    const aoRecolher = vi.fn();
    render(<Sidebar collapsed={false} aoRecolher={aoRecolher} />);
    const botao = screen.getByRole("button", { name: "Recolher o menu" });
    expect(botao.compareDocumentPosition(principal())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    fireEvent.click(botao);
    expect(aoRecolher).toHaveBeenCalledTimes(1);
    cleanup();
    render(<SidebarContent comecaNoMenu />);
    expect(screen.queryByRole("button", { name: "Recolher o menu" })).toBeNull();
  });

  it("recolhido some por completo: sem faixa de ícones, e fora do teclado", () => {
    const { container } = render(<Sidebar collapsed />);
    const barra = container.querySelector("aside")!;
    expect(barra.className).toContain("w-0");
    expect(barra.className).toContain("invisible");
  });
});

describe("submenu do grupo", () => {
  it("abre ao lado só com as páginas do grupo, e o principal vira ícones", () => {
    render(<Sidebar collapsed={false} />);
    expect(submenu("Financeiro")).toBeNull();
    abrir("Financeiro");
    expect(nomes(submenu("Financeiro")!)).toEqual([
      "Visão geral",
      "Mês",
      "Ano",
      "Clientes",
      "Faturas",
      "Lançamentos",
      "Configurações",
      "Lançar",
    ]);
    // Só ícones: o nome fica no `aria-label`/dica, não escrito.
    const inicio = within(principal()).getByRole("link", { name: "Início" });
    expect(inicio.textContent).toBe("");
    expect(inicio).toHaveAttribute("title", "Início");
    expect(screen.getByRole("button", { name: "Menu do usuário" })).toHaveAttribute(
      "data-so-icone",
      "true",
    );
  });

  it("voltar devolve o menu inteiro: pela seta, pelo logo ou pelo ícone do próprio grupo", () => {
    render(<Sidebar collapsed={false} />);
    const voltas = [
      () => fireEvent.click(screen.getByRole("button", { name: /^Financeiro.*voltar ao menu/ })),
      () => fireEvent.click(screen.getByRole("button", { name: "Voltar ao menu" })),
      () => abrir("Financeiro"),
    ];
    for (const voltar of voltas) {
      abrir("Financeiro");
      expect(submenu("Financeiro")).not.toBeNull();
      voltar();
      expect(submenu("Financeiro")).toBeNull();
      expect(within(principal()).getByText("Início")).toBeTruthy();
    }
  });

  it("pela faixa de ícones se troca de um grupo para outro", () => {
    render(<Sidebar collapsed={false} />);
    abrir("Marketing");
    abrir("Atendimento");
    expect(submenu("Marketing")).toBeNull();
    // Automações é página própria do menu principal, fora dos grupos.
    expect(nomes(submenu("Atendimento")!)).toEqual(["Inbox", "Agenda", "CRM"]);
  });

  it("numa página de grupo já nasce aberto, com a página marcada", () => {
    rota.atual = "/app/financas/clientes/c1";
    render(<Sidebar collapsed={false} />);
    const nav = submenu("Financeiro")!;
    expect(within(nav).getByRole("link", { name: "Clientes" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    // A Visão geral é a raiz das outras: só acende nela mesma.
    expect(within(nav).getByRole("link", { name: "Visão geral" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("a gaveta do celular abre no menu inteiro mesmo numa página de grupo", () => {
    rota.atual = "/app/financas";
    render(<SidebarContent comecaNoMenu />);
    expect(submenu("Financeiro")).toBeNull();
    expect(within(principal()).getByText("Início")).toBeTruthy();
  });

  it("segue a navegação: outro grupo abre o dele, página solta devolve o menu inteiro", () => {
    rota.atual = "/app/financas";
    const { rerender } = render(<Sidebar collapsed={false} />);
    rota.atual = "/app/inbox";
    rerender(<Sidebar collapsed={false} />);
    expect(submenu("Atendimento")).not.toBeNull();
    rota.atual = "/app/tarefas";
    rerender(<Sidebar collapsed={false} />);
    expect(submenu("Atendimento")).toBeNull();
    expect(within(principal()).getByText("Tarefas")).toBeTruthy();
  });

  it("quem voltou ao menu inteiro continua nele ao mudar de página dentro do grupo", () => {
    rota.atual = "/app/financas";
    const { rerender } = render(<Sidebar collapsed={false} />);
    abrir("Financeiro");
    expect(submenu("Financeiro")).toBeNull();
    rota.atual = "/app/financas/mes";
    rerender(<Sidebar collapsed={false} />);
    expect(submenu("Financeiro")).toBeNull();
  });

  it("clicar numa página solta fecha o submenu na hora", () => {
    render(<Sidebar collapsed={false} />);
    abrir("Marketing");
    fireEvent.click(within(principal()).getByRole("link", { name: "Tarefas" }));
    expect(submenu("Marketing")).toBeNull();
  });

  it("o cliente não vê o Banco de ideias nem as Configurações da Produção de conteúdo", () => {
    comoPapel("viewer");
    render(<Sidebar collapsed={false} />);
    abrir("Produção de conteúdo");
    expect(nomes(submenu("Produção de conteúdo")!)).toEqual([
      "Calendário",
      "Conteúdos",
      "Aprovação",
      "Playbook",
      "Resultados",
    ]);
  });

  it("o que saiu do menu não volta por nenhum grupo", () => {
    render(<Sidebar collapsed={false} />);
    const vistos: Array<string | undefined> = [];
    for (const grupo of ["Marketing", "Atendimento", "Produção de conteúdo", "Financeiro"]) {
      abrir(grupo);
      vistos.push(...nomes(submenu(grupo)!));
    }
    for (const fora of [
      "Ver tudo em CRM",
      "Ver tudo em IA",
      "Ver tudo em Análise",
      "Audit Log",
      "Nuvemshop",
      "Webhooks",
      "Etapas do funil",
      "Funis",
      "Roteadores",
      "Casos",
      "Guia",
    ])
      expect(vistos).not.toContain(fora);
  });
});

describe("contadores", () => {
  it("a fila aparece na porta do Atendimento e, com ele aberto, no Inbox; casos em Agentes de IA", () => {
    render(<Sidebar collapsed={false} />);
    expect(screen.getByTestId("marcador-fila").closest("button")).toHaveTextContent("Atendimento");
    expect(screen.getByTestId("marcador-casos").closest("a")).toHaveAttribute("href", "/app/ai");
    abrir("Atendimento");
    expect(screen.getByTestId("marcador-fila").closest("a")).toHaveAttribute("href", "/app/inbox");
    // Na faixa de ícones o contador vira ponto.
    expect(screen.getByTestId("marcador-casos")).toHaveAttribute("data-compacto", "true");
  });
});
