/**
 * Sidebar agrupado por objetivo. O que estes testes protegem:
 *
 *  - a hierarquia existe (o usuário reclamou de 17 itens no mesmo peso visual);
 *  - Funis é alcançável sem passar por Configurações — o achado que originou tudo;
 *  - agrupar não criou cabeçalho órfão (grupo cujos filhos a permissão filtrou);
 *  - colapsado não renderiza título nenhum: 6 rótulos em 64px seria ilegível.
 *
 * A regra de quem-vê-o-quê é do registro e está coberta em
 * `navegacao-registry.test.ts`; aqui é a superfície.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

// Estes testes cobrem o menu COM a área de IA ligada; a suspensão tem teste próprio (lib/navigation/suspensao.test.ts).
vi.hoisted(() => {
  process.env.M1_IA_SUSPENSA = "false";
});
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { Sidebar } from "@/components/shell/Sidebar";
import type { ActiveOrg, AuthUser } from "@/lib/auth/types";

const authRef: { user: Pick<AuthUser, "is_platform_admin">; activeOrg: ActiveOrg | null } = {
  user: { is_platform_admin: false },
  activeOrg: null,
};

vi.mock("@/hooks/auth/AuthProvider", () => ({
  useAuth: () => authRef,
  usePermission: () => false,
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/app/inbox",
}));
vi.mock("@/components/connections/ConnectionHealthDot", () => ({
  ConnectionHealthDot: () => null,
}));
// Os contadores leem pelo React Query; aqui não há provider, e o NÚMERO não é
// o objeto destes casos (mora em contador-de-casos/contador-da-fila.test.tsx).
// O dublê desenha um marcador vazio: o que se mede aqui é ONDE o Sidebar o põe.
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
vi.mock("@/app/actions/shell/toggleSidebar", () => ({
  toggleSidebar: vi.fn(),
}));
// Busca a versão via react-query; sem QueryClientProvider ele lança, e o
// rodapé de versão não é o que estes testes examinam.
vi.mock("@/components/shell/VersionFooter", () => ({
  VersionFooter: () => null,
}));

function comoPapel(role: ActiveOrg["role"]) {
  authRef.user = { is_platform_admin: false };
  authRef.activeOrg = { orgId: "org-1", name: "Org", role };
}

// A preferência de grupo aberto/fechado vive no localStorage, que sobrevive entre casos do mesmo arquivo.
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

/**
 * Só um grupo fica aberto por vez. Os casos que medem o que existe no menu inteiro abrem um a um,
 * como o usuário faria, e devolvem os nomes de todos os links vistos. Termina no Atendimento, o
 * grupo da rota destes testes.
 */
function percorrerOsGrupos(): string[] {
  const nomes = new Set<string>();
  const anotar = () => {
    for (const a of screen.getAllByRole("link")) nomes.add(a.textContent?.trim() ?? "");
  };
  anotar();
  for (const titulo of screen.getAllByRole("heading").map((h) => h.textContent!.trim())) {
    const fechado = screen.queryByRole("button", { name: titulo, expanded: false });
    if (fechado) fireEvent.click(fechado);
    anotar();
  }
  fireEvent.click(screen.getByRole("button", { name: "Atendimento", expanded: false }));
  return [...nomes];
}

describe("Sidebar agrupado", () => {
  it("renderiza os títulos de grupo na ordem de uso", () => {
    comoPapel("admin");
    render(<Sidebar collapsed={false} />);
    const titulos = screen
      .getAllByRole("heading")
      .map((el) => el.textContent?.trim())
      .filter(Boolean);
    // Organização não tem título aqui: seu hub (Configurações) vive no rodapé
    // fixo, fora da área que rola — medido, ele caía fora da dobra até em 1080px.
    // Quatro toggles: Marketing, Atendimento (Inbox, Agenda, CRM, Automações), Produção de conteúdo
    // (logo abaixo de Atendimento, pedido do dono em 22/12/2026) e Financeiro (as telas das
    // Finanças). Início e Tarefas são links soltos; Agentes de IA e Conexões levam direto à página.
    expect(titulos).toEqual(["Marketing", "Atendimento", "Produção de conteúdo", "Financeiro"]);
  });

  it("a ordem do menu: Início, Tarefas, Marketing, Atendimento, Agentes de IA, Conexões, Financeiro, Anotações", () => {
    comoPapel("admin");
    // Recolhido, o menu mostra os links de todos os grupos de uma vez, na mesma ordem.
    render(<Sidebar collapsed />);
    const nav = screen.getByRole("navigation", { name: "Navegação principal" });
    const hrefs = [...nav.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    const posicao = (h: string) => hrefs.indexOf(h);
    const ordem = [
      "/app/inicio",
      "/app/tarefas",
      "/app/marketing/estrategia",
      // Atendimento: Inbox, Agenda, CRM e Automações, juntos e nesta ordem.
      "/app/inbox",
      "/app/agenda",
      "/app/clientes",
      "/app/automacoes",
      // Produção de conteúdo, com todas as telas dela dentro.
      "/app/conteudo/calendario",
      "/app/conteudo/conteudos",
      "/app/conteudo/aprovacao",
      "/app/conteudo/ideias",
      "/app/conteudo/playbook",
      "/app/conteudo/posts",
      "/app/conteudo/resultados",
      "/app/conteudo/configuracoes",
      "/app/ai",
      "/app/connections",
      "/app/financas",
      // Anotações vem logo abaixo de Financeiro, a última da lista.
      "/app/anotacoes",
    ].map(posicao);
    expect(ordem.every((i) => i >= 0)).toBe(true);
    expect([...ordem].sort((a, b) => a - b)).toEqual(ordem);
    // Automações saiu do Marketing e mora em Atendimento.
    expect(posicao("/app/automacoes")).toBeGreaterThan(posicao("/app/marketing/dashboards"));
    expect(hrefs[hrefs.length - 1]).toBe("/app/anotacoes");
  });

  it("Financeiro abre com as telas das Finanças, na ordem do app da família", () => {
    comoPapel("manager");
    render(<Sidebar collapsed={false} />);
    expect(screen.queryByRole("link", { name: "Faturas" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Financeiro/ }));
    const nav = screen.getByRole("navigation", { name: "Navegação principal" });
    const telas = [...nav.querySelectorAll('a[href^="/app/financas"]')].map((a) => a.textContent);
    expect(telas).toEqual([
      "Visão geral",
      "Mês",
      "Ano",
      "Clientes",
      "Faturas",
      "Lançamentos",
      "Configurações",
      "Lançar",
    ]);
  });

  it("o cliente não vê o Banco de ideias nem as Configurações da Produção de conteúdo", () => {
    comoPapel("viewer");
    render(<Sidebar collapsed={false} />);
    fireEvent.click(screen.getByRole("button", { name: /Produção de conteúdo/ }));
    const nav = screen.getByRole("navigation", { name: "Navegação principal" });
    const telas = [...nav.querySelectorAll('a[href^="/app/conteudo"]')].map((a) => a.textContent);
    expect(telas).toEqual(["Calendário", "Conteúdos", "Aprovação", "Playbook", "Resultados"]);
  });

  it("quem não é gestor não vê o Financeiro", () => {
    comoPapel("agent");
    render(<Sidebar collapsed={false} />);
    expect(screen.queryByRole("button", { name: /Financeiro/ })).toBeNull();
    expect(percorrerOsGrupos()).not.toContain("Faturas");
  });

  it("Agentes de IA é um link só, e as telas de IA não aparecem soltas no menu", () => {
    comoPapel("admin");
    render(<Sidebar collapsed={false} />);
    const nomes = percorrerOsGrupos();
    expect(screen.getByRole("link", { name: /^Agentes de IA/ })).toHaveAttribute("href", "/app/ai");
    expect(nomes).not.toContain("Ver tudo em IA");
    expect(nomes).not.toContain("Casos");
    expect(screen.queryByRole("button", { name: /Agente de IA/ })).toBeNull();
  });

  it("o CRM não é grupo: é a página CRM, solta no topo, e não há hub", () => {
    comoPapel("admin");
    render(<Sidebar collapsed={false} />);
    const nomes = percorrerOsGrupos();
    expect(nomes).not.toContain("Ver tudo em CRM");
    expect(screen.queryByRole("button", { name: /CRM/ })).toBeNull();
    expect(screen.getByRole("link", { name: "CRM" })).toHaveAttribute("href", "/app/clientes");
    expect(nomes).not.toContain("Etapas do funil");
  });

  it("o número de Casos mora em Agentes de IA, e o da Fila no item de Inbox", () => {
    comoPapel("admin");
    render(<Sidebar collapsed={false} />);
    const nomes = percorrerOsGrupos();
    const casos = screen.getAllByTestId("marcador-casos");
    const fila = screen.getAllByTestId("marcador-fila");
    expect(casos).toHaveLength(1);
    expect(fila).toHaveLength(1);
    expect(casos[0]!.closest("a")).toHaveAttribute("href", "/app/ai");
    expect(fila[0]!.closest("a")).toHaveAttribute("href", "/app/inbox");
    // Roteadores saiu do menu para Casos caber (a folga era menos de uma linha).
    expect(nomes).not.toContain("Roteadores");
    cleanup();
    // Recolhido, o contador vira ponto — é o componente que decide, com esta dica.
    render(<Sidebar collapsed />);
    expect(screen.getByTestId("marcador-casos")).toHaveAttribute("data-compacto", "true");
  });

  it("e os dois itens de funil não disputam o mesmo nome", () => {
    comoPapel("admin");
    render(<Sidebar collapsed={false} />);
    const nomes = percorrerOsGrupos();
    // O CRM do dia a dia é "CRM"; a lista de funis fica no hub do grupo.
    expect(screen.getByRole("link", { name: "CRM" })).toHaveAttribute("href", "/app/clientes");
    expect(nomes).not.toContain("Funis");
  });

  it("Análise e Audit Log saíram do menu — e Nuvemshop ficou de fora, por escolha", () => {
    comoPapel("admin");
    render(<Sidebar collapsed={false} />);
    const nomes = percorrerOsGrupos().join("|");
    // O grupo Análise acabou (outubro/2026): os números vivem nos Dashboards, e o Audit Log deixou de
    // ser tela do cliente (a agência o lê em /admin/audit). Nenhum dos dois volta ao menu do cliente.
    expect(nomes).not.toContain("Ver tudo em Análise");
    expect(nomes).not.toContain("Audit Log");
    expect(nomes).not.toContain("Honorários");

    // NUVEMSHOP SAIU, e esta linha é a reversão explícita de uma decisão que
    // este mesmo teste travava: a integração tinha sido "desenterrada" para o
    // menu justamente por não ter link nenhum. O dono do produto pediu para
    // ocultá-la — não usa a integração —, então o que era garantia virou o
    // contrário, e fica dito aqui para ninguém "consertar" de volta sem saber.
    //
    // Some do MENU, não do produto: a rota e a página seguem de pé e o ⌘K
    // continua achando (`searchable()` filtra por papel, nunca por `sidebar`).
    expect(nomes).not.toContain("Nuvemshop");
  });

  it("Configurações fica no rodapé, nunca dependendo de scroll", () => {
    comoPapel("admin");
    render(<Sidebar collapsed={false} />);
    fireEvent.click(screen.getByRole("button", { name: /Financeiro/ }));
    // O Financeiro também tem a sua "Configurações" (contas, categorias); a do CRM é a do rodapé.
    const config = screen
      .getAllByRole("link", { name: /Configurações/ })
      .find((a) => a.getAttribute("href") === "/app/settings");
    if (!config) throw new Error("sem o link das Configurações do CRM");
    // Fora da <nav> que rola.
    const nav = screen.getByRole("navigation", { name: "Navegação principal" });
    expect(nav.contains(config)).toBe(false);
  });

  it("Conexões é cabeçalho solto (não toggle), e Webhooks não tem porta própria", () => {
    comoPapel("admin");
    render(<Sidebar collapsed={false} />);
    const nomes = percorrerOsGrupos().join("|");
    expect(screen.queryAllByRole("heading").map((h) => h.textContent?.trim())).not.toContain(
      "Canais",
    );
    expect(nomes).not.toContain("Webhooks");
    expect(screen.getByRole("link", { name: "Conexões" })).toHaveAttribute(
      "href",
      "/app/connections",
    );
    expect(screen.queryByRole("button", { name: /Conexões/ })).toBeNull();
  });

  it("não deixa cabeçalho órfão quando a permissão esvazia o grupo", () => {
    // Canais acabou como grupo, mas Conexões (admin) não aparece para quem não é admin.
    comoPapel("agent");
    render(<Sidebar collapsed={false} />);
    const titulos = screen.getAllByRole("heading").map((el) => el.textContent?.trim());
    expect(titulos).not.toContain("Canais");
    expect(screen.getByRole("link", { name: "Inbox" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Conexões" })).toBeNull();
  });

  it("colapsado esconde os títulos mas mantém os links", () => {
    comoPapel("admin");
    render(<Sidebar collapsed />);
    expect(screen.queryAllByRole("heading")).toHaveLength(0);
    expect(screen.getByRole("link", { name: /Inbox/ })).toBeTruthy();
  });

  it("marca a rota atual com aria-current", () => {
    comoPapel("admin");
    render(<Sidebar collapsed={false} />);
    expect(screen.getByRole("link", { name: /Inbox/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "CRM" })).not.toHaveAttribute("aria-current");
  });

  const abertos = () =>
    screen.queryAllByRole("button", { expanded: true }).map((el) => el.textContent?.trim());

  it("só o toggle da rota atual começa aberto, e abrir outro fecha o anterior", () => {
    comoPapel("admin");
    render(<Sidebar collapsed={false} />);
    // A rota é /app/inbox, do toggle Atendimento: é o único aberto.
    expect(abertos()).toEqual(["Atendimento"]);
    fireEvent.click(screen.getByRole("button", { name: /Marketing/ }));
    expect(abertos()).toEqual(["Marketing"]);
    expect(screen.queryByRole("link", { name: /^Automações/ })).toBeNull();
    // Clicar no aberto fecha, e não abre nenhum outro.
    fireEvent.click(screen.getByRole("button", { name: /Marketing/ }));
    expect(abertos()).toEqual([]);
  });

  it("ao abrir um grupo que não cabe na vista, o menu rola até o título dele", () => {
    comoPapel("admin");
    render(<Sidebar collapsed={false} />);
    const nav = screen.getByRole("navigation", { name: "Navegação principal" });
    const rolar = vi.fn();
    nav.scrollTo = rolar as unknown as typeof nav.scrollTo;
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    let baixo = 900;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element,
    ) {
      return (this === nav ? { top: 100, bottom: 700 } : { top: 500, bottom: baixo }) as DOMRect;
    });
    fireEvent.click(screen.getByRole("button", { name: /Financeiro/ }));
    expect(rolar).toHaveBeenCalledWith({ top: 392, behavior: "smooth" });
    // Já aparece inteiro: o menu não se mexe.
    rolar.mockClear();
    baixo = 650;
    fireEvent.click(screen.getByRole("button", { name: /Marketing/ }));
    expect(rolar).not.toHaveBeenCalled();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
});
