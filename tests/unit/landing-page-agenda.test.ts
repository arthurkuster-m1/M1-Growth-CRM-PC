// @vitest-environment node
//
// A AGENDA DA LANDING PAGE É PÚBLICA: o servidor confere de novo o que a página oferece. Um horário
// escondido, ou pego por outra pessoa, não pode ser marcado só porque o pedido chegou com ele.

import { beforeEach, describe, expect, it, vi } from "vitest";

const LIVRES = ["2027-01-11T12:00:00.000Z", "2027-01-11T13:00:00.000Z"]; // 09:00 e 10:00
const h = vi.hoisted(() => ({
  livres: [] as string[],
  lead: null as Record<string, unknown> | null,
  repetida: null as Record<string, unknown> | null,
  marcar: vi.fn(),
}));

vi.mock("@/app/api/v1/agenda/agendamentos/_handler", () => ({
  marcarAgendamentoHandler: h.marcar,
}));
vi.mock("@/lib/channels/contato-por-telefone", () => ({
  encontrarContatoPorTelefoneComBloqueio: async () => null,
}));
vi.mock("@/lib/agenda/pagina-publica-servidor", () => ({
  avisarAEquipe: async () => undefined,
  empresaPublica: async () => null,
  horariosDaPagina: async () => ({ "2027-01-11": [...h.livres] }),
  jaSeguraDemais: async () => false,
  lerMarcacao: async (_a: unknown, _o: string, inicio: string) => ({
    publica: { inicio, fim: inicio, servico: "Consulta", profissional: "Bia" },
  }),
  marcacaoDoContato: async () => h.repetida,
  servicosDaPagina: async () => [
    { id: "serv", nome: "Consulta", minutos: 30, profissionais: [{ id: "p", nome: "Bia" }] },
  ],
}));

import {
  marcarPelaLandingPage,
  paginaDoToken,
  type PaginaComAgenda,
} from "@/lib/marketing/agenda-da-pagina-servidor";
import type { createAdminClient } from "@/lib/supabase/admin";

let fonte: Record<string, unknown> | null = null;
const admin = {
  from: (tabela: string) => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "not", "order", "limit"]) q[m] = () => q;
    q.maybeSingle = async () => ({
      data:
        tabela === "crm_leads"
          ? h.lead
          : tabela === "contacts"
            ? { name: "Ana", is_blocked: false }
            : tabela === "webhook_sources"
              ? fonte
              : null,
    });
    q.then = (r: (v: unknown) => void) => r({ data: [] });
    return q;
  },
} as unknown as ReturnType<typeof createAdminClient>;

const pagina = {
  id: "pag",
  nome: "Oferta",
  webhookId: "web",
  empresa: { id: "org", fuso: "America/Sao_Paulo" },
  regras: { servico: "", profissional: "qualquer", dias: 3, mostrar: 100, esconder: ["10:00"] },
} as unknown as PaginaComAgenda;
const marcar = (inicio: string) =>
  marcarPelaLandingPage(admin, pagina, { external_id: "lead-0001", inicio }, "r");

beforeEach(() => {
  h.livres = [...LIVRES];
  h.lead = { id: "lead", contact_id: "contato" };
  h.repetida = null;
  h.marcar.mockReset().mockImplementation(async (_a, _c, i: { starts_at: string }) => {
    h.livres = h.livres.filter((x) => x !== i.starts_at);
    return { id: i.starts_at };
  });
});

describe("marcar pela landing page", () => {
  it("marca na agenda, preso ao lead que a página salvou", async () => {
    expect(await marcar(LIVRES[0]!)).toMatchObject({ ok: true });
    expect(h.marcar).toHaveBeenCalledWith(
      admin,
      expect.objectContaining({ organization_id: "org" }),
      expect.objectContaining({
        starts_at: LIVRES[0],
        contact_id: "contato",
        lead_id: "lead",
        distribuir: true,
      }),
    );
  });

  it("recusa o horário que a página esconde", async () => {
    expect(await marcar(LIVRES[1]!)).toEqual({ ok: false, motivo: "horario_ocupado" });
    expect(h.marcar).not.toHaveBeenCalled();
  });

  it("dois pedidos juntos para o mesmo horário: só um marca", async () => {
    const r = await Promise.all([marcar(LIVRES[0]!), marcar(LIVRES[0]!)]);
    expect(r.map((x) => x.ok)).toEqual([true, false]);
    expect(h.marcar).toHaveBeenCalledTimes(1);
  });

  it("o mesmo pedido de novo devolve a marcação que já existe", async () => {
    h.repetida = { inicio: LIVRES[0], fim: LIVRES[0], servico: "Consulta", profissional: "Bia" };
    expect(await marcar(LIVRES[0]!)).toMatchObject({ ok: true });
    expect(h.marcar).not.toHaveBeenCalled();
  });

  it("sem lead salvo não marca", async () => {
    h.lead = null;
    expect(await marcar(LIVRES[0]!)).toEqual({ ok: false, motivo: "lead_nao_encontrado" });
  });

  it("webhook desligado ou com assinatura não abre a agenda", async () => {
    const base = { id: "web", organization_id: "org", is_active: true, secret_encrypted: null };
    fonte = { ...base, is_active: false };
    expect(await paginaDoToken(admin, "token")).toBeNull();
    fonte = { ...base, secret_encrypted: "x" };
    expect(await paginaDoToken(admin, "token")).toBeNull();
  });
});
