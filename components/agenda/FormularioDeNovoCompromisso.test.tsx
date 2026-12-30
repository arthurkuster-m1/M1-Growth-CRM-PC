/**
 * QUAL TIPO JÁ VEM ESCOLHIDO: o ligado à campanha do lead. Sem ligação, um de toda semana, nunca um
 * evento por acaso. E a escolha de quem marca sempre vence.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { apiClient } from "@/lib/api/client";

import { FormularioDeNovoCompromisso } from "./FormularioDeNovoCompromisso";

vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));
vi.mock("@/hooks/crm/useModeloDeCrm", () => ({ useModeloDeCrm: () => ({ tipo: "completo" }) }));
vi.mock("@/hooks/agenda/usePalavrasDaAgenda", () => ({
  usePalavrasDaAgenda: () => ({ essencial: false }),
}));
vi.mock("./VinculoDaMarcacao", () => ({ VinculoDaMarcacao: () => null }));
vi.mock("./CampoDeDataEHora", () => ({
  CampoDeDataEHora: ({ horariosLivres }: { horariosLivres?: { eventTypeId: string } }) => (
    <output data-testid="tipo-em-uso">{horariosLivres?.eventTypeId}</output>
  ),
}));

const tipo = (id: string, extra = {}) => ({
  id,
  nome: id,
  slug: id,
  duracaoMin: 30,
  donoId: null,
  ...extra,
});
const evento = [{ data: "2027-03-13", inicio: "09:00", fim: "18:00" }];
const TIPOS = [
  tipo("feira", { evento }),
  tipo("consulta"),
  tipo("prospeccao", { campanha: "Prospecção ativa" }),
];

function abrir(tipoDaCampanha: string | null, inicial = {}) {
  vi.mocked(apiClient.get).mockImplementation(async (url: string) => ({
    data: url.includes("contexto-de-marcacao")
      ? {
          fuso: "America/Sao_Paulo",
          tipos: TIPOS,
          oportunidades: [
            {
              id: "lead",
              titulo: "Ana",
              funil: null,
              etapa: null,
              responsavel_id: null,
              tipo_da_campanha: tipoDaCampanha,
            },
          ],
          responsavel_padrao: null,
        }
      : url.includes("atendentes-do-tipo")
        ? { matriz: [], tipos: [], membros: [], com_google: [], tabela_existe: true }
        : [],
  }));
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <FormularioDeNovoCompromisso
        inicial={{ contactId: "contato", leadId: "lead", ...inicial }}
        usuarioId="eu"
        aoCriar={vi.fn()}
        aoCancelar={vi.fn()}
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

it("lead de campanha: já vem o tipo ligado, com o aviso de onde conta", async () => {
  abrir("prospeccao");
  expect(await screen.findByTestId("campanha-do-tipo")).toHaveTextContent("Prospecção ativa");
  expect(screen.getByTestId("tipo-em-uso")).toHaveTextContent("prospeccao");
});

it("sem tipo ligado, vem o primeiro de toda semana, e não o evento", async () => {
  abrir(null);
  await vi.waitFor(() => expect(screen.getByTestId("tipo-em-uso")).toHaveTextContent("consulta"));
});

it("o tipo pedido por quem abriu vence a sugestão", async () => {
  abrir("prospeccao", { eventTypeId: "feira" });
  expect(await screen.findByText(/Evento: 13\/03/)).toBeInTheDocument();
  expect(screen.getByTestId("tipo-em-uso")).toHaveTextContent("feira");
});
