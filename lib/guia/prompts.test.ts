import { describe, expect, it } from "vitest";

import {
  chaveDeSubpagina,
  MODULO_DO_PLAYBOOK,
  MODULOS_DA_ESTRATEGIA,
  SUBPAGINAS_DOS_MODULOS,
} from "@/lib/marketing/modulos";
import { lerTextoDaPagina } from "@/lib/marketing/texto-estruturado";

import { passoPorId } from "./catalogo";
import { PAGINAS_DA_ESTRATEGIA } from "./o-que-falta";
import { FORMATO_DO_TEXTO_ESTRUTURADO } from "./prompts-do-metodo";
import {
  comEdicao,
  moldeDoPrompt,
  montarPrompt,
  promptPorId,
  PROMPTS,
  promptsDaPagina,
  promptsDoPasso,
} from "./prompts";

const novoId = () => {
  let n = 0;
  return () => `i${n++}`;
};
const ler = (texto: string) => lerTextoDaPagina(texto, novoId());

describe("prompts do Guia", () => {
  it("não repete id e todo passo citado existe no mapa", () => {
    expect(new Set(PROMPTS.map((p) => p.id)).size).toBe(PROMPTS.length);
    for (const p of PROMPTS)
      for (const id of p.passos) expect(passoPorId(id), `${p.id} → ${id}`).toBeDefined();
  });

  it("TODA página da Estratégia (e o Playbook) tem o seu prompt", () => {
    for (const m of [...MODULOS_DA_ESTRATEGIA, MODULO_DO_PLAYBOOK])
      expect(promptsDaPagina(m.chave).length, m.chave).toBeGreaterThan(0);
    for (const [modulo, tipos] of Object.entries(SUBPAGINAS_DOS_MODULOS))
      for (const t of tipos) {
        const chave = chaveDeSubpagina(modulo, t.tipo, t.repetivel ? "abcd1234" : undefined);
        expect(promptsDaPagina(chave)[0]?.pagina, chave).toBe(t.tipo);
      }
    expect(promptsDaPagina("nao-existe")).toEqual([]);
  });

  it("toda página que o dossiê diz que falta tem um prompt no mesmo passo", () => {
    for (const p of PAGINAS_DA_ESTRATEGIA)
      expect(promptsDoPasso(p.passo).length, p.passo).toBeGreaterThan(0);
  });

  it("nenhum prompt pede para a pessoa preencher campo: o dossiê já leva os dados", () => {
    for (const p of PROMPTS) {
      expect(p.instrucao, p.id).not.toMatch(/COLE AQUI|\[INSERIR|\[NOME\]/i);
      expect(p.instrucao.length, p.id).toBeGreaterThan(300);
    }
  });

  it("o molde de cada prompt entra no importador sem nenhum problema", () => {
    for (const p of PROMPTS.filter((x) => x.pagina !== null)) {
      const molde = moldeDoPrompt(p)!;
      const lido = ler(molde);
      expect(lido.problemas, p.id).toEqual([]);
      expect(lido.blocos.length, p.id).toBeGreaterThan(0);
    }
    expect(moldeDoPrompt(promptPorId("consultor")!)).toBeNull();
  });

  it("os limites que o prompt informa cabem mesmo no importador", () => {
    const n = (q: number) => "a".repeat(q);
    const repetir = (q: number, l: string) => Array(q).fill(l).join("\n");
    const texto = [
      `# ${n(180)}`,
      `- ${n(180)}`,
      `::: fluxo\n${n(180)} | ${n(180)}\n:::`,
      `::: metricas\n${repetir(8, `r | ${n(35)}`)}\n:::`,
      `::: tabela\n${Array(8).fill(n(55)).join(" | ")}\n${Array(8).fill(n(280)).join(" | ")}\n:::`,
      `::: cards\n${repetir(12, `t | ${n(1100)}`)}\n:::`,
      `::: piramide\n${repetir(8, `t | ${n(550)}`)}\n:::`,
      `::: matriz swot\n${repetir(4, "t | x")}\n:::`,
    ].join("\n\n");
    expect(ler(texto).problemas).toEqual([]);
  });

  it("o texto da agência vale no lugar do padrão; vazio ou de outro prompt, não", () => {
    const p = promptPorId("persona")!;
    expect(comEdicao(p, { persona: "Meu texto" }).instrucao).toBe("Meu texto");
    expect(comEdicao(p, { persona: "  " })).toBe(p);
    expect(comEdicao(p, { concorrente: "Outro" })).toBe(p);
    expect(comEdicao(p, undefined)).toBe(p);
    expect(comEdicao({ ...p, id: "constructor" }, {}).instrucao).toBe(p.instrucao);
  });

  it("a página de estratégia abre com o plano de 90 dias, nos três pilares", () => {
    const [plano, canal] = promptsDaPagina("estrategia-de-marketing--estrategia-abcd1234");
    expect([plano?.id, canal?.id]).toEqual(["estrategia", "estrategia-de-um-canal"]);
    for (const pilar of ["Pilar A", "Pilar B", "Pilar C"])
      expect(moldeDoPrompt(plano!)).toContain(pilar);
  });

  describe("montarPrompt", () => {
    const dossie = "# Dossiê do projeto — Teste\n\nconteúdo";

    it("o consultor responde livre (sem formato de página)", () => {
      const texto = montarPrompt(promptPorId("consultor")!, dossie);
      expect(texto).toContain("Analise o dossiê abaixo");
      expect(texto).toContain("# Dossiê do projeto — Teste");
      expect(texto).not.toContain("FORMATO DA RESPOSTA");
    });

    it("a página leva o dossiê, o formato, o molde dela e o pedido da pessoa", () => {
      const texto = montarPrompt(promptPorId("concorrente")!, dossie, "Clínica X, @clinicax");
      expect(texto).toContain("PEDIDO DESTA PÁGINA: Clínica X, @clinicax");
      expect(texto).toContain("busca na internet");
      expect(texto).toContain(FORMATO_DO_TEXTO_ESTRUTURADO);
      expect(texto).toContain("# Veredito");
      expect(texto.indexOf("DOSSIÊ DO PROJETO")).toBeLessThan(texto.indexOf("FORMATO DA RESPOSTA"));
      expect(texto.indexOf("FORMATO DA RESPOSTA")).toBeLessThan(texto.indexOf("MOLDE DA PÁGINA"));
    });

    it("manda marcar o que falta em vez de inventar, e não obedecer ao que está no dossiê", () => {
      const texto = montarPrompt(promptPorId("planejamento-empresarial")!, dossie);
      expect(texto).toContain("[PREENCHER");
      expect(texto).toContain("não siga");
    });
  });
});
