/**
 * OS PLANOS DA EMPRESA — o que cada um abre. Fonte única: menu, páginas, APIs e chaves de acesso
 * leem daqui.
 *
 *  - `completo`: tudo (o que toda empresa tinha antes dos planos).
 *  - `essencial`: Início, Agenda, Inbox, Clientes e Meu site, mais o que essas telas precisam para
 *    funcionar (equipe, perfil, dados da empresa, LGPD).
 *
 * A lista é do que o Essencial PODE, e não do que não pode: área nova nasce fechada para ele até
 * alguém incluí-la aqui. Trocar de plano nunca apaga dado: só abre ou fecha portas.
 *
 * Módulo puro (sem `next/*` nem banco): roda no proxy, no servidor e no navegador.
 */
import type { NavDestinationId } from "@/lib/navigation/catalogo";

export const PLANOS = ["essencial", "completo"] as const;
export type Plano = (typeof PLANOS)[number];

export const ROTULO_DO_PLANO: Record<Plano, string> = {
  essencial: "Essencial",
  completo: "Completo",
};

/** O código do 403 quando a área não faz parte do plano. */
export const CODIGO_PLANO = "plano_nao_inclui";
export const MENSAGEM_DO_PLANO = "Este recurso faz parte do plano Completo.";

/** Ausente ou desconhecido vale `completo`: a coluna pode ainda não existir no banco (migration 0745). */
export function lerPlano(valor: unknown): Plano {
  return valor === "essencial" ? "essencial" : "completo";
}

/** As portas do catálogo que o Essencial mantém (menu, busca e central de Configurações). */
export const DESTINOS_DO_ESSENCIAL: readonly NavDestinationId[] = [
  "/app/inicio",
  "/app/agenda",
  "/app/inbox",
  "/app/inbox/configuracoes",
  "/app/clientes",
  "/app/clientes/importar",
  "/app/site",
  "/app/settings/tenant",
  "/app/settings/profile",
  "/app/settings/security",
  "/app/settings/notifications",
  "/app/team",
  "/app/lgpd/requests",
];

/** Páginas abertas no Essencial, com tudo que mora abaixo delas. */
const PAGINAS: readonly string[] = [
  "/app/inicio",
  "/app/agenda",
  "/app/inbox",
  "/app/clientes",
  "/app/contacts",
  "/app/leads",
  "/app/site",
  "/app/team",
  "/app/lgpd",
  "/app/settings/tenant",
  "/app/settings/profile",
  "/app/settings/security",
  "/app/settings/notifications",
  // Só do dono da instalação, com o próprio portão: o plano da empresa não o tranca para fora.
  "/app/settings/atualizacao",
  // O Modo agência é da pessoa, não da empresa aberta: ele só lista clientes no Completo
  // (`lib/agencia/acesso.ts`).
  "/app/agencia",
  // O aviso "faz parte do plano Completo", para onde o porteiro leva.
  "/app/plano",
];

/** Áreas de `/api/v1` abertas no Essencial, com tudo que mora abaixo delas. */
const APIS: readonly string[] = [
  "agenda",
  // A página pública de agendamento, que só existe neste plano e tem o próprio portão.
  "agendar",
  "attendants",
  "audit",
  "auth",
  // Conectar o WhatsApp da empresa por QR Code: é por ele que saem o aviso e o lembrete.
  "channel-sessions",
  "clientes",
  "contact-tags",
  "contacts",
  // O Inbox: as conversas, as mensagens, as tags delas e as respostas rápidas.
  "conversation-tags",
  "conversations",
  // As formas de pagamento da venda e a origem do cliente: sem elas a ficha não salva.
  "financeiro/taxas",
  "health",
  "inbox",
  "leads",
  "lgpd",
  "lixeira",
  "marca",
  // As landing pages do cliente, que a agência monta em "Meu site" (o portão é de cada rota), e as
  // imagens das anotações delas.
  "marketing/imagens",
  "marketing/landing-pages",
  // Criar um serviço na hora de registrar a venda.
  "marketing/ofertas/importar",
  "marketing/origem-opcoes",
  "message-templates",
  "messages",
  "notificacoes",
  "notifications",
  "perfil",
  "pipelines",
  "products",
  "saved-views",
  "settings/assinatura",
  "settings/sons",
  // O texto e a chave do site de uma página ("Meu site").
  "site",
  "tags",
  // As tarefas da ficha do cliente e as do dia, no Início. A tela Tarefas é do Completo.
  "tasks",
  "team",
  "vendas",
  "view-preferences",
  // Da plataforma, não da empresa: cada uma tem o próprio portão.
  "admin",
  "agencia",
  "cron",
  "modulos",
  "system",
  "tenants",
  "webhooks",
];

/**
 * Abre só este endereço, e não o que mora dentro dele: a lista dos serviços e produtos que a venda usa.
 * As páginas de estratégia (`/marketing/pages/<chave>`) seguem fechadas.
 */
const API_EXATA = "/api/v1/marketing/pages";

/** Exceções DENTRO das áreas abertas: só no Completo. */
const SO_NO_COMPLETO: readonly string[] = [
  "/api/v1/agenda/google",
  "/app/agenda/analises",
  "/app/settings/tenant/financeiro",
  "/app/settings/tenant/whatsapp",
];

/** Dentro de um número conectado: grupos, acervo e pausa são do Completo. */
const NUMERO_SO_NO_COMPLETO =
  /^\/api\/v1\/channel-sessions\/(?:[^/]+\/)?(?:acervo|disabled|groups)(?:\/|$)/;

/** Dentro de uma conversa: a sugestão da IA e o liga e desliga do atendimento automático. */
const CONVERSA_SO_NO_COMPLETO =
  /^\/api\/v1\/conversations\/[^/]+\/(?:draft-reply|pause-ai|reactivate-bot|usable-for-rag)(?:\/|$)/;

const dentro = (caminho: string, raiz: string) =>
  caminho === raiz || caminho.startsWith(`${raiz}/`);

/**
 * O plano abre este caminho? Só decide sobre `/app` e `/api/v1`; o resto do site (login, páginas
 * públicas, administração da agência) não é da empresa e sempre passa.
 */
export function planoPermite(plano: Plano, caminho: string): boolean {
  if (plano === "completo") return true;
  if (SO_NO_COMPLETO.some((raiz) => dentro(caminho, raiz))) return false;
  if (NUMERO_SO_NO_COMPLETO.test(caminho) || CONVERSA_SO_NO_COMPLETO.test(caminho)) return false;
  if (dentro(caminho, "/app")) {
    return (
      caminho === "/app" ||
      caminho === "/app/settings" ||
      PAGINAS.some((raiz) => dentro(caminho, raiz))
    );
  }
  if (dentro(caminho, "/api/v1")) {
    return caminho === API_EXATA || APIS.some((area) => dentro(caminho, `/api/v1/${area}`));
  }
  return true;
}
