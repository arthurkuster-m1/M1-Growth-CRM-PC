/** Contrato com prazo: "fechei 6 meses" gera as 6 parcelas previstas e grava o prazo. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  // As consultas do painel (equipe, origem, tarefas) não importam aqui: ficam carregando.
  get: vi.fn(() => new Promise(() => undefined)),
  put: vi.fn(),
  patch: vi.fn(async () => ({ data: {} })),
  post: vi.fn(),
  delete: vi.fn(),
}));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/app/clientes",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/hooks/auth/AuthProvider", () => ({
  useAuth: () => ({ user: { is_platform_admin: false }, activeOrg: { orgId: "o", role: "admin" } }),
  usePermission: () => true,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }));

import { DialogoDaVenda, type DadosDaVenda } from "./DialogoDaVenda";
import type { Venda } from "@/lib/vendas";

const PRODUTO = "00000000-0000-4000-8000-000000000001";
const venda = (extra: Partial<Venda> = {}) =>
  ({
    id: "lead-1",
    lead_id: "lead-1",
    contact_id: "c-1",
    name: "Assessoria",
    product_name: "Assessoria",
    amount_cents: 150_000,
    currency: "BRL",
    status: "interesse",
    payment_method: "pix",
    responsavel_id: "u-1",
    expected_on: "2027-01-10",
    itens: [
      { product_id: PRODUTO, product_name: "Assessoria", quantity: 1, amount_cents: 150_000 },
    ],
    parcelas: [],
    cliente: { nome: "Ana Souza", telefone: null },
    ...extra,
  }) as unknown as Venda;

function abrir(v: Venda) {
  const salvo: DadosDaVenda[] = [];
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <DialogoDaVenda
        venda={v}
        modo="venda"
        contatoInicial={{ contact_id: "c-1", nome: "Ana Souza" }}
        clientes={[]}
        aoFechar={() => undefined}
        aoSalvar={async (d) => {
          salvo.push(d);
          return true;
        }}
      />
    </QueryClientProvider>,
  );
  return salvo;
}
afterEach(cleanup);

describe("DialogoDaVenda: contrato com prazo", () => {
  it("6 meses geram 6 parcelas previstas no valor do produto, uma por mês", async () => {
    const salvo = abrir(venda());
    fireEvent.click(screen.getByRole("checkbox", { name: /Recorrente/ }));
    // Marcar Recorrente ainda não inventa prazo: quem escolhe é a pessoa.
    expect(screen.getByTestId("resumo-do-contrato").textContent).toContain("Informe o valor");
    fireEvent.click(screen.getByRole("button", { name: "6 meses" }));
    const resumo = screen.getByTestId("resumo-do-contrato").textContent!.replace(/\u00a0/g, " ");
    expect(resumo).toContain("6 parcelas de 10/01/2027 a 10/06/2027 · total R$ 9.000,00");
    fireEvent.click(screen.getByRole("button", { name: /^Salvar/ }));
    await waitFor(() => expect(salvo).toHaveLength(1));
    expect(salvo[0]).toMatchObject({
      is_recurring: true,
      recurrence_active: true,
      recurrence_months: 6,
      status: "comprometida",
    });
    expect(salvo[0]!.pagamentos.map((p) => [p.number, p.due_on, p.amount_cents, p.status])).toEqual(
      ["01", "02", "03", "04", "05", "06"].map((m, i) => [
        i + 1,
        `2027-${m}-10`,
        150_000,
        "prevista",
      ]),
    );
  });

  it("mudar o valor por mês muda só as que ainda não foram recebidas", async () => {
    const salvo = abrir(
      venda({
        is_recurring: true,
        recurrence_active: true,
        recurrence_months: 3,
        parcelas: [
          {
            number: 1,
            due_on: "2027-01-10",
            paid_on: "2027-01-10",
            amount_cents: 150_000,
            status: "recebida",
          },
          {
            number: 2,
            due_on: "2027-02-10",
            paid_on: null,
            amount_cents: 150_000,
            status: "prevista",
          },
          {
            number: 3,
            due_on: "2027-03-10",
            paid_on: null,
            amount_cents: 150_000,
            status: "prevista",
          },
        ],
      }),
    );
    const valor = screen.getByLabelText("Valor por mês");
    fireEvent.focus(valor);
    fireEvent.change(valor, { target: { value: "2000,00" } });
    fireEvent.blur(valor);
    fireEvent.click(screen.getByRole("button", { name: /^Salvar/ }));
    await waitFor(() => expect(salvo).toHaveLength(1));
    expect(salvo[0]!.pagamentos.map((p) => p.amount_cents)).toEqual([150_000, 200_000, 200_000]);
  });

  it("recorrência antiga, sem prazo, continua sem prazo", async () => {
    const salvo = abrir(
      venda({ is_recurring: true, recurrence_active: true, recurrence_ahead: 2 }),
    );
    expect(screen.getByRole("button", { name: "Sem prazo" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: /^Salvar/ }));
    await waitFor(() => expect(salvo).toHaveLength(1));
    expect(salvo[0]).toMatchObject({ recurrence_months: null, recurrence_ahead: 2 });
  });
});
