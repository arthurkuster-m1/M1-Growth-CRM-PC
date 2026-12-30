import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/types";
import { montarBanco } from "@/lib/vendas/banco";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const quem = vi.hoisted(() => ({ role: "agent", plano: true }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));
vi.mock("@/hooks/auth/AuthProvider", () => ({
  useActiveOrgSeguro: () => ({ role: quem.role }),
  useUsuarioSeguro: () => ({ is_platform_admin: false }),
}));
vi.mock("@/hooks/auth/usePlano", () => ({ usePlanoAbre: () => quem.plano }));

import { IniciarReuniao } from "./ModoReuniao";
import { ResponderObjecao } from "./RespostaNaHora";

/** O reconhecimento de voz do navegador, de mentira. */
class Voz {
  static ligadas: Voz[] = [];
  onresult: ((e: { results: { transcript: string }[][] }) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn(() => Voz.ligadas.push(this));
  stop = vi.fn(() => this.onend?.());
  abort = vi.fn(() => this.onend?.());
  fala(...pedacos: string[]) {
    act(() => this.onresult?.({ results: pedacos.map((transcript) => [{ transcript }]) }));
  }
}

const NOVA = {
  tipo: "outra",
  objecao: "Tem fidelidade?",
  significado: "",
  resposta: "Boa pergunta. Vou confirmar e já te falo.",
  pergunta: "",
  evitar: "",
  oferta: "o1",
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  localStorage.clear();
});
let ofertas: { chave: string; titulo: string }[];
beforeEach(() => {
  quem.role = "agent";
  quem.plano = true;
  ofertas = [{ chave: "o1", titulo: "Plano mensal" }];
  const { itens } = montarBanco({ linhas: [], ofertas: [], ouvidas: [] });
  api.get.mockReset().mockImplementation(async (url: string) => ({
    data: url.includes("metodos")
      ? { editadas: {}, tecnicasEditadas: {} }
      : { itens, escondidas: [], ofertas, podeEditar: false, semBanco: false },
  }));
  api.post.mockReset();
});
const montar = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ResponderObjecao />
    </QueryClientProvider>,
  );
const abrir = async () => {
  montar();
  fireEvent.click(screen.getByRole("button", { name: "Responder objeção" }));
  await screen.findByText("Ou toque no assunto");
};
const ouvir = (texto: string) =>
  fireEvent.change(screen.getByLabelText("O que o cliente falou"), { target: { value: texto } });

it("a resposta aprovada aparece aberta enquanto se escreve, sem chamar a IA", async () => {
  await abrir();
  ouvir("achei caro");
  expect(screen.getByRole("button", { name: /^“Está caro/ })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  screen.getByText("O que responder");
  expect(api.post).not.toHaveBeenCalled();
});

it("pelo assunto, mostra as daquele tipo", async () => {
  await abrir();
  fireEvent.click(screen.getByRole("button", { name: "Preço" }));
  fireEvent.click(screen.getByRole("button", { name: /^“Está caro/ }));
  screen.getByText("O que responder");
  expect(screen.queryByRole("button", { name: /^“Isso funciona/ })).toBeNull();
});

it("sem nada parecido, a IA sugere com aviso, e o vendedor manda para o gerente", async () => {
  await abrir();
  ouvir("tem fidelidade?");
  screen.getByText("Nenhuma resposta aprovada fala disso ainda.");
  api.post.mockResolvedValueOnce({ data: { pronta: null, nova: NOVA } });
  fireEvent.click(screen.getByRole("button", { name: "Pedir uma resposta à IA" }));
  await screen.findByText(NOVA.resposta);
  screen.getByText(/Ninguém da empresa aprovou/);
  expect(api.post).toHaveBeenCalledWith(
    "/api/v1/treino-de-vendas/na-hora",
    { ouviu: "tem fidelidade?", oferta: "o1", etapa: undefined },
    { timeoutMs: 38_000 },
  );
  api.post.mockResolvedValueOnce({ data: { chave: "minha:1" } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar para o gerente" }));
  await screen.findByRole("button", { name: "Enviada para o gerente" });
  expect(api.post).toHaveBeenLastCalledWith("/api/v1/treino-de-vendas/objecoes", {
    acao: "salvar",
    chave: null,
    ...NOVA,
  });
  // Mudou o que ouviu: a sugestão antiga sai da tela.
  ouvir("outra coisa");
  expect(screen.queryByText(NOVA.resposta)).toBeNull();
});

it("a IA caiu ou está desligada: o motivo fica na janela", async () => {
  await abrir();
  ouvir("tem fidelidade?");
  api.post.mockRejectedValueOnce(
    new ApiError(409, "sem_chave", undefined, "r", "A agência ainda não ligou a IA."),
  );
  fireEvent.click(screen.getByRole("button", { name: "Pedir uma resposta à IA" }));
  await screen.findByText("A agência ainda não ligou a IA.");
});

it("com mais de uma oferta, a escolhida vale até o fim da reunião", async () => {
  ofertas = [...ofertas, { chave: "o2", titulo: "Consultoria" }];
  await abrir();
  fireEvent.click(screen.getByRole("button", { name: "Consultoria" }));
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: "Responder objeção" }));
  expect(await screen.findByRole("button", { name: "Consultoria" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

it("quem só acompanha, ou o plano sem Vendas, não vê o botão", () => {
  quem.role = "viewer";
  const { unmount } = montar();
  expect(screen.queryByRole("button")).toBeNull();
  unmount();
  quem.role = "agent";
  quem.plano = false;
  montar();
  expect(screen.queryByRole("button")).toBeNull();
});

const campo = () => screen.getByLabelText<HTMLTextAreaElement>("O que o cliente falou");

it("ditado: a fala vira texto, e o Enter pede a resposta à IA", async () => {
  Voz.ligadas = [];
  vi.stubGlobal("SpeechRecognition", Voz);
  await abrir();
  fireEvent.click(screen.getByRole("button", { name: "Ouvir" }));
  const voz = Voz.ligadas[0]!;
  voz.fala("então você me disse que precisa ver com o seu sócio", "é isso?");
  expect(campo().value).toBe("então você me disse que precisa ver com o seu sócio é isso?");
  api.post.mockResolvedValueOnce({ data: { pronta: null, nova: NOVA, tecnica: null } });
  fireEvent.keyDown(campo(), { key: "Enter" });
  await screen.findByText(NOVA.resposta);
  expect(voz.abort).toHaveBeenCalled();
  // O que o navegador ainda manda depois de desligado não troca a pergunta.
  voz.fala("outra coisa");
  expect(campo().value).toContain("sócio é isso?");
  screen.getByText(NOVA.resposta);
});

it("ditado: o navegador se desliga no silêncio, e a escuta continua de onde estava", async () => {
  Voz.ligadas = [];
  vi.stubGlobal("SpeechRecognition", Voz);
  await abrir();
  vi.useFakeTimers();
  fireEvent.click(screen.getByRole("button", { name: "Ouvir" }));
  Voz.ligadas[0]!.fala("achei caro");
  act(() => Voz.ligadas[0]!.onend?.());
  act(() => void vi.advanceTimersByTime(300));
  Voz.ligadas[1]!.fala("e preciso pensar");
  expect(campo().value).toBe("achei caro e preciso pensar");
  // Só silêncio: não fica religando para sempre.
  for (let i = 1; i < 20 && Voz.ligadas[i]; i++) {
    act(() => Voz.ligadas[i]!.onend?.());
    act(() => void vi.advanceTimersByTime(300));
  }
  screen.getByRole("button", { name: "Ouvir" });
  expect(Voz.ligadas.length).toBeLessThan(10);
});

it("ditado: sem permissão do microfone, diz o que fazer; sem suporte, não mostra o botão", async () => {
  Voz.ligadas = [];
  vi.stubGlobal("SpeechRecognition", Voz);
  await abrir();
  fireEvent.click(screen.getByRole("button", { name: "Ouvir" }));
  act(() => Voz.ligadas[0]!.onerror?.({ error: "not-allowed" }));
  screen.getByText(/Libere no cadeado/);
  screen.getByRole("button", { name: "Ouvir" });
  vi.unstubAllGlobals();
  ouvir("caro");
  expect(screen.queryByRole("button", { name: "Ouvir" })).toBeNull();
  screen.getByText(/abra o app no Chrome/);
});

const reuniao = (extra: object = {}) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <IniciarReuniao
      id="c1"
      tipo={null}
      titulo="Reunião"
      quando="hoje"
      cliente={{ nome: "Ana Souza", telefone: "5511999990000" }}
      link="https://meet.google.com/abc"
      etapas={[
        { titulo: "Abertura", falas: ["Oi, [nome], tudo bem?"] },
        { titulo: "Investimento", falas: ["O investimento é de [valor]."] },
      ]}
      vendas
      {...extra}
    />
  </QueryClientProvider>
);

it("modo reunião: chama o cliente, segue o roteiro etapa por etapa e continua depois de fechar", async () => {
  render(reuniao());
  fireEvent.click(screen.getByRole("button", { name: "Modo reunião" }));
  expect(screen.getByRole("link", { name: "Entrar na chamada" })).toHaveAttribute(
    "href",
    "https://meet.google.com/abc",
  );
  expect(screen.getByRole("link", { name: "Mandar no WhatsApp" }).getAttribute("href")).toContain(
    encodeURIComponent("https://meet.google.com/abc"),
  );
  fireEvent.click(screen.getByRole("button", { name: "Iniciar reunião" }));
  screen.getByText("Oi, Ana, tudo bem?");
  fireEvent.click(screen.getByRole("button", { name: "Já falei, próxima" }));
  screen.getByText("O investimento é de [valor].");
  await screen.findByText("Técnicas para esta hora");
  fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
  fireEvent.click(screen.getByRole("button", { name: "Continuar reunião" }));
  screen.getByText("O investimento é de [valor].");
  fireEvent.click(screen.getByRole("button", { name: "Já falei, concluir" }));
  fireEvent.click(screen.getByRole("button", { name: "Voltar para a ficha" }));
  screen.getByRole("button", { name: "Modo reunião" });
});

it("modo reunião: a IA fica sabendo a etapa; quem só acompanha vê o roteiro sem ela", async () => {
  const { unmount } = render(reuniao());
  fireEvent.click(screen.getByRole("button", { name: "Modo reunião" }));
  fireEvent.click(screen.getByRole("button", { name: "Iniciar reunião" }));
  fireEvent.click(screen.getByRole("button", { name: /O cliente falou/ }));
  await screen.findByText("Ou toque no assunto");
  ouvir("tem fidelidade?");
  api.post.mockResolvedValueOnce({ data: { pronta: null, nova: NOVA, tecnica: null } });
  fireEvent.keyDown(campo(), { key: "Enter" });
  await screen.findByText(NOVA.resposta);
  expect(api.post.mock.calls[0]![1]).toMatchObject({ etapa: "Abertura" });
  unmount();
  quem.role = "viewer";
  render(reuniao());
  fireEvent.click(screen.getByRole("button", { name: "Continuar reunião" }));
  screen.getByText("Oi, Ana, tudo bem?");
  expect(screen.queryByRole("button", { name: /O cliente falou/ })).toBeNull();
});
