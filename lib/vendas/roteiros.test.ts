import { describe, expect, it } from "vitest";

import { blocosDoModelo, padraoDoModelo } from "@/lib/agenda/modelos-de-atendimento";
import { lerDocumento } from "@/lib/anotacoes/documento";

import { METODOS } from "./metodos";
import { etapasDaReuniao, tecnicasDaEtapa } from "./reuniao";
import { documentoDasEtapas, etapasDoDocumento, etapasDoModelo } from "./roteiro";
import {
  apagarRoteiro,
  comRoteiro,
  gravarBiblioteca,
  guardarRoteiro,
  lerBiblioteca,
  roteiroPrincipal,
  roteiroSchema,
  roteirosNaTela,
} from "./roteiros";
import { ROTEIRO_BASICO, ROTEIROS_PRONTOS } from "./roteiros-prontos";
import { TECNICAS } from "./tecnicas";

const REUNIAO = { id: "t-reuniao", nome: "Reunião de vendas", slug: "reuniao" };
const OUTRA = { id: "t-outra", nome: "Apresentação", slug: "apresentacao" };
const CONSULTA = { id: "t-consulta", nome: "Consulta", slug: "consulta" };
const TIPOS = [REUNIAO, OUTRA, CONSULTA];
const doc = (titulo: string, fala: string) => documentoDasEtapas([{ titulo, falas: [fala] }]);
const blocos = padraoDoModelo("vendas").blocos;
const com = (porTipo: Record<string, unknown>, roteiros?: unknown) => ({
  fuso: "x",
  atendimento_por_tipo: porTipo,
  ...(roteiros ? { roteiros_de_venda: roteiros } : {}),
});

describe("os roteiros prontos", () => {
  it("há um para cada método, mais o básico, e cada um cabe na gravação", () => {
    expect(ROTEIROS_PRONTOS.flatMap((r) => r.metodo ?? [])).toEqual(METODOS.map((m) => m.id));
    for (const { id, nome, metodo, etapas } of ROTEIROS_PRONTOS) {
      const documento = documentoDasEtapas(etapas);
      const lido = roteiroSchema.parse(JSON.parse(JSON.stringify({ nome, metodo, documento })));
      expect(etapasDoDocumento(lido.documento), id).toEqual(etapas);
      expect(new Set(etapas.map((e) => e.titulo)).size, id).toBe(etapas.length);
    }
  });
  it("toda etapa traz técnicas, e as falas são simples e não supõem quem vende", () => {
    for (const r of ROTEIROS_PRONTOS) {
      for (const e of r.etapas)
        expect(tecnicasDaEtapa(TECNICAS, e.titulo).length, `${r.id} ${e.titulo}`).toBeGreaterThan(
          0,
        );
      expect(JSON.stringify(r)).not.toMatch(/—|obrigad[oa]|sincer[oa]\b|consultor|follow|script/i);
    }
  });
});

describe("a biblioteca", () => {
  it("nada gravado: a reunião usa o básico, o atendimento simples fica sem roteiro", () => {
    const b = lerBiblioteca({}, TIPOS);
    expect(b.roteiros).toEqual([]);
    expect(b.modelos[REUNIAO.id]!.roteiro_id).toBe(ROTEIRO_BASICO);
    expect(b.modelos[CONSULTA.id]!.roteiro_id).toBeNull();
    expect(gravarBiblioteca({ fuso: "x" }, b, b)).toEqual({
      fuso: "x",
      roteiros_de_venda: [],
      atendimento_por_tipo: {},
    });
  });

  it("o texto que estava dentro do tipo vira um roteiro com o id do tipo, e nada se perde", () => {
    const texto = doc("Abertura", "Bom dia!");
    const passos = [{ titulo: "Oi", dica: "Fale oi" }];
    const settings = com({
      [REUNIAO.id]: { modelo: "vendas", blocos, roteiro: [], blocos_do_modelo: texto },
      [OUTRA.id]: { modelo: "vendas", blocos, roteiro: passos },
      [CONSULTA.id]: {
        modelo: "padrao",
        blocos_do_modelo: documentoDasEtapas([{ titulo: "Queixa", falas: [] }]),
      },
      "tipo-que-nao-existe-mais": { modelo: "vendas" },
    });
    const b = lerBiblioteca(settings, TIPOS);
    expect(b.roteiros.map((r) => [r.id, r.nome])).toEqual(TIPOS.map((t) => [t.id, t.nome]));
    expect(etapasDoModelo(b.modelos[REUNIAO.id]!)).toEqual([
      { titulo: "Abertura", falas: ["Bom dia!"] },
    ]);
    expect(etapasDoModelo(b.modelos[OUTRA.id]!)).toEqual([{ titulo: "Oi", falas: ["Fale oi"] }]);
    const gravado = gravarBiblioteca(settings, b, b);
    expect(gravado.atendimento_por_tipo).toMatchObject({
      [REUNIAO.id]: { modelo: "vendas", blocos, roteiro_id: REUNIAO.id },
      "tipo-que-nao-existe-mais": { modelo: "vendas" },
    });
    // Depois de gravada no formato novo, lê igual.
    expect(lerBiblioteca(JSON.parse(JSON.stringify(gravado)), TIPOS)).toEqual(b);
  });

  it("as dicas do app salvas sem mudar não são um roteiro da empresa; o texto apagado fica vazio", () => {
    const dicas = blocosDoModelo(padraoDoModelo("vendas"));
    const b = lerBiblioteca(
      com({
        [REUNIAO.id]: { modelo: "vendas", blocos, blocos_do_modelo: dicas },
        [OUTRA.id]: { modelo: "vendas", blocos, blocos_do_modelo: [] },
      }),
      TIPOS,
    );
    expect(b.roteiros).toEqual([]);
    expect(b.modelos[REUNIAO.id]!.roteiro_id).toBe(ROTEIRO_BASICO);
    expect(b.modelos[OUTRA.id]!.roteiro_id).toBeNull();
  });

  it("um roteiro serve a vários tipos, e editar uma vez vale em todos e na reunião", () => {
    const antes = lerBiblioteca({}, TIPOS);
    let b = guardarRoteiro(antes, {
      id: "r1",
      nome: "Meu",
      metodo: "spin",
      documento: doc("Abertura", "Oi"),
    });
    const modelos = { ...b.modelos };
    for (const t of [REUNIAO, OUTRA]) modelos[t.id] = comRoteiro(modelos[t.id]!, "r1", b.roteiros);
    let settings = gravarBiblioteca({}, antes, { ...b, modelos });
    expect(settings.atendimento_por_tipo).toEqual({
      [REUNIAO.id]: { modelo: "vendas", blocos, roteiro_id: "r1" },
      [OUTRA.id]: { modelo: "vendas", blocos, roteiro_id: "r1" },
    });
    b = lerBiblioteca(settings, TIPOS);
    settings = gravarBiblioteca(
      settings,
      b,
      guardarRoteiro(b, { ...b.roteiros[0]!, documento: doc("Abertura", "Olá") }),
    );
    const depois = lerBiblioteca(settings, TIPOS);
    for (const t of [REUNIAO, OUTRA])
      expect(etapasDaReuniao(null, depois.modelos[t.id]!)).toEqual([
        { titulo: "Abertura", falas: ["Olá"] },
      ]);
    // A página do compromisso abre com as falas e o espaço de anotações, que não vira etapa.
    const pagina = lerDocumento(blocosDoModelo(depois.modelos[REUNIAO.id]!));
    expect(pagina.at(-2)?.content?.[0]?.text).toBe("Anotações");
    const tela = roteirosNaTela({ ...depois, tipos: TIPOS });
    expect(tela.meus[0]!.tipos.map((t) => t.id)).toEqual([REUNIAO.id, OUTRA.id]);
    expect(roteiroPrincipal({ ...depois, tipos: TIPOS }).id).toBe("r1");
  });

  it("apagar: quem usava volta para o básico, também se o vínculo ficou solto", () => {
    const settings = com({ [REUNIAO.id]: { modelo: "vendas", blocos, roteiro_id: "r1" } }, [
      { id: "r1", nome: "Meu", metodo: "x", documento: doc("A", "Oi") },
      { torto: true },
    ]);
    const b = lerBiblioteca(settings, TIPOS);
    expect(b.roteiros).toHaveLength(1);
    const depois = apagarRoteiro(b, "r1");
    expect(depois.roteiros).toEqual([]);
    expect(depois.modelos[REUNIAO.id]!.roteiro_id).toBe(ROTEIRO_BASICO);
    expect(
      lerBiblioteca({ ...settings, roteiros_de_venda: [] }, TIPOS).modelos[REUNIAO.id]!.roteiro_id,
    ).toBe(ROTEIRO_BASICO);
    expect(roteiroPrincipal({ ...depois, tipos: TIPOS }).id).toBe(ROTEIRO_BASICO);
  });
});
