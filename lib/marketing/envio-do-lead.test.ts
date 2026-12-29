import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ARQUIVO_DA_PAGINA, arquivoDaAgenda, arquivoDaFuncao, envioEmTexto } from "./envio-do-lead";

/** Roda o arquivo da página num navegador de mentira, como a pessoa o publicaria. */
interface Lead {
  guardar: (d: object) => void;
  concluir: (d?: object) => Promise<{ ok: boolean; event_id?: string }>;
  dados: () => Record<string, unknown>;
  horarios: () => Promise<{ ok: boolean; dias: unknown[] }>;
  agendar: (d: object) => Promise<{ ok: boolean; motivo?: string; event_id?: string }>;
}
const enviados: Record<string, unknown>[] = [];
let respostas: number[] = [];

function abrir(endereco = "/oferta"): Lead {
  window.history.replaceState(null, "", endereco);
  new Function(ARQUIVO_DA_PAGINA)();
  return (window as unknown as { lead: Lead }).lead;
}
const sair = () => window.dispatchEvent(new Event("pagehide"));

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  enviados.length = 0;
  respostas = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, o: { body: string }) => {
      enviados.push(JSON.parse(o.body));
      return new Response("{}", { status: respostas.shift() ?? 200 });
    }),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("o arquivo da página", () => {
  it("sem telefone não manda nada; com telefone, manda o parcial quando a pessoa sai", () => {
    const lead = abrir("/oferta?utm_source=meta&fbclid=abc&token=segredo");
    lead.guardar({ nome: "Bia" });
    sair();
    expect(enviados).toHaveLength(0);
    lead.guardar({ telefone: "(11) 91234-5678" });
    sair();
    sair();
    expect(enviados).toHaveLength(1);
    expect(enviados[0]).toMatchObject({
      atualizar: true,
      formulario: "incompleto",
      lead: { nome: "Bia", telefone: "(11) 91234-5678" },
      utm_source: "meta",
      fbclid: "abc",
    });
    expect(JSON.stringify(enviados[0])).not.toContain("segredo");
  });

  it("quem para por um minuto também entra", async () => {
    abrir().guardar({ telefone: "11912345678" });
    await vi.advanceTimersByTimeAsync(59_000);
    expect(enviados).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(enviados).toHaveLength(1);
  });

  it("o fim vai com o mesmo id do parcial e com todas as respostas", async () => {
    const lead = abrir();
    lead.guardar({ telefone: "11912345678", respostas: { Verba: "Tenho" } });
    sair();
    const r = await lead.concluir({ respostas: { Quando: "Já" }, qualificado: "sim" });
    expect(r).toEqual({ ok: true, event_id: enviados[0]!.external_id });
    expect(enviados[1]).toMatchObject({
      external_id: enviados[0]!.external_id,
      formulario: "completo",
      respostas: { Verba: "Tenho", Quando: "Já" },
      qualificado: "sim",
    });
    // Outra pessoa no mesmo aparelho é outro lead.
    lead.guardar({ telefone: "11987654321" });
    sair();
    expect(enviados[2]!.external_id).not.toBe(enviados[0]!.external_id);
  });

  it("recarregar continua com a mesma pessoa e a mesma origem", () => {
    abrir("/oferta?utm_campaign=jan").guardar({ nome: "Bia", telefone: "11912345678" });
    const depois = abrir("/oferta");
    expect(depois.dados()).toMatchObject({ nome: "Bia" });
    depois.guardar({ email: "bia@exemplo.test" });
    sair();
    expect(enviados.at(-1)).toMatchObject({ utm_campaign: "jan", lead: { nome: "Bia" } });
  });

  it("falha passageira tenta de novo; recusa avisa e guarda o que foi digitado", async () => {
    const lead = abrir();
    respostas = [502, 200];
    const certo = lead.concluir({ telefone: "11912345678" });
    await vi.advanceTimersByTimeAsync(5_000);
    expect((await certo).ok).toBe(true);
    respostas = [400];
    const recusado = lead.concluir({ nome: "Bia", telefone: "11912345678" });
    expect(await recusado).toEqual({ ok: false });
    expect(lead.dados()).toMatchObject({ nome: "Bia" });
  });

  it("dois toques no botão mandam um lead só", async () => {
    const lead = abrir();
    await Promise.all([lead.concluir({ telefone: "11912345678" }), lead.concluir({})]);
    expect(enviados).toHaveLength(1);
  });
});

describe("a função do servidor", () => {
  const post = async (codigo: string, corpo: string) => {
    const f = new Function(
      `${codigo.replace(/export (async function|const)/g, "$1")}; return onRequestPost;`,
    )() as (c: { request: Request }) => Promise<Response>;
    return f({
      request: new Request("https://site.test/api/lead", { method: "POST", body: corpo }),
    });
  };

  it("entrega ao CRM, tenta duas vezes e separa recusa de falha", async () => {
    const codigo = arquivoDaFuncao("https://crm.exemplo.test/in/abc");
    respostas = [500, 200];
    expect((await post(codigo, "{}")).status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenLastCalledWith("https://crm.exemplo.test/in/abc", expect.anything());
    respostas = [422];
    expect((await post(codigo, "{}")).status).toBe(400);
    respostas = [500, 500];
    expect((await post(codigo, "{}")).status).toBe(502);
    expect((await post(codigo, JSON.stringify("x".repeat(50_001)))).status).toBe(413);
  });

  it("a da agenda usa o mesmo endereço e repassa só o que a página precisa", async () => {
    const codigo = arquivoDaAgenda("https://crm.exemplo.test/in/abc");
    vi.mocked(fetch).mockImplementation(async () =>
      Response.json({ data: { inicio: "x" }, request_id: "interno" }, { status: 201 }),
    );
    const certo = await post(codigo, "{}");
    expect(certo.status).toBe(200);
    expect(await certo.json()).toEqual({ inicio: "x" });
    expect(fetch).toHaveBeenCalledWith("https://crm.exemplo.test/in/abc/agenda", expect.anything());
    vi.mocked(fetch).mockImplementation(async () => Response.json({}, { status: 409 }));
    expect((await post(codigo, "{}")).status).toBe(409);
  });
});

describe("a página com agenda", () => {
  const TEL = { telefone: "11912345678" };

  it("depois do formulário, marca para o mesmo lead sem mandar outro", async () => {
    const lead = abrir();
    const salvo = await lead.concluir(TEL);
    // Outra página do mesmo site (agendamento.html).
    const r = await abrir("/agendamento").agendar({ inicio: "2027-01-15T12:00:00.000Z" });
    expect(r.ok).toBe(true);
    expect(enviados).toHaveLength(2);
    expect(enviados[1]).toEqual({
      external_id: salvo.event_id,
      inicio: "2027-01-15T12:00:00.000Z",
      telefone: TEL.telefone,
    });
  });

  it("sem formulário antes, salva o lead e depois marca", async () => {
    const r = await abrir().agendar({ inicio: "2027-01-15T12:00:00.000Z", nome: "Bia", ...TEL });
    expect(r.ok).toBe(true);
    expect(enviados[0]).toMatchObject({ formulario: "completo", lead: { nome: "Bia" } });
    expect(enviados[1]).toMatchObject({ external_id: enviados[0]!.external_id });
  });

  it("horário que acabou de sair e lead recusado têm motivos diferentes", async () => {
    const lead = abrir();
    respostas = [200, 409];
    expect(await lead.agendar({ inicio: "x", ...TEL })).toMatchObject({
      motivo: "horario_ocupado",
    });
    respostas = [400];
    expect(await lead.agendar({ inicio: "x", email: "a@b.test" })).toMatchObject({
      motivo: "lead_nao_salvo",
    });
  });

  it("agenda fora do ar não vira horário inventado", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error("sem internet"));
    expect(await abrir().horarios()).toEqual({ ok: false, dias: [] });
  });
});

it("o endereço entra como texto, nunca como código", () => {
  const t = envioEmTexto({ leads: 'https://x.test/";alert(1)//', agenda: false });
  expect(t).toContain('const CRM = "https://x.test/\\";alert(1)//";');
  expect(t).not.toContain("functions/api/agenda.js");
});
