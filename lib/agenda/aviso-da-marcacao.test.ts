import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  enviar: vi.fn(),
  plano: "essencial",
  abre: null as string | null,
  dados: {} as Record<string, unknown>,
  filtros: [] as Array<[string, string, unknown]>,
}));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => {}) }));
vi.mock("@/app/api/v1/messages/_handler", () => ({ sendMessageHandler: m.enviar }));
vi.mock("@/lib/automation/start-conversation", () => ({ ensureConversation: async () => "conv" }));
vi.mock("@/lib/automation/janela-do-canal", () => ({ adiarAteAJanelaAbrir: async () => m.abre }));
vi.mock("@/lib/automation/throttle", () => ({ espacarEnvio: async () => {} }));
vi.mock("@/lib/plano/servidor", () => ({ planoDaOrganizacao: async () => m.plano }));

import { avisarQuemMarcou } from "./aviso-da-marcacao.handler";
import { comMensagens, MENSAGENS_PADRAO, TEXTO_DA_CONFIRMACAO } from "./mensagens";

const agora = new Date("2027-01-05T15:00:00Z");
const inicio = "2027-01-06T13:00:00.000Z";
const evento = {
  organization_id: "org-1",
  created_at: agora.toISOString(),
  payload: { appointment_id: "ag-1", inicio },
};
const admin = {
  from: (tabela: string) => {
    const c: Record<string, unknown> = {};
    for (const x of ["select", "in", "is", "order", "limit"]) c[x] = () => c;
    c.eq = (coluna: string, valor: unknown) => {
      m.filtros.push([tabela, coluna, valor]);
      return c;
    };
    c.maybeSingle = async () => ({ data: m.dados[tabela] ?? null, error: null });
    return c;
  },
} as never;
const ligar = (ligada: boolean) =>
  comMensagens({}, { ...MENSAGENS_PADRAO, confirmacao: { ligada, texto: TEXTO_DA_CONFIRMACAO } });
const rodar = (e: Partial<typeof evento> = {}) =>
  avisarQuemMarcou(admin, { ...evento, ...e } as never, agora);

beforeEach(() => {
  m.enviar.mockReset().mockResolvedValue({ id: "msg" });
  m.plano = "essencial";
  m.abre = null;
  m.filtros.length = 0;
  m.dados = {
    organizations: {
      display_name: "Barbearia Exemplo",
      timezone: "America/Sao_Paulo",
      locale: "pt-BR",
      settings: ligar(true),
    },
    calendar_appointments: {
      id: "ag-1",
      title: "R1 · Ana",
      starts_at: inicio,
      status: "pending",
      contact_id: "ct-1",
      calendar_event_types: { name: "Corte" },
    },
    contacts: { id: "ct-1", name: "Ana Souza", phone_number: "+5511900000101", is_blocked: false },
    channel_sessions: { id: "canal-1" },
  };
});

describe("aviso de horário marcado", () => {
  it("manda serviço, dia e hora para quem marcou", async () => {
    expect((await rodar()).status).toBe("ok");
    expect(m.enviar.mock.calls[0]![2].body).toContain(
      "Oi, Ana! Seu horário na Barbearia Exemplo está marcado: Corte, quarta-feira, 06/01 às 10:00.",
    );
  });

  it("toda leitura fica dentro da empresa do evento", async () => {
    await rodar();
    for (const t of ["calendar_appointments", "contacts", "channel_sessions"]) {
      expect(m.filtros).toContainEqual([t, "organization_id", "org-1"]);
    }
  });

  it.each([
    ["fora_do_plano", () => (m.plano = "completo")],
    ["desligada", () => ((m.dados.organizations as { settings: unknown }).settings = ligar(false))],
    ["sem_canal", () => (m.dados.channel_sessions = null)],
    ["contato_sem_envio", () => ((m.dados.contacts as { is_blocked: boolean }).is_blocked = true)],
    [
      "sem_horario_de_pe",
      () => ((m.dados.calendar_appointments as { status: string }).status = "cancelled"),
    ],
    [
      "horario_mudou",
      () =>
        ((m.dados.calendar_appointments as { starts_at: string }).starts_at =
          "2027-01-07T13:00:00.000Z"),
    ],
  ])("não manda: %s", async (motivo, preparar) => {
    preparar();
    expect(await rodar()).toEqual({ status: "skipped", detail: motivo });
    expect(m.enviar).not.toHaveBeenCalled();
  });

  it("fila parada há dias não vira mensagem atrasada", async () => {
    expect((await rodar({ created_at: "2027-01-02T15:00:00Z" })).detail).toBe("evento_antigo");
  });

  it("de noite espera a abertura; se o horário for antes disso, desiste", async () => {
    m.abre = "2027-01-06T10:00:00.000Z";
    expect(await rodar()).toMatchObject({ status: "retry", retry_at: m.abre });
    m.abre = "2027-01-06T14:00:00.000Z";
    expect((await rodar()).status).toBe("skipped");
    expect(m.enviar).not.toHaveBeenCalled();
  });

  it("número em modo de teste não conta como enviado", async () => {
    m.enviar.mockResolvedValue({ id: "msg", status: "failed" });
    expect(await rodar()).toEqual({ status: "skipped", detail: "nao_enviada" });
  });

  it("envio que falha não volta para a fila (nunca duas mensagens iguais)", async () => {
    m.enviar.mockRejectedValue(new Error("fora do ar"));
    expect(await rodar()).toEqual({ status: "skipped", detail: "erro_no_envio" });
  });
});
