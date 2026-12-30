import { execFileSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";

import { chaveDoLink } from "@/lib/marketing/landing-pages";

/**
 * A FICHA DA LANDING PAGE E A LP DA CAMPANHA SÃO A MESMA PÁGINA (0740): quem liga as duas é o banco,
 * pelo link, e os resultados da ficha somam os das campanhas sem contar a mesma pessoa duas vezes.
 */
const container = process.env.TEST_DB_CONTAINER;
if (!container) throw new Error("TEST_DB_CONTAINER ausente — rode por `pnpm test:db`");

function sql(script: string): string {
  return execFileSync(
    "docker",
    ["exec", "-i", container!, "psql", "-U", "postgres", "-d", "postgres"].concat([
      "-v",
      "ON_ERROR_STOP=1",
      "-qtA",
      "-f",
      "-",
    ]),
    { input: script, encoding: "utf8" },
  ).trim();
}

const ORG = "aaaaaaaa-0740-4000-8000-000000000001";
const OUTRA = "aaaaaaaa-0740-4000-8000-000000000002";
const CLIENTE = "bbbbbbbb-0740-4000-8000-000000000001";
const GERENTE = "bbbbbbbb-0740-4000-8000-000000000002";
const DE_FORA = "bbbbbbbb-0740-4000-8000-000000000003";
const C1 = "cccccccc-0740-4000-8000-000000000001";
const C2 = "cccccccc-0740-4000-8000-000000000002";

const como = (usuario: string, script: string) =>
  sql(`
    begin;
    set local role authenticated;
    select set_config('request.jwt.claims', '{"sub":"${usuario}"}', true) \\g /dev/null
    ${script}
    commit;
  `);
const naCampanha = (campanha: string, nome: string, url: string) =>
  como(
    GERENTE,
    `insert into public.demand_campaign_landing_pages (organization_id, campaign_id, name, url)
     values ('${ORG}', '${campanha}', '${nome}', '${url}') returning landing_page_id;`,
  );
const linkDaFicha = (id: string) => sql(`select url from public.landing_pages where id = '${id}'`);

beforeAll(() => {
  sql(`
    insert into auth.users (id, email) values
      ('${CLIENTE}', 'cliente-0740@invariant.test'),
      ('${GERENTE}', 'gerente-0740@invariant.test'),
      ('${DE_FORA}', 'fora-0740@invariant.test');
    insert into public.organizations (id, slug, legal_name, display_name) values
      ('${ORG}', 'inv-0740-a', 'Inv 0740 A', 'Inv A'),
      ('${OUTRA}', 'inv-0740-b', 'Inv 0740 B', 'Inv B');
    insert into public.user_organizations (user_id, organization_id, role, accepted_at) values
      ('${CLIENTE}', '${ORG}', 'agent', now()),
      ('${GERENTE}', '${ORG}', 'manager', now()),
      ('${DE_FORA}', '${OUTRA}', 'manager', now());
    insert into public.demand_campaigns (id, organization_id, name) values
      ('${C1}', '${ORG}', 'Campanha 1'), ('${C2}', '${ORG}', 'Campanha 2');
  `);
});

describe("o link liga a campanha à ficha", () => {
  it("a chave do banco é a mesma da tela", () => {
    for (const url of [
      "https://www.Site.com.br/Oferta/?utm_source=meta#topo",
      "http://site.com.br/",
      "https://site.com.br?x=1",
      "https://site.com.br:8443/a/b//",
      "sem protocolo",
      "",
    ]) {
      expect(sql(`select public.fn_lp_chave_do_link('${url}')`), url).toBe(
        chaveDoLink(url).replace(/^([^/:]*):\d+/, "$1"),
      );
    }
  });

  it("link novo cria a ficha com código; o mesmo link em outra campanha usa a mesma", () => {
    const a = naCampanha(C1, "Página A", "https://www.a.com/oferta/");
    const b = naCampanha(C2, "Outro nome", "https://a.com/oferta?utm_source=x");
    expect(a).toMatch(/^[0-9a-f-]{36}$/);
    expect(b).toBe(a);
    expect(sql(`select name, code, status from public.landing_pages where id = '${a}'`)).toBe(
      "Página A|LP-001|no_ar",
    );
  });

  it("trocar o link: ficha só desta campanha acompanha; ficha dividida não muda", () => {
    const so = naCampanha(C1, "Só minha", "https://so.com");
    como(
      GERENTE,
      `update public.demand_campaign_landing_pages set url = 'https://so.com/v2' where landing_page_id = '${so}';`,
    );
    expect(linkDaFicha(so)).toBe("https://so.com/v2");

    const dividida = naCampanha(C1, "Dividida", "https://dois.com");
    naCampanha(C2, "Dividida", "https://dois.com");
    como(
      GERENTE,
      `update public.demand_campaign_landing_pages set url = 'https://tres.com' where landing_page_id = '${dividida}' and campaign_id = '${C1}';`,
    );
    expect(linkDaFicha(dividida)).toBe("https://dois.com");
    expect(sql(`select count(*) from public.landing_pages where url = 'https://tres.com'`)).toBe(
      "1",
    );
  });

  it("escolher uma ficha pronta traz o link, e o link novo da ficha chega às campanhas", () => {
    const ideia = como(
      GERENTE,
      `insert into public.landing_pages (organization_id, name) values ('${ORG}', 'Ideia') returning id;`,
    );
    como(
      GERENTE,
      `insert into public.demand_campaign_landing_pages (organization_id, campaign_id, name, landing_page_id) values ('${ORG}', '${C1}', 'Ideia', '${ideia}');`,
    );
    const naLp = () =>
      sql(
        `select url from public.demand_campaign_landing_pages where landing_page_id = '${ideia}'`,
      );
    como(
      GERENTE,
      `update public.landing_pages set url = 'https://ideia.com' where id = '${ideia}';`,
    );
    expect(naLp()).toBe("https://ideia.com");
    como(
      GERENTE,
      `update public.landing_pages set url = 'https://ideia.com/nova' where id = '${ideia}';`,
    );
    expect(naLp()).toBe("https://ideia.com/nova");
  });

  it("não aceita dois links iguais nem ficha de outra empresa", () => {
    como(
      GERENTE,
      `insert into public.landing_pages (organization_id, name, url) values ('${ORG}', 'X', 'https://unico.com');`,
    );
    expect(() =>
      como(
        GERENTE,
        `insert into public.landing_pages (organization_id, name, url) values ('${ORG}', 'Y', 'https://www.unico.com/?a=1');`,
      ),
    ).toThrow(/landing_pages_org_link_uniq/);
    const alheia = sql(
      `insert into public.landing_pages (organization_id, name) values ('${OUTRA}', 'Alheia') returning id;`,
    );
    expect(() =>
      como(
        GERENTE,
        `insert into public.demand_campaign_landing_pages (organization_id, campaign_id, name, landing_page_id) values ('${ORG}', '${C1}', 'Z', '${alheia}');`,
      ),
    ).toThrow(/demand_campaign_lps_landing_page_fk/);
  });

  // 0749: o nome, o link e a situação são da PÁGINA, não de cada tela.
  const ficha = (id: string) =>
    sql(`select name, url, status from public.landing_pages where id = '${id}'`);
  const naLista = (id: string, campanha = C1) =>
    sql(
      `select name, url, status from public.demand_campaign_landing_pages where landing_page_id = '${id}' and campaign_id = '${campanha}'`,
    );
  const mudarNaCampanha = (id: string, set: string, campanha = C1) =>
    como(
      GERENTE,
      `update public.demand_campaign_landing_pages set ${set} where landing_page_id = '${id}' and campaign_id = '${campanha}';`,
    );
  const mudarNaFicha = (id: string, set: string) =>
    como(GERENTE, `update public.landing_pages set ${set} where id = '${id}';`);

  it("a LP criada na campanha tem ficha antes do link, e o nome dado depois chega a Meu site", () => {
    const id = naCampanha(C1, "Nova landing page", "");
    expect(ficha(id)).toBe("Nova landing page||ideia");
    mudarNaCampanha(id, "url = 'https://seletiva.com'");
    expect(ficha(id)).toBe("Nova landing page|https://seletiva.com|no_ar");
    mudarNaCampanha(id, "name = '[LP] [06] [Seletiva]'");
    expect(ficha(id)).toBe("[LP] [06] [Seletiva]|https://seletiva.com|no_ar");
    mudarNaFicha(id, "name = 'Outro', status = 'pausada'");
    expect(naLista(id)).toBe("Outro|https://seletiva.com|pausado");
    mudarNaCampanha(id, "status = 'ativo'");
    expect(ficha(id)).toBe("Outro|https://seletiva.com|no_ar");
  });

  it("página em duas campanhas: um nome só, e parar numa não a tira do ar na outra", () => {
    const id = naCampanha(C1, "Nome da página", "https://duas.com");
    naCampanha(C2, "Nome digitado na segunda", "https://duas.com");
    expect(naLista(id, C2)).toBe("Nome da página|https://duas.com|ativo");
    mudarNaCampanha(id, "name = 'Renomeada'", C2);
    expect([ficha(id), naLista(id)]).toEqual([
      "Renomeada|https://duas.com|no_ar",
      "Renomeada|https://duas.com|ativo",
    ]);
    mudarNaCampanha(id, "status = 'pausado'", C2);
    expect(ficha(id)).toBe("Renomeada|https://duas.com|no_ar");
    mudarNaFicha(id, "status = 'encerrada'");
    expect([naLista(id), naLista(id, C2)].map((l) => l.split("|")[2])).toEqual([
      "encerrado",
      "encerrado",
    ]);
  });

  it("colar o link de uma página que já existe junta as duas, sem deixar ficha em branco", () => {
    const pronta = como(
      GERENTE,
      `insert into public.landing_pages (organization_id, name, url, status) values ('${ORG}', 'Pronta', 'https://pronta.com', 'no_ar') returning id;`,
    );
    const branca = naCampanha(C1, "Nova landing page", "");
    mudarNaCampanha(branca, "url = 'https://pronta.com'");
    expect(naLista(pronta)).toBe("Pronta|https://pronta.com|ativo");
    expect(ficha(branca)).toBe("");
  });

  it("apagar da campanha leva só a ficha em branco: a planejada fica em Meu site", () => {
    const apagar = (id: string) =>
      como(
        GERENTE,
        `delete from public.demand_campaign_landing_pages where landing_page_id = '${id}';`,
      );
    const branca = naCampanha(C1, "Nova landing page", "");
    const planejada = naCampanha(C1, "Planejada", "");
    mudarNaFicha(planejada, "objetivo = 'Vender'");
    apagar(branca);
    apagar(planejada);
    expect(ficha(branca)).toBe("");
    expect(ficha(planejada)).toBe("Planejada||ideia");
  });

  it("o cliente e quem é de outra empresa não leem as fichas", () => {
    const contar = (u: string) =>
      Number(
        como(u, `select count(*) from public.landing_pages where organization_id = '${ORG}';`),
      );
    expect(contar(CLIENTE)).toBe(0);
    expect(contar(DE_FORA)).toBe(0);
    expect(contar(GERENTE)).toBeGreaterThan(0);
  });
});

describe("os resultados da ficha", () => {
  it("soma as campanhas, sem repetir pessoa nem anúncio, e respeita o período", () => {
    const lp = naCampanha(C1, "Medida", "https://medida.com");
    naCampanha(C2, "Medida", "https://medida.com");
    sql(`
      insert into public.demand_campaign_creatives (organization_id, campaign_id, name, link_url, ad_id, spend) values
        ('${ORG}', '${C1}', 'Anúncio', 'https://www.medida.com/?utm=1', 'ad-1', 999),
        ('${ORG}', '${C2}', 'Anúncio', 'https://medida.com', 'ad-1', 999);
      insert into public.ad_insights_daily (organization_id, ad_id, day, spend, impressions, link_clicks, lp_views) values
        ('${ORG}', 'ad-1', '2026-12-01', 100, 1000, 50, 40),
        ('${ORG}', 'ad-1', '2026-11-01', 30, 100, 5, 4);
      insert into public.contacts (id, organization_id, display_name) values
        ('dddddddd-0740-4000-8000-000000000001', '${ORG}', 'Ana'),
        ('dddddddd-0740-4000-8000-000000000002', '${ORG}', 'Beto');
      do $$
      declare f uuid; e uuid;
      begin
        insert into public.crm_pipelines (organization_id, slug, name) values ('${ORG}', 'funil-0740', 'Funil 0740') returning id into f;
        select id into e from public.crm_stages where pipeline_id = f and not is_won and not is_lost and qualification is distinct from 'disqualified' order by position limit 1;
        if e is null then
          insert into public.crm_stages (organization_id, pipeline_id, name, slug, position) values ('${ORG}', f, 'Novo', 'novo', 1) returning id into e;
        end if;
        insert into public.crm_leads (organization_id, pipeline_id, stage_id, contact_id, title, status, lost_reason, closed_at, demand_campaign_id, demand_landing_page_id, created_at)
          select '${ORG}', f, e, x.contato::uuid, 'Lead', x.st, case x.st when 'lost' then 'price' end, case x.st when 'lost' then now() end, x.camp::uuid,
                 (select id from public.demand_campaign_landing_pages where campaign_id = x.camp::uuid and landing_page_id = '${lp}'),
                 '2026-12-10T12:00:00Z'
            from (values
              ('dddddddd-0740-4000-8000-000000000001', '${C1}', 'lost'),
              ('dddddddd-0740-4000-8000-000000000001', '${C2}', 'lost'),
              ('dddddddd-0740-4000-8000-000000000002', '${C1}', 'open')) x(contato, camp, st);
        insert into public.crm_sale_payments (organization_id, lead_id, due_on, paid_on, amount_cents, status)
          select '${ORG}', l.id, '2026-12-11', '2026-12-11', 50000, 'recebida'
            from public.crm_leads l where l.organization_id = '${ORG}' and l.status = 'open';
      end $$;
    `);
    const total = (periodo: string) =>
      sql(`select leads, vendas, recebido_cents, investido, visitas
             from public.fn_lp_resultados('${ORG}'${periodo}) where landing_page_id = '${lp}' and campaign_id is null`);
    expect(total("")).toBe("2|1|50000|130.00|44");
    expect(total(", '2026-12-01', '2026-12-31'")).toBe("2|1|50000|100.00|40");
    expect(total(", '2026-11-01', '2026-11-30'")).toBe("0|0|0|30.00|4");
  });

  it("apagar a empresa leva tudo junto", () => {
    sql(
      `delete from public.crm_leads where organization_id = '${ORG}'; delete from public.organizations where id = '${ORG}';`,
    );
    expect(sql(`select count(*) from public.landing_pages where organization_id = '${ORG}'`)).toBe(
      "0",
    );
  });
});
