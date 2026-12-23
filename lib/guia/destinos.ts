/**
 * PARA ONDE CADA TAREFA LEVA — funções PURAS. A trilha diz "onde fazer" em português ("Estratégia ›
 * Mapeamento do funil; Agenda"); aqui isso vira o endereço da tela do app, para o botão "Abrir"
 * levar direto ao lugar onde se preenche. O que não é do app ("Fora do sistema", "Manual") fica sem
 * endereço. O Voltar do app traz a pessoa de volta ao Guia (`comRetornoAoGuia`).
 */
import { passoPorId } from "./catalogo";
import { configuracoesDoPasso, hrefDaConfiguracao } from "./configurar";
import type { AcaoDaTrilha, ConfiguracaoDaAcao } from "./trilha";

export interface Destino {
  rotulo: string;
  /** `null` = não é uma tela do app (só texto). */
  href: string | null;
}

const ESTRATEGIA = "/app/marketing/estrategia";
/** O funil mora dentro da campanha: este endereço leva à campanha mais recente, na aba do funil. */
export const FUNIL_DA_CAMPANHA = "/app/guia/ir/funil";
const ROTULO_DO_FUNIL = "Campanhas › Funil de conversão";

/** O rótulo como a trilha escreve → a tela. A comparação ignora maiúsculas e o que vem entre parênteses. */
const ROTULOS: Record<string, string | null> = {
  estratégia: ESTRATEGIA,
  "estratégia › mapeamento do funil": `${ESTRATEGIA}/mapeamento-do-funil`,
  "estratégia › posicionamento": `${ESTRATEGIA}/posicionamento-zmot`,
  "estratégia › identidade da marca": `${ESTRATEGIA}/identidade-da-marca`,
  "estratégia › persona ou concorrência": `${ESTRATEGIA}/estudo-de-persona`,
  "estratégia › estudo de persona": `${ESTRATEGIA}/estudo-de-persona`,
  "estratégia › análise de concorrência": `${ESTRATEGIA}/analise-de-concorrencia`,
  "estratégia › planejamento empresarial": `${ESTRATEGIA}/planejamento-empresarial`,
  "estratégia › produtos e ofertas": `${ESTRATEGIA}/produtos-e-ofertas`,
  "estratégia › estratégias": `${ESTRATEGIA}/estrategia-de-marketing`,
  "estratégia › páginas": ESTRATEGIA,
  campanhas: "/app/marketing/geracao-de-demanda",
  "campanhas › criativos": "/app/guia/ir/criativos",
  "campanhas › cadastro": "/app/guia/ir/cadastro",
  "campanhas › cadastro (lp)": "/app/guia/ir/cadastro",
  "campanhas › abordagens": "/app/guia/ir/abordagem",
  "formulário e página de captura": "/app/marketing/geracao-de-demanda",
  cronograma: "/app/marketing/cronograma",
  "marketing › cronograma": "/app/marketing/cronograma",
  "cronograma › link público": "/app/marketing/cronograma",
  dashboards: "/app/marketing/dashboards",
  "marketing › dashboards": "/app/marketing/dashboards",
  "dashboards › business": "/app/marketing/dashboards",
  "dashboards › atendimento": "/app/marketing/dashboards",
  "dashboards › tráfego pago": "/app/marketing/dashboards",
  "dashboards › prospecção": "/app/marketing/dashboards",
  "dashboards (manual por enquanto)": "/app/marketing/dashboards",
  tarefas: "/app/tarefas",
  agenda: "/app/agenda",
  equipe: "/app/team",
  conexões: "/app/connections",
  "conexões › whatsapp": "/app/connections",
  finanças: "/app/financas",
  "respostas rápidas": "/app/templates",
  automações: "/app/automacoes",
  anotações: "/app/anotacoes",
  "agentes de ia": "/app/ai/agents",
  "configurações › distribuição de atendimento": "/app/settings/atendimento",
  distribuição: "/app/settings/atendimento",
  crm: "/app/clientes",
  "crm › métricas": "/app/vendas",
  "crm › vendas": "/app/vendas",
  "crm › funis": FUNIL_DA_CAMPANHA,
  "crm › oportunidades": "/app/clientes",
  "crm › radar": "/app/clientes",
  "crm › anotações": "/app/anotacoes",
  "crm › importar leads": "/app/clientes/importar",
  "crm › prospecção": "/app/prospecting",
  prospecção: "/app/prospecting",
  "guia › motores": "/app/guia?aba=guia",
  "guia › ideias": "/app/guia?aba=ideias",
  "guia › aprendizados": "/app/guia?aba=ideias",
  "guia › estudos": "/app/guia?aba=estudos",
  "guia › dossiê": "/app/guia?aba=dossie",
  "guia › perguntas iniciais": "/app/guia?aba=fase0",
  "motor genérico": null,
  manual: null,
  "fora do sistema": null,
};

const normalizar = (t: string) =>
  t
    .replace(/\(hoje pausada\)/i, "")
    .trim()
    .toLowerCase();

/** "Estratégia › Persona ou Concorrência; Agenda" → um destino por parte. */
export function destinosDoTexto(onde: string): Destino[] {
  return onde
    .split(";")
    .map((parte) => parte.trim())
    .filter(Boolean)
    .map((rotulo) => ({ rotulo, href: ROTULOS[normalizar(rotulo)] ?? null }));
}

export const destinosDaAcao = (acao: Pick<AcaoDaTrilha, "onde" | "href">): Destino[] =>
  // O link que a agência pôs na configuração do Guia manda; sem ele, vale o "onde fazer".
  acao.href ? [{ rotulo: acao.onde || "Abrir", href: acao.href }] : destinosDoTexto(acao.onde);

/** Destinos que não vêm de um passo do catálogo nem do "onde" da ação: configuração a configuração. */
const POR_CONFIGURACAO: Record<string, Destino[]> = {
  "F1.ON.01.c1": [{ rotulo: "Guia › Perguntas iniciais", href: "/app/guia?aba=fase0" }],
  "F1.ON.06.c2": [{ rotulo: "Conexões", href: "/app/connections" }],
  "F1.ON.06.c3": [{ rotulo: "Conexões", href: "/app/connections" }],
  "F1.ON.06.c4": [{ rotulo: "Fora do sistema", href: null }],
  "F1.ON.06.c5": [{ rotulo: "Fora do sistema", href: null }],
  "F1.MK.01.c3": [{ rotulo: ROTULO_DO_FUNIL, href: FUNIL_DA_CAMPANHA }],
  "F1.MK.01.c4": [{ rotulo: ROTULO_DO_FUNIL, href: FUNIL_DA_CAMPANHA }],
  "F1.MK.03.c3": [{ rotulo: "Fora do sistema", href: null }],
  "F1.MK.08.c3": [{ rotulo: "Cronograma › link público", href: "/app/marketing/cronograma" }],
  "F1.VE.01.c3": [{ rotulo: "Follow-ups", href: "/app/ai/followups" }],
  "F1.VE.01.c8": [{ rotulo: "Fora do sistema", href: null }],
  "F1.VE.01.c13": [{ rotulo: "Conexões", href: "/app/connections" }],
  "F1.VE.04.c1": [{ rotulo: "CRM › Importar leads", href: "/app/clientes/importar" }],
  "F1.VE.04.c2": [{ rotulo: "CRM", href: "/app/clientes" }],
  "F1.VE.04.c3": [{ rotulo: "Equipe e papéis", href: "/app/guia/configurar/equipe" }],
};

const ABA_DA_CAMPANHA_POR_PASSO: Record<string, Destino> = {
  P51: { rotulo: "Campanhas › Criativos", href: "/app/guia/ir/criativos" },
  P52: { rotulo: "Campanhas › Cadastro", href: "/app/guia/ir/cadastro" },
  P53: { rotulo: "Campanhas › Cadastro", href: "/app/guia/ir/cadastro" },
  P54: { rotulo: "Campanhas › Abordagem", href: "/app/guia/ir/abordagem" },
};

/**
 * Para onde a configuração leva: o destino próprio dela; senão o do passo do Guia que a detecta (é a
 * tela que o app olha para dizer "feito"); senão os destinos da ação.
 */
export function destinosDaConfiguracao(
  c: Pick<ConfiguracaoDaAcao, "id" | "passo" | "href">,
  acao: Pick<AcaoDaTrilha, "onde" | "href">,
): Destino[] {
  // O link posto pela agência na subtarefa vem antes de qualquer regra do código.
  if (c.href) return [{ rotulo: "Abrir", href: c.href }];
  const proprio = POR_CONFIGURACAO[c.id];
  if (proprio) return proprio;
  // Há uma página de configuração DENTRO do Guia para este passo: ela vem primeiro.
  const noGuia = configuracoesDoPasso(c.passo);
  if (noGuia.length > 0) {
    return noGuia.map((g) => ({ rotulo: g.titulo, href: hrefDaConfiguracao(g.chave) }));
  }
  // Criativos, campanha, dados da Meta e abordagem: abas da campanha mais recente.
  const daCampanha = c.passo ? ABA_DA_CAMPANHA_POR_PASSO[c.passo] : undefined;
  if (daCampanha) return [daCampanha];
  // Funil e próximo passo por etapa: editam-se no funil da campanha, não numa tela solta do CRM.
  if (c.passo === "P40" || c.passo === "P41") {
    return [{ rotulo: ROTULO_DO_FUNIL, href: FUNIL_DA_CAMPANHA }];
  }
  const doPasso = c.passo ? passoPorId(c.passo)?.onde : undefined;
  if (doPasso) return [{ rotulo: doPasso.rotulo, href: doPasso.href }];
  return destinosDaAcao(acao);
}
