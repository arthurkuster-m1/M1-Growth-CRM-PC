/** «Para quem» do WhatsApp: vazio e o telefone do lead vão para o lead; outro número vai para aquela pessoa. */
import { beforeEach, expect, it, vi } from "vitest";

const enviar = vi.hoisted(() => vi.fn());
vi.mock("@/app/api/v1/messages/_handler", () => ({ sendMessageHandler: enviar }));
vi.mock("@/lib/agenda/efeito", () => ({ assertAgendaEffectSupabase: vi.fn(async () => {}) }));
vi.mock("@/lib/automation/throttle", () => ({
  espacarEnvio: vi.fn(async () => {}),
  checkDailyLimit: vi.fn(async () => ({ allowed: true })),
}));
vi.mock("@/lib/atendimento/origem-automacao", () => ({
  serviceForAutomation: vi.fn(async (_ctx: unknown, contactId: string) => ({
    conversation_id: `conversa-de-${contactId}`,
  })),
}));
vi.mock("@/lib/automation/desfecho-do-envio", () => ({
  reportarEnvio: vi.fn(async () => ({ type: "send_whatsapp_message", status: "success" })),
}));

import { getAction } from "@/lib/automation/actions";
import type { ActionCtx } from "@/lib/automation/types";
import "./send-whatsapp";

const LEAD = { id: "lead", name: "Maria", phone_number: "+5511988887777" };
const VENDEDOR = { id: "vendedor", name: "João", phone_number: "+5511977776666" };

let ajustes: Record<string, unknown> = {};

/** Só o que `ctxDoDestino` usa da tabela de contatos. */
function banco(achado: Record<string, unknown> | null) {
  const inserts: Array<Record<string, unknown>> = [];
  const filtros: Array<[string, unknown]> = [];
  const q = {
    select: () => q,
    eq: (coluna: string, valor: unknown) => (filtros.push([coluna, valor]), q),
    is: () => q,
    in: () => q,
    maybeSingle: async () => ({ data: { settings: ajustes }, error: null }),
    limit: async () => ({ data: achado ? [achado] : [], error: null }),
    insert: (linha: Record<string, unknown>) => {
      inserts.push(linha);
      return {
        select: () => ({ single: async () => ({ data: { id: "novo", ...linha }, error: null }) }),
      };
    },
  };
  return { admin: { from: () => q }, inserts, filtros };
}

async function rodar(para: string | undefined, achado: Record<string, unknown> | null = null) {
  const b = banco(achado);
  const ctx = {
    admin: b.admin,
    organizationId: "org",
    ruleId: "regra",
    context: { contact: LEAD },
  } as unknown as ActionCtx;
  const resultado = await getAction("send_whatsapp_message")!.execute(ctx, {
    channel_session_id: "numero",
    template: "Oi, {{nome}}",
    ...(para === undefined ? {} : { para }),
  });
  return { ...b, resultado, enviado: enviar.mock.calls[0]?.[2] };
}

beforeEach(() => {
  ajustes = {};
  enviar.mockReset().mockResolvedValue({ id: "m" });
});

it("no modo de teste nada sai, nenhum contato é criado, e o histórico guarda o texto", async () => {
  ajustes = { automacoes: { modo_de_teste: true } };
  const { resultado, inserts } = await rodar("11977776666");
  expect(resultado).toMatchObject({
    status: "skipped",
    detail: { reason: "modo_de_teste", texto: "Oi, Maria", para: "11977776666" },
  });
  expect(inserts).toEqual([]);
  expect(enviar).not.toHaveBeenCalled();
});

it("toda mensagem de automação sai com a marca que o limite do dia conta", async () => {
  const { enviado } = await rodar(undefined);
  expect(enviado).toMatchObject({ metadata: { automatica: true } });
});

it.each([undefined, "", "{{telefone}}", "11988887777"])(
  "%s vai para o próprio lead",
  async (para) => {
    const { enviado, inserts } = await rodar(para);
    expect(enviado).toMatchObject({ conversation_id: "conversa-de-lead", body: "Oi, Maria" });
    expect(inserts).toEqual([]);
  },
);

it("outro número vai para aquela pessoa, e o texto continua falando do lead", async () => {
  const { enviado, inserts, filtros, resultado } = await rodar("11977776666", VENDEDOR);
  expect(enviado).toMatchObject({ conversation_id: "conversa-de-vendedor", body: "Oi, Maria" });
  expect(filtros).toContainEqual(["organization_id", "org"]);
  expect(inserts).toEqual([]);
  expect(resultado.detail).toMatchObject({ para: VENDEDOR.phone_number });
});

it("número que ainda não é contato vira contato na hora do envio", async () => {
  const { enviado, inserts } = await rodar("11977776666");
  expect(inserts).toHaveLength(1);
  expect(inserts[0]).toMatchObject({ organization_id: "org" });
  expect(enviado).toMatchObject({ conversation_id: "conversa-de-novo" });
});

it("quem recebe e está bloqueado não recebe", async () => {
  const { resultado } = await rodar("11977776666", { ...VENDEDOR, is_blocked: true });
  expect(resultado).toMatchObject({ status: "skipped", detail: { reason: "contact_blocked" } });
  expect(enviar).not.toHaveBeenCalled();
});

it.each([
  ["{{passos.x.nada}}", "sem_numero_de_destino"],
  ["abc", "numero_invalido"],
])("%s não envia e diz por quê", async (para, reason) => {
  const { resultado } = await rodar(para);
  expect(resultado).toMatchObject({ status: "skipped", detail: { reason } });
  expect(enviar).not.toHaveBeenCalled();
});
