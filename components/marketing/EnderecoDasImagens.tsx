"use client";

import { createContext } from "react";

import { BASE_DAS_IMAGENS_DO_PAINEL } from "@/lib/marketing/imagens";

/**
 * Para onde o editor envia as imagens e de onde as mostra. O padrão é a empresa da sessão; a peça de
 * conteúdo troca pelo endereço dela, que respeita o cliente aberto no Modo agência.
 */
export const EnderecoDasImagens = createContext({
  envio: "/api/v1/marketing/imagens",
  base: BASE_DAS_IMAGENS_DO_PAINEL,
});
