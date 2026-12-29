import { apiClient } from "@/lib/api/client";

/**
 * Começa um negócio para um cliente. Quem usa a lista única não precisa saber que ele existe: marcar
 * uma etapa ou uma próxima ação em quem não tem negócio aberto chama isto antes de gravar.
 *  - com etapa: nasce já nela (a pessoa escolheu);
 *  - sem etapa: na primeira etapa do funil pedido, do último funil do cliente ou do padrão.
 */
export async function criarNegocio({
  contactId,
  nome,
  responsavelId,
  etapa,
  funilId,
}: {
  contactId: string;
  nome: string;
  responsavelId?: string | null;
  etapa?: { id: string; funilId: string };
  funilId?: string | null;
}): Promise<string> {
  if (etapa) {
    const titulo = nome.trim().slice(0, 200);
    const r = await apiClient.post<{ data: { id: string } }>("/api/v1/leads", {
      pipeline_id: etapa.funilId,
      stage_id: etapa.id,
      title: titulo.length >= 2 ? titulo : "Novo negócio",
      contact_id: contactId,
      ...(responsavelId ? { owner_user_id: responsavelId } : {}),
    });
    return r.data.id;
  }
  const r = await apiClient.post<{ data: { venda: { id: string } } }>("/api/v1/vendas", {
    contact_id: contactId,
    ...(funilId ? { pipeline_id: funilId } : {}),
    ...(responsavelId ? { responsavel_id: responsavelId } : {}),
  });
  return r.data.venda.id;
}
