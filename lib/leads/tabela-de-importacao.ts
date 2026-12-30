/**
 * As colunas do cadastro, na ordem da tabela. Só `Nome` é obrigatória (e telefone ou e-mail para
 * achar a pessoa); o resto é opcional — sem funil o lead fica só guardado, sem venda.
 */
export const COLUNAS_DO_LEAD = [
  { id: "titulo", rotulo: "Nome", obrigatoria: true },
  { id: "telefone", rotulo: "Telefone" },
  { id: "email", rotulo: "E-mail" },
  { id: "data_entrada", rotulo: "Data de entrada" },
  { id: "hora_entrada", rotulo: "Horário de entrada" },
  { id: "origem", rotulo: "Origem" },
  { id: "campanha", rotulo: "Campanha" },
  { id: "conjunto", rotulo: "Conjunto" },
  { id: "anuncio", rotulo: "Anúncio" },
  { id: "landing_page", rotulo: "Landing page" },
  { id: "posicionamento", rotulo: "Posicionamento" },
  { id: "funil", rotulo: "Funil" },
  { id: "etapa", rotulo: "Etapa" },
  { id: "produto", rotulo: "Produto" },
  { id: "valor", rotulo: "Valor da venda" },
  { id: "status_da_venda", rotulo: "Status da venda" },
  { id: "previsao", rotulo: "Previsão de fechamento" },
  { id: "descricao", rotulo: "Observações" },
  { id: "etiquetas", rotulo: "Tags" },
  { id: "nascimento", rotulo: "Nascimento" },
  { id: "link_instagram", rotulo: "Instagram" },
  { id: "link_site", rotulo: "Site" },
  { id: "link_google_meu_negocio", rotulo: "Google Meu Negócio" },
  { id: "link_facebook", rotulo: "Facebook" },
  { id: "link_linkedin", rotulo: "LinkedIn" },
  { id: "link_tiktok", rotulo: "TikTok" },
  { id: "link_youtube", rotulo: "YouTube" },
  { id: "link_outro", rotulo: "Outro link" },
] as const;
