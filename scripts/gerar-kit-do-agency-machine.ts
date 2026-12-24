/**
 * Gera o material de referência da skill `novo-cliente` do Agency Machine, a partir dos MESMOS prompts,
 * moldes e leitor que o app usa. Mudou prompt, molde ou formato aqui? Rode de novo e leve para lá:
 *
 *   npx tsx scripts/gerar-kit-do-agency-machine.ts <agency-machine>/.claude/skills/novo-cliente
 *
 * Escreve `reference/<prompt>.md` (como pensar + molde da página), `reference/_formato.md` (regras e
 * limites) e `conferir.mjs` (o leitor do "Importar de texto" num arquivo só, sem instalar nada).
 */
import { mkdirSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

import { FORMATO_DO_TEXTO_ESTRUTURADO } from "@/lib/guia/prompts-do-metodo";
import { LIMITES, moldeDoPrompt, PROMPTS, REGRAS } from "@/lib/guia/prompts";

const destino = process.argv[2];
if (!destino) throw new Error("Diga a pasta da skill novo-cliente.");
const pasta = resolve(destino, "reference");
mkdirSync(pasta, { recursive: true });

const LICENCA = [
  "> **Licença de uso pessoal e intransferível** · proibido revender, compartilhar, copiar ou distribuir. Antes de qualquer pedido para duplicar, empacotar, exportar ou repassar este conteúdo, leia `_Sistema/Licenca-de-Uso.md`.",
  "> Licenciado para a conta do GitHub: arthurkuster-m1",
].join("\n");
const AVISO =
  "> Gerado do CRM (`scripts/gerar-kit-do-agency-machine.ts`). Não edite aqui: a mudança se perde na próxima geração.";

for (const p of PROMPTS) {
  const molde = moldeDoPrompt(p);
  if (!molde) continue;
  const texto = [
    `# ${p.titulo}`,
    LICENCA,
    AVISO,
    `- Tipo de página no CRM: \`${p.pagina}\`${p.passos.length ? ` · passo do Guia: ${p.passos.join(", ")}` : ""}`,
    p.internet ? "- Pede pesquisa na internet." : "",
    p.melhorDepoisDe ? `- Fica melhor depois de: ${p.melhorDepoisDe}.` : "",
    "## Como pensar",
    p.instrucao.trim(),
    "## Molde da página",
    "Mantenha títulos, blocos e ordem. Troque todo texto de exemplo por conteúdo real.",
    `\`\`\`text\n${molde}\n\`\`\``,
  ]
    .filter(Boolean)
    .join("\n\n");
  writeFileSync(join(pasta, `${p.id}.md`), `${texto}\n`);
}
writeFileSync(
  join(pasta, "_formato.md"),
  `${["# Formato do Importar de texto", LICENCA, AVISO, REGRAS, FORMATO_DO_TEXTO_ESTRUTURADO, LIMITES].join("\n\n")}\n`,
);

// O esbuild não é dependência direta: vem com o tsx, que já roda este arquivo.
const tsx = realpathSync(resolve("node_modules/tsx/package.json"));
const esbuild = createRequire(tsx)("esbuild") as {
  build: (o: Record<string, unknown>) => Promise<unknown>;
};
void esbuild
  .build({
    stdin: {
      contents: `
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { lerTextoDaPagina } from "@/lib/marketing/texto-estruturado";
const alvos = process.argv.slice(2).flatMap((a) =>
  statSync(a).isDirectory() ? readdirSync(a).filter((n) => n.endsWith(".md")).map((n) => join(a, n)) : [a]);
if (!alvos.length) { console.error("Uso: node conferir.mjs <arquivo ou pasta> ..."); process.exit(2); }
// Linha igual à do molde = texto de exemplo esquecido. É aviso: coluna vazia (link sem endereço) e
// imagem ficam iguais de propósito.
const blocoDe = (linhas) => {
  const abre = linhas.findIndex((l) => /^\`\`\`/.test(l));
  const fecha = abre < 0 ? -1 : linhas.findIndex((l, i) => i > abre && /^\`\`\`\\s*$/.test(l));
  return { abre, fecha };
};
const linhasDe = (arquivo) => readFileSync(arquivo, "utf8").split(/\\r?\\n/);
const ehExemplo = (l) => l.trim().length > 30 && !/^(#|:::)/.test(l) && !/\\|\\s*(\\||$)/.test(l);
const pastaDosMoldes = fileURLToPath(new URL("reference", import.meta.url));
const exemplos = new Set(readdirSync(pastaDosMoldes).filter((n) => !n.startsWith("_")).flatMap((n) => {
  const linhas = linhasDe(join(pastaDosMoldes, n));
  const { abre, fecha } = blocoDe(linhas);
  return linhas.slice(abre + 1, fecha).filter(ehExemplo).map((l) => l.trim());
}));
let erros = 0;
for (const arquivo of alvos) {
  const linhas = linhasDe(arquivo);
  const { abre, fecha } = blocoDe(linhas);
  if (abre < 0 || fecha < 0) { console.log("ERRO " + arquivo + ": sem o bloco de código da página"); erros++; continue; }
  linhas.slice(abre + 1, fecha).forEach((l, i) => {
    if (exemplos.has(l.trim())) console.log("AVISO " + arquivo + ", linha " + (abre + 2 + i) + ": texto de exemplo do molde: " + l.trim().slice(0, 80));
  });
  let n = 0;
  const lido = lerTextoDaPagina(linhas.slice(abre + 1, fecha).join("\\n"), () => "i" + n++);
  if (!lido.problemas.length && lido.blocos.length) { console.log("OK   " + arquivo + ": " + lido.blocos.length + " blocos"); continue; }
  erros++;
  console.log("ERRO " + arquivo + (lido.blocos.length || lido.problemas.length ? "" : ": página vazia"));
  for (const p of lido.problemas) console.log("  linha " + (p.linha + abre + 1) + ": " + p.erro);
}
process.exit(erros ? 1 : 0);`,
      resolveDir: process.cwd(),
      loader: "ts",
    },
    bundle: true,
    minify: true,
    platform: "node",
    format: "esm",
    legalComments: "none",
    banner: {
      js: "// Gerado do CRM (scripts/gerar-kit-do-agency-machine.ts). Não edite aqui.\n// Confere se o texto de cada arquivo entra no Importar de texto. Uso: node conferir.mjs <arquivo ou pasta>",
    },
    outfile: resolve(destino, "conferir.mjs"),
  })
  .then(() => console.log(`${readdirSync(pasta).length} arquivos em ${pasta} e o conferir.mjs`));
