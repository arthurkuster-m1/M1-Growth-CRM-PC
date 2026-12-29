import { execFileSync, spawn } from "node:child_process";

import { beforeAll, beforeEach, describe, expect, it } from "vitest";

/**
 * NO ESSENCIAL, DOIS CLIENTES NÃO CABEM NO MESMO HORÁRIO DO MESMO PROFISSIONAL (0746).
 *
 * A prova que importa é a CORRIDA: duas gravações ao mesmo tempo, em conexões diferentes, onde a
 * leitura do app deixaria as duas passarem. E o contrário também: o Completo segue aceitando encaixe
 * por cima (`agenda-sem-duplicata.test.ts`) e o que vem do Google nunca é recusado.
 */
const container = process.env.TEST_DB_CONTAINER;
if (!container) throw new Error("TEST_DB_CONTAINER not set — rode via `pnpm test:db`");
const PSQL = ["exec", "-i", container, "psql", "-U", "postgres", "-d", "postgres"];
const OPCOES = [...PSQL, "-v", "ON_ERROR_STOP=1", "-tA", "-f", "-"];

const sql = (script: string) =>
  execFileSync("docker", OPCOES, { input: script, encoding: "utf8", stdio: "pipe" }).trim();

/** "ok" ou o texto do erro do banco. */
function tenta(script: string): Promise<string> {
  return new Promise((resolve) => {
    const p = spawn("docker", OPCOES);
    let erro = "";
    p.stderr.on("data", (d: Buffer) => (erro += d.toString()));
    p.on("close", (codigo) => resolve(codigo === 0 ? "ok" : erro));
    p.stdin.end(script);
  });
}

const ESSENCIAL = "ee000000-0000-4000-8000-00000000000a";
const OUTRA_ESSENCIAL = "ee000000-0000-4000-8000-00000000000b";
const COMPLETO = "ee000000-0000-4000-8000-00000000000c";
const ANA = "ee000000-1111-4000-8000-000000000001";
const BIA = "ee000000-1111-4000-8000-000000000002";
const RECUSA = "agenda_horario_ocupado";

function marcar(
  de: string,
  ate: string,
  { org = ESSENCIAL, dono = ANA, status = "pending", origem = "ui" } = {},
) {
  return `insert into public.calendar_appointments
    (organization_id, owner_user_id, title, starts_at, ends_at, status, source)
    values ('${org}', '${dono}', 'corte', '2027-03-10 ${de}+00', '2027-03-10 ${ate}+00', '${status}', '${origem}');`;
}
const contar = (org = ESSENCIAL) =>
  sql(`select count(*) from public.calendar_appointments where organization_id = '${org}';`);

beforeAll(() => {
  sql(`
    insert into auth.users (id, email) values
      ('${ANA}', 'ana@invariant.test'), ('${BIA}', 'bia@invariant.test') on conflict do nothing;
    insert into public.organizations (id, slug, legal_name, display_name, plano) values
      ('${ESSENCIAL}', 'ess-a', 'A', 'A', 'essencial'),
      ('${OUTRA_ESSENCIAL}', 'ess-b', 'B', 'B', 'essencial'),
      ('${COMPLETO}', 'comp-c', 'C', 'C', 'completo') on conflict do nothing;`);
});
beforeEach(() => {
  sql(`delete from public.calendar_appointments
        where organization_id in ('${ESSENCIAL}', '${OUTRA_ESSENCIAL}', '${COMPLETO}');`);
});

describe("a corrida", () => {
  it("duas gravações ao mesmo tempo, em horários que se cruzam: só uma entra", async () => {
    // A primeira segura a transação aberta; a segunda chega no meio e só pode decidir depois dela.
    const r = await Promise.all([
      tenta(`begin; ${marcar("14:00", "15:00")} select pg_sleep(1.5); commit;`),
      tenta(`select pg_sleep(0.5); ${marcar("14:30", "15:30")}`),
    ]);
    expect(r.filter((x) => x === "ok")).toHaveLength(1);
    expect(r.find((x) => x !== "ok")).toContain(RECUSA);
    expect(contar()).toBe("1");
  });

  it("oito pessoas no mesmo horário: uma entra, sete são recusadas", async () => {
    const r = await Promise.all(
      Array.from({ length: 8 }, (_, i) => tenta(marcar(`10:0${i}`, "11:00"))),
    );
    expect(r.filter((x) => x === "ok")).toHaveLength(1);
    expect(contar()).toBe("1");
  });
});

describe("o que cabe e o que não cabe", () => {
  it("um termina quando o outro começa: cabem os dois", async () => {
    expect(await tenta(marcar("14:00", "15:00"))).toBe("ok");
    expect(await tenta(marcar("15:00", "16:00"))).toBe("ok");
    expect(await tenta(marcar("13:00", "14:00"))).toBe("ok");
  });

  it("outro profissional e outra empresa não disputam o horário", async () => {
    expect(await tenta(marcar("14:00", "15:00"))).toBe("ok");
    expect(await tenta(marcar("14:00", "15:00", { dono: BIA }))).toBe("ok");
    expect(await tenta(marcar("14:00", "15:00", { org: OUTRA_ESSENCIAL }))).toBe("ok");
  });

  it("cancelar libera; e voltar atrás depois que outro ocupou é recusado", async () => {
    sql(marcar("14:00", "15:00"));
    sql(`update public.calendar_appointments set status = 'cancelled', cancelled_at = now()
          where organization_id = '${ESSENCIAL}';`);
    expect(await tenta(marcar("14:15", "15:15"))).toBe("ok");
    const volta = await tenta(`update public.calendar_appointments
      set status = 'pending', cancelled_at = null
      where organization_id = '${ESSENCIAL}' and status = 'cancelled';`);
    expect(volta).toContain(RECUSA);
  });

  it("mudar de horário ou de profissional para cima de outro é recusado", async () => {
    sql(
      marcar("14:00", "15:00") + marcar("16:00", "17:00") + marcar("14:00", "15:00", { dono: BIA }),
    );
    const onde = `where organization_id = '${ESSENCIAL}'`;
    expect(
      await tenta(`update public.calendar_appointments
        set starts_at = '2027-03-10 14:30+00', ends_at = '2027-03-10 15:30+00'
        ${onde} and starts_at = '2027-03-10 16:00+00';`),
    ).toContain(RECUSA);
    expect(
      await tenta(
        `update public.calendar_appointments set owner_user_id = '${ANA}' ${onde} and owner_user_id = '${BIA}';`,
      ),
    ).toContain(RECUSA);
  });

  it("registrar presença e falta não esbarra na trava, nem com um evento do Google por cima", async () => {
    // Presença exige uma pessoa da equipe, e só depois do horário: por isso Ana assina e o dia é passado.
    sql(
      `insert into public.user_organizations (user_id, organization_id, role)
         values ('${ANA}', '${ESSENCIAL}', 'agent') on conflict do nothing;` +
        [
          marcar("14:00", "15:00", { status: "confirmed" }),
          marcar("14:30", "15:30", { origem: "google_sync" }),
        ]
          .join("")
          .replaceAll("2027-03-10", "2026-01-10"),
    );
    for (const s of ["completed", "confirmed", "no_show"])
      expect(
        await tenta(`
          select set_config('request.jwt.claims', '{"sub":"${ANA}","role":"authenticated"}', false),
                 set_config('request.jwt.claim.sub', '${ANA}', false);
          update public.calendar_appointments set status = '${s}'
           where organization_id = '${ESSENCIAL}' and source = 'ui';`),
      ).toBe("ok");
  });
});

describe("quem fica de fora", () => {
  it("o Completo continua aceitando encaixe por cima", async () => {
    expect(await tenta(marcar("14:00", "15:00", { org: COMPLETO }))).toBe("ok");
    expect(await tenta(marcar("14:30", "15:30", { org: COMPLETO }))).toBe("ok");
  });

  it("o que vem do Google entra, e ocupa o horário para os próximos", async () => {
    sql(marcar("14:00", "15:00"));
    expect(await tenta(marcar("14:30", "15:30", { origem: "google_sync" }))).toBe("ok");
    expect(await tenta(marcar("15:10", "15:40"))).toContain(RECUSA);
  });

  it("ninguém de fora chama a função direto", () => {
    expect(
      sql(`select bool_or(has_function_privilege(r, 'public.fn_agenda_sem_sobreposicao()', 'execute'))
             from unnest(array['anon','authenticated']) r;`),
    ).toBe("f");
  });
});
