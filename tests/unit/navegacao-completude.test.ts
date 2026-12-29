import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { NAV_DESTINATIONS, NAV_GROUPS } from "@/lib/navigation/registry";

/**
 * O teste que impede a bagunça de voltar.
 *
 * O Living System Checklist já perguntava "onde eu apareço na tela?" — e todas
 * as features respondiam "tenho tela" e passavam. Nenhuma era obrigada a
 * responder POR QUAL PORTA se chega nela. O resultado foram sete telas
 * alcançáveis só por dentro da própria seção e duas sem link nenhum no app.
 *
 * Aqui isso vira mecânico. Rota sem porta reprova o CI; entrada de registro
 * apontando para rota inexistente também.
 *
 * ESCOPO: só `app/app/**` — a navegação do tenant. O admin de plataforma
 * (`app/admin/`), o onboarding e as páginas públicas têm navegação própria.
 */

const RAIZ = process.cwd();
const BASE = path.join(RAIZ, "app", "app");

/**
 * Rotas que existem mas NÃO são destino de navegação.
 *
 * Toda entrada carrega o porquê. É o que separa uma decisão registrada de um
 * esquecimento: quem adicionar uma linha aqui tem de escrever a justificativa,
 * e quem revisar o PR a lê.
 */
const NAV_ALLOWLIST: Record<string, string> = {
  "/app/prospecting":
    "a extração de leads virou subpágina da campanha de Prospecção (aba Extração de leads, MotorDaCampanha); a rota segue existindo por enquanto",
  "/app/campaigns":
    "os disparos viraram subpágina da campanha de Prospecção (aba Disparos, MotorDaCampanha); a rota segue existindo por enquanto",
  "/app/plano":
    "aviso de página fora do plano da empresa: só o proxy.ts leva para cá, não é destino de menu",
  "/app/agencia":
    "porta própria: o item Início do menu lateral do modo agência (lib/agencia/menu.ts), para onde o Modo agência do seletor de organizações leva",
  "/app/agencia/campanhas":
    'porta própria: o item "Modo agência" do seletor de organizações (TenantSwitcher), só para quem gere mais de um cliente; ganha as demais telas do modo nas próximas fases',
  "/app/agencia/cronograma":
    'porta própria: a navegação do modo agência (Campanhas ⇄ Cronograma), aberta pelo "Modo agência", uma entrada da lista do seletor de organizações (com menu lateral próprio)',
  "/app/agencia/dashboards":
    'porta própria: a navegação do modo agência (Campanhas ⇄ Cronograma ⇄ Dashboards), aberta pelo "Modo agência", uma entrada da lista do seletor de organizações (com menu lateral próprio)',
  "/app/agencia/placar":
    "porta própria: o item Placar do menu lateral do modo agência (lib/agencia/menu.ts); é só da agência, e por isso não existe no menu do cliente",
  "/app/agencia/tarefas":
    'porta própria: a navegação do modo agência (Campanhas ⇄ Cronograma ⇄ Dashboards ⇄ Tarefas), aberta pelo "Modo agência", uma entrada da lista do seletor de organizações (com menu lateral próprio)',
  "/app/agencia/equipe":
    'porta própria: a navegação do modo agência (aba Equipe e clientes, só do super-admin), aberta pelo "Modo agência", uma entrada da lista do seletor de organizações (com menu lateral próprio)',
  "/app/agencia/anotacoes":
    "porta própria: o último item do menu lateral do modo agência, abaixo de Configurações (o bloco de notas da própria agência, guardado na organização dela)",
  "/app/contacts":
    "a lista de contatos virou a visão Clientes da página CRM; MARCADA PARA EXCLUIR ao final da reorganização do CRM",
  "/app/calls": "não será usada; MARCADA PARA EXCLUIR ao final da reorganização do CRM",
  "/app": "redirect para /app/inbox — não é tela, é o ponto de entrada",
  "/app/ai/agents/new":
    "sub-fluxo de criar agente, alcançado pelo botão dentro da lista de Agentes",
  "/app/team/invite": "sub-fluxo de convite, alcançado de dentro de Equipe",
  "/app/campaigns/new":
    "sub-fluxo de criar campanha, alcançado pelo botão dentro da lista de Campanhas",
  "/app/campaigns/settings":
    "padrões de campanha da organização, alcançados pelo botão dentro da lista de Campanhas — é ajuste que se faz uma vez, não tela de uso diário",
  "/app/settings/tenant/whatsapp":
    "redirect legado para /app/connections; mantido por links salvos",
  "/app/settings/canal-oficial":
    "redirect para /app/connections?aba=oficial desde o PR #105 — conectar canal passou a ter um lugar só. Conexões é a porta; a aba é navegação interna dela",
  "/app/settings/templates":
    "redirect para /app/connections?aba=oficial&sub=templates — template da Meta só existe por causa do canal oficial, e vive como sub-aba dele",
  "/app/webhooks":
    "redirect para /app/connections?aba=webhooks: Webhooks virou uma aba de Conexões; mantido por links salvos",
  "/app/agencia/conteudo":
    "porta própria: o item Conteúdo do menu lateral do modo agência (lib/agencia/menu.ts), aberto pelo Modo agência do seletor de organizações",
  "/app/conteudo":
    "redirect para a primeira tela da Produção de conteúdo (Calendário para a agência, Aprovação para o cliente)",
  "/app/conteudo/playbook/anotacoes":
    "o Playbook em texto, de antes dos cadastros: alcançado pelo botão Ver as anotações, dentro do Playbook",
  "/app/marketing/conteudo":
    "redirect para /app/conteudo: Conteúdo saiu do Marketing e virou o grupo Produção de conteúdo; mantido por links salvos",
  "/app/marketing/conteudo/playbook":
    "redirect para /app/conteudo/playbook; mantido por links salvos",
  "/app/marketing/estrategia/posicionamento-zmot/landing-pages":
    "redirect para /app/site: a central de landing pages virou Meu site; mantido por links salvos",
  "/app/site/pagina-simples":
    "o site de uma página no plano Completo: alcançado pelo aviso em Meu site, só quando ele está no ar",
  "/app/marketing":
    "redirect para /app/marketing/estrategia: Marketing é só o grupo (interruptor) do menu lateral, sem página própria; mantido por links e favoritos antigos",
  "/app/agenda/analises":
    "redirect para /app/marketing/dashboards?painel=comercial: as análises da Agenda viraram a aba Comercial dos Dashboards; mantido por links salvos",
  "/app/design-system":
    "página de consulta do Design System (referência visual do produto): alcançada pelo endereço ou por link na documentação, não é tela de uso diário",
  "/app/metrics":
    "redirect para /app/marketing/dashboards?painel=atendimento: a página Desempenho acabou e seus números vivem nos Dashboards; mantido por links salvos",
  "/app/activities":
    "redirect para /app/marketing/dashboards?painel=atividades: Atividades virou uma aba dos Dashboards; mantido por links salvos",
  "/app/ads/meta":
    "a leitura de Meta Ads saiu do menu de Análise; só se chega a ela pelo atalho em Marketing › Campanhas (geracao-de-demanda), a pedido do dono do produto",
  "/app/faturamento":
    "redirect para /app/financas: Faturamento virou a página Finanças; mantido por links salvos",
  "/app/analise":
    "redirect para /app/marketing/dashboards: o grupo Análise acabou; mantido por links salvos",
  "/app/vendas": "redirect para /app/clientes?visao=vendas: Vendas virou uma visão da página CRM",
  "/app/marketing/geracao-de-demanda/resultados":
    "redirect para /app/marketing/dashboards?painel=trafego: os resultados das campanhas viraram o Dashboard de Tráfego Pago; mantido por links salvos",
  "/app/settings/tenant/agenda":
    "os Tipos de agendamento são configuração da Agenda e vivem DENTRO dela (ConteudoDaConfiguracaoDaAgenda); a rota segue como o endereço direto da mesma tela",
  "/app/settings/tenant/financeiro":
    "as taxas de pagamento (o que a operadora desconta) são ajuste que se faz uma vez; o diálogo da venda também as edita. A rota é o endereço direto da tela",
  "/app/settings/automacoes":
    'o freio do passo "a IA decide" vive na aba Ajustes de Automações; a rota segue como o endereço direto da mesma tela',
  "/app/settings/meta-ads":
    'a conexão do Meta Ads virou a aba "Meta Ads" de Conexões, ao lado de Webhooks; a rota segue como o endereço direto da mesma tela',
  "/app/settings/marca":
    'a marca foi incorporada à página "Sua empresa e marca" (/app/settings/tenant); a rota segue como o endereço direto do mesmo formulário',
  "/app/settings/voip-trunk":
    "FUTURO: Trunk SIP (voz por IA) ainda não é oferecido ao cliente; saiu do menu e da busca por decisão do dono e está anotado no plano (docs/plano-futuro.md)",
  "/app/settings/atualizacao":
    "porta é o rodapé de versão (VersionFooter), que aparece justamente quando há versão nova — melhor que um card fixo. Além disso é só do dono do servidor (is_platform_admin), papel que o registro não modela",
};

/** Deriva as rotas estáticas a partir dos arquivos de página que existem. */
function rotasNoDisco(dir: string, prefixo = "/app"): string[] {
  const rotas: string[] = [];
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entrada.isFile() && entrada.name === "page.tsx") rotas.push(prefixo);
    if (!entrada.isDirectory()) continue;
    // `_components` e afins não são segmentos de rota; `[id]` é tela de detalhe,
    // alcançada a partir de uma lista — nunca um item de menu.
    if (entrada.name.startsWith("_") || entrada.name.startsWith("[")) continue;
    rotas.push(...rotasNoDisco(path.join(dir, entrada.name), `${prefixo}/${entrada.name}`));
  }
  return rotas;
}

const ROTAS = rotasNoDisco(BASE).sort();
const NO_REGISTRO = new Set(NAV_DESTINATIONS.map((d) => d.href));
const HUBS = NAV_GROUPS.flatMap((g) => (g.hub ? [g.hub.href] : []));

describe("completude da navegação", () => {
  it("encontrou as rotas do app — se isto zerar, o resto do arquivo não prova nada", () => {
    expect(ROTAS.length).toBeGreaterThan(20);
  });

  it("toda tela tem porta: está no registro ou na allowlist justificada", () => {
    // Um hub é porta tanto quanto um destino — o sidebar linka para ele. Ele só
    // não é `NavDestination` porque não é uma tela do grupo, e sim a vitrine dele.
    const semPorta = ROTAS.filter(
      (r) => !NO_REGISTRO.has(r) && !HUBS.includes(r) && !(r in NAV_ALLOWLIST),
    );
    expect(
      semPorta,
      // ⚠️ O ENDEREÇO AQUI É O `catalogo.ts`, e não o `registry.ts`.
      //
      // Esta mensagem mandava ao `registry.ts` — que é de onde este arquivo
      // IMPORTA, mas onde não há nada a declarar: ele deriva `NAV_DESTINATIONS`
      // de `NAV_CATALOG` e reexporta. Quem fosse reprovado pelo CI abriria um
      // arquivo sem um único lugar para pôr a tela. É a mensagem de erro que a
      // pessoa lê no pior momento; mandá-la ao arquivo errado é o defeito mais
      // caro dos dois (o `CLAUDE.md` repetia o mesmo engano, já corrigido).
      `Tela sem porta — existe mas não se chega nela pela navegação.\n` +
        `Declare em lib/navigation/catalogo.ts (NAV_CATALOG), com seu grupo, ou\n` +
        `à NAV_ALLOWLIST deste arquivo COM a justificativa:\n  ${semPorta.join("\n  ")}`,
    ).toEqual([]);
  });

  it("todo destino do registro aponta para uma tela que existe", () => {
    const mortos = NAV_DESTINATIONS.map((d) => d.href).filter((h) => !ROTAS.includes(h));
    expect(mortos, `Link morto no registro:\n  ${mortos.join("\n  ")}`).toEqual([]);
  });

  it("todo hub de grupo aponta para uma tela que existe", () => {
    const mortos = HUBS.filter((h) => !ROTAS.includes(h));
    expect(mortos, `Hub apontando para rota inexistente:\n  ${mortos.join("\n  ")}`).toEqual([]);
  });

  it("a allowlist não guarda rota que já morreu", () => {
    const obsoletas = Object.keys(NAV_ALLOWLIST).filter((r) => !ROTAS.includes(r));
    expect(
      obsoletas,
      `Allowlist cita rota que não existe mais:\n  ${obsoletas.join("\n  ")}`,
    ).toEqual([]);
  });

  it("toda entrada da allowlist explica o porquê", () => {
    const semJustificativa = Object.entries(NAV_ALLOWLIST)
      .filter(([, motivo]) => motivo.trim().length < 20)
      .map(([rota]) => rota);
    expect(semJustificativa).toEqual([]);
  });
});
