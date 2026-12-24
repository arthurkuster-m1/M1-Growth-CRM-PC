/** Uma notificação "Para você" (`notificacoes`) no formato único de alerta. */
import type { NotificacaoDaPessoa } from "@/hooks/notifications/useNotificacoesDaPessoa";

import type { Alerta, TomDoAlerta } from "./alertas";

const NOME_DA_CATEGORIA: Record<string, string> = {
  mensagem: "Nova mensagem",
  lead_novo: "Novo lead",
  lead_atribuido: "Lead atribuído a você",
  mencao: "Menção",
  tarefa: "Nova tarefa",
  atendimento: "Atendimento",
  crm: "Oportunidade",
  sistema: "Aviso do sistema",
};

const TOM: Record<string, TomDoAlerta> = { atendimento: "media", sistema: "media" };

/**
 * Separa "de quem é" de "o que aconteceu". A tabela guarda uma frase só, a que vai para o celular
 * (`lib/notifications/aviso-pessoal.ts` e `montar-avisos.ts`); aqui ela é desmontada pelos moldes
 * de lá. Frase de outro molde não se perde: vira o título, com o nome da categoria ao lado.
 */
export function partesDaNotificacao(n: Pick<NotificacaoDaPessoa, "categoria" | "titulo">): {
  titulo: string;
  rotulo: string;
} {
  const s = n.titulo.trim();
  if (n.categoria !== "mensagem" || s.startsWith("Novo lead: ")) {
    const antes = s.match(
      /^(Novo lead|Lead atribuído a você|Nova tarefa para você|Conversa sem responsável|Ligação perdida): (.+)$/,
    );
    if (antes) return { titulo: antes[2]!, rotulo: antes[1]! };
    const depois = s.match(
      /^(.+?) (precisa de atendimento|quer falar com uma pessoa|pediu para parar de receber mensagens|não respondeu no prazo|entrou em «.+»)$/,
    );
    if (depois) {
      const frase = depois[2]!;
      return { titulo: depois[1]!, rotulo: frase[0]!.toUpperCase() + frase.slice(1) };
    }
    const naoEntregue = s.match(/^Mensagem não entregue a (.+)$/);
    if (naoEntregue) return { titulo: naoEntregue[1]!, rotulo: "Mensagem não entregue" };
    const mencao = s.match(/^(.+ mencionou você) · (.+)$/);
    if (mencao) return { titulo: mencao[2]!, rotulo: mencao[1]! };
  }
  return { titulo: s, rotulo: NOME_DA_CATEGORIA[n.categoria] ?? "Notificação" };
}

export function alertaDaPessoa(n: NotificacaoDaPessoa): Alerta {
  const { titulo, rotulo } = partesDaNotificacao(n);
  return {
    id: n.id,
    chave: n.id,
    // A mesma marca que faz as notificações se substituírem no celular (a mesma conversa).
    // Lida e não lida não se misturam: a contagem é do que ainda falta ver.
    assunto: `${n.lida_em ? "lida" : "nova"}:${n.tag ?? n.id}`,
    titulo,
    rotulo,
    rotuloDoGrupo: "Novidades",
    tom: n.lida_em ? "neutra" : (TOM[n.categoria] ?? "info"),
    frase: n.titulo === titulo ? undefined : n.titulo,
    textos: n.corpo ? [n.corpo] : [],
    botoes: n.acoes,
    quando: n.created_at,
  };
}
