/**
 * 0736 — quem fala DIRETO com o PostgREST (com o próprio token, sem passar pelas rotas) esbarra no
 * cargo e na segunda etapa. Cada caso roda numa transação desfeita, como `authenticated`.
 */
import { describe, expect, it } from "vitest";

import { sql } from "./gov-helpers";

const A = "07360000-0000-4000-8000-00000000000a";
const B = "07360000-0000-4000-8000-00000000000b";
const VIEWER = "07360000-0000-4000-8000-0000000000f1";
const AGENTE = "07360000-0000-4000-8000-0000000000f2";
const COM_FATOR = "07360000-0000-4000-8000-0000000000f3";
const CONTATO = "07360000-0000-4000-8000-0000000000c1";

function como(usuario: string, comando: string, aal = "aal1"): string {
  return sql(`begin;
    insert into auth.users(id,email) values ('${VIEWER}','v@0736.test'),('${AGENTE}','a@0736.test'),('${COM_FATOR}','f@0736.test');
    insert into public.organizations(id,slug,display_name,legal_name) values ('${A}','org-0736-a','A','A'),('${B}','org-0736-b','B','B');
    insert into public.user_organizations(user_id,organization_id,role,accepted_at) values
      ('${VIEWER}','${A}','viewer',now()),('${VIEWER}','${B}','agent',now()),
      ('${AGENTE}','${A}','agent',now()),('${COM_FATOR}','${A}','admin',now());
    insert into auth.mfa_factors(id,user_id,status,factor_type) values (gen_random_uuid(),'${COM_FATOR}','verified','totp');
    insert into public.platform_admins(user_id,granted_by,scope,reason) values ('${COM_FATOR}','${COM_FATOR}','full','teste');
    insert into public.contacts(id,organization_id,display_name) values ('${CONTATO}','${A}','Cliente');
    insert into public.channel_sessions(organization_id,waha_session_name,webhook_path_token,webhook_secret_encrypted) values ('${A}','s-0736','tok','\\x00');
    set local role authenticated;
    do $$ begin perform set_config('request.jwt.claims','{"sub":"${usuario}","role":"authenticated","aal":"${aal}"}',true); end $$;
    ${comando}
    rollback;`)
    .split("\n")
    .filter((l) => !/^(BEGIN|SET|DO|ROLLBACK|INSERT 0 \d+)$/.test(l.trim()))
    .join("\n")
    .trim();
}

describe("0736: o cargo vale no banco", () => {
  it("quem só lê não altera, não apaga e não leva contato para outra empresa", () => {
    expect(como(VIEWER, "update public.contacts set display_name='x';")).toBe("UPDATE 0");
    expect(como(VIEWER, "delete from public.contacts;")).toBe("DELETE 0");
    expect(() =>
      como(VIEWER, `update public.contacts set organization_id='${B}' where id='${CONTATO}';`),
    ).toThrow(/contato_nao_muda_de_empresa/);
  });

  it("nem quem atende leva o contato para outra empresa", () => {
    expect(() =>
      como(AGENTE, `update public.contacts set organization_id='${B}' where id='${CONTATO}';`),
    ).toThrow(/contato_nao_muda_de_empresa/);
  });

  it("quem atende grava contato (controle positivo)", () => {
    expect(como(AGENTE, "update public.contacts set display_name='x';")).toBe("UPDATE 1");
    expect(como(AGENTE, "delete from public.contacts;")).toBe("DELETE 1");
  });

  it("fila e motor: nem quem atende grava", () => {
    for (const comando of [
      `insert into public.storage_redaction_queue(organization_id,bucket,object_path) values ('${A}','whatsapp-media','${B}/x.jpg');`,
      `insert into public.job_queue(organization_id,contact_id,kind,payload) values ('${A}','${CONTATO}','inbound_turn','{}');`,
      `insert into public.cron_jobs(organization_id,contact_id,kind,next_run_at) values ('${A}','${CONTATO}','at',now());`,
    ]) {
      expect(() => como(AGENTE, comando)).toThrow(/cargo_minimo_insert/);
    }
  });

  it("os segredos do canal não são legíveis; o resto da linha é", () => {
    expect(como(AGENTE, "select waha_session_name from public.channel_sessions;")).toBe("s-0736");
    expect(() => como(AGENTE, "select webhook_path_token from public.channel_sessions;")).toThrow(
      /permission denied/,
    );
  });
});

describe("0736: a segunda etapa vale no banco", () => {
  const ENXERGA = `select (select count(*) from public.contacts), coalesce(public.fn_user_role_in_org('${A}'),'-'), public.fn_is_platform_admin_full();`;

  it("com fator cadastrado, a senha sozinha não enxerga nada", () => {
    expect(como(COM_FATOR, ENXERGA, "aal1")).toBe("0|-|f");
    expect(como(COM_FATOR, ENXERGA, "aal2")).toBe("1|admin|t");
  });

  it("ninguém forja código de recuperação", () => {
    expect(() =>
      como(
        AGENTE,
        `insert into public.user_recovery_codes(user_id,code_hash) values ('${AGENTE}','\\x00');`,
      ),
    ).toThrow(/permission denied/);
  });
});
