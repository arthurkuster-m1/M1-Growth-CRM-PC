import { toast } from "sonner";

import { apiClient } from "@/lib/api/client";

/**
 * Registra o resultado de uma ligação na oportunidade (linha do tempo) e, quando há, marca o
 * próximo passo (texto + data). Usado pelos botões da tabela e pelo modo prospecção.
 */
export async function aplicarResultadoRapido(args: {
  leadId: string;
  contactId: string;
  resultado: string;
  proximo?: { texto: string; em: string };
  /** O que foi conversado (obrigatório quando o lead atendeu). */
  comentario?: string;
  /** Por onde foi a abordagem (padrão: ligação). */
  meio?: "ligacao" | "whatsapp" | "instagram" | "email" | "outro";
  /** A abordagem (roteiro) em uso. */
  abordagemId?: string;
  /** Tag somada ao cliente, com contagem. */
  tag?: string;
  /** O status (etapa) para onde o lead vai; de fábrica, só para a frente. */
  etapa?: { id: string; podeVoltar?: boolean };
}): Promise<{ etapaId: string | null }> {
  const meio = args.meio ?? "ligacao";
  const r = await apiClient.post<{
    data?: { etapa?: { atual: string | null; recusa: string | null } };
  }>(`/api/v1/contacts/${args.contactId}/atividades`, {
    acao: meio === "ligacao" ? "ligacao" : meio === "email" ? "email" : "mensagem",
    meio,
    ...(args.abordagemId ? { abordagem_id: args.abordagemId } : {}),
    resultado: args.resultado,
    lead_id: args.leadId,
    ...(args.comentario?.trim() ? { comentario: args.comentario.trim() } : {}),
    ...(args.tag?.trim() ? { tag: args.tag.trim() } : {}),
    ...(args.etapa
      ? { etapa_id: args.etapa.id, etapa_pode_voltar: args.etapa.podeVoltar === true }
      : {}),
  });
  if (args.proximo) {
    await apiClient.put(`/api/v1/leads/${args.leadId}/proxima-acao`, {
      proxima_acao: args.proximo.texto,
      proxima_acao_em: args.proximo.em,
    });
  }
  const etapa = r?.data?.etapa;
  if (etapa?.recusa) toast.warning(`Resultado registrado, mas o status não mudou. ${etapa.recusa}`);
  return { etapaId: etapa?.atual ?? null };
}
