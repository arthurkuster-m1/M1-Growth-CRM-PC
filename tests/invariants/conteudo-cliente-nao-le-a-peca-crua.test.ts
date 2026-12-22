import { execFileSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * O CLIENTE (abaixo de gerente) NÃO LÊ A PEÇA DIRETO NO BANCO (0728).
 *
 * A linha de `conteudo_pecas` traz as anotações internas do roteiro e o recado para a IA; quem os
 * tira é o servidor. Se a RLS deixasse o membro ler a linha, bastaria o próprio login para vê-los.
 */
const container = process.env.TEST_DB_CONTAINER;
if (!container) throw new Error("TEST_DB_CONTAINER ausente — rode por `pnpm test:db`");

function sql(script: string): string {
  return execFileSync(
    "docker",
    ["exec", "-i", container!, "psql", "-U", "postgres", "-d", "postgres"].concat([
      "-v",
      "ON_ERROR_STOP=1",
      "-tA",
      "-f",
      "-",
    ]),
    { input: script, encoding: "utf8" },
  ).trim();
}

const ORG = "aaaaaaaa-0728-4000-8000-000000000001";
const OUTRA = "aaaaaaaa-0728-4000-8000-000000000002";
const CLIENTE = "bbbbbbbb-0728-4000-8000-000000000001";
const GERENTE = "bbbbbbbb-0728-4000-8000-000000000002";
const DE_FORA = "bbbbbbbb-0728-4000-8000-000000000003";
const TABELAS = ["conteudo_pecas", "conteudo_config", "conteudo_modelos_de_roteiro"] as const;

const contar = (usuario: string, tabela: string): number =>
  Number(
    sql(`
      set role authenticated;
      select set_config('request.jwt.claims', '{"sub":"${usuario}"}', false);
      select count(*) from public.${tabela} where organization_id = '${ORG}';
    `)
      .split("\n")
      .at(-1),
  );

beforeAll(() => {
  sql(`
    insert into auth.users (id, email) values
      ('${CLIENTE}', 'cliente-0728@invariant.test'),
      ('${GERENTE}', 'gerente-0728@invariant.test'),
      ('${DE_FORA}', 'fora-0728@invariant.test');
    insert into public.organizations (id, slug, legal_name, display_name) values
      ('${ORG}', 'inv-0728-a', 'Inv 0728 A', 'Inv A'),
      ('${OUTRA}', 'inv-0728-b', 'Inv 0728 B', 'Inv B');
    insert into public.user_organizations (user_id, organization_id, role, accepted_at) values
      ('${CLIENTE}', '${ORG}', 'agent', now()),
      ('${GERENTE}', '${ORG}', 'manager', now()),
      ('${DE_FORA}', '${OUTRA}', 'manager', now());
    insert into public.conteudo_pecas (organization_id, titulo, status)
      select '${ORG}', s, s from unnest(array['ideia', 'rascunho', 'em_revisao', 'aprovado', 'no_ar']) s;
    insert into public.conteudo_config (organization_id) values ('${ORG}');
    insert into public.conteudo_modelos_de_roteiro (organization_id, nome) values ('${ORG}', 'Meu');
  `);
});

describe("a peça crua é só da agência", () => {
  it.each(TABELAS)("%s: o cliente e quem é de outra empresa não leem nada", (tabela) => {
    expect(contar(CLIENTE, tabela)).toBe(0);
    expect(contar(DE_FORA, tabela)).toBe(0);
  });
  it("o gerente lê tudo", () => {
    expect(TABELAS.map((t) => contar(GERENTE, t))).toEqual([5, 1, 1]);
  });
});
