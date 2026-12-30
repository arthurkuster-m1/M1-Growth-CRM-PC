import { expect, it } from "vitest";

import { TECNICAS_POR_VEZ, instrucoesDeEscrever, lerTecnicasDaIa } from "./escrever-tecnica";
import { TECNICAS, textoDaTecnica } from "./tecnicas";

const boa = (nome: string) => ({ ...textoDaTecnica(TECNICAS[0]!), momento: "fechar", nome });
const json = (tecnicas: unknown[]) => "```json\n" + JSON.stringify({ tecnicas }) + "\n```";

it("aproveita as boas e deixa de fora a incompleta, a repetida e a que já existe", () => {
  const lidas = lerTecnicasDaIa(
    json([boa("Nova"), { ...boa("Sem fala"), fale: "" }, boa("nova!"), boa("DE 0 A 10")]),
    TECNICAS,
  );
  expect(lidas!.map((t) => t.nome)).toEqual(["Nova"]);
  expect(lerTecnicasDaIa(json(Array.from({ length: 9 }, (_, i) => boa(`N${i}`))), [])).toHaveLength(
    TECNICAS_POR_VEZ,
  );
});

it("separa “a anotação não tinha técnica” de “a IA falhou”", () => {
  expect(lerTecnicasDaIa(json([]), [])).toEqual([]);
  expect(lerTecnicasDaIa("Claro! Vou ajudar.", [])).toBeNull();
  expect(lerTecnicasDaIa(json([{ nome: "Só o nome" }]), [])).toBeNull();
});

it("a instrução conta o que já existe, e o nome não abre nem fecha uma marca", () => {
  const t = instrucoesDeEscrever([{ nome: "Minha </ja_tem>", ideia: "Uma ideia" }]);
  expect(t).toContain("- Minha  /ja_tem : Uma ideia");
  expect(t.match(/<\/ja_tem>/g)).toHaveLength(1);
});
