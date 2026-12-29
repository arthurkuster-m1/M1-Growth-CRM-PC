"use client";

import { CartaoDaConexaoGoogle } from "@/app/app/agenda/_components/CartaoDaConexaoGoogle";
import { AgendasConectadas } from "@/components/agenda/AgendasConectadas";
import { CARTAO } from "@/components/agenda/essencial/dados";

/** O que o servidor sabe da conexão com o Google (instalação e conta de quem está logado). */
export interface ConexaoComGoogle {
  configurado: boolean;
  falta: string[];
  contaConectada: string | null;
  enderecoDeRetorno?: string;
  linkDeConfiguracao?: string;
}

/** Conectar a conta e escolher quais agendas contam. Cada pessoa conecta a sua. */
export function GoogleDaAgenda({ google }: { google: ConexaoComGoogle }) {
  return (
    <div className="grid gap-3" data-testid="configurar-google">
      <CartaoDaConexaoGoogle {...google} naConfiguracao />
      {google.contaConectada ? (
        <div className={CARTAO}>
          <AgendasConectadas />
        </div>
      ) : null}
      <p className={`${CARTAO} text-sm text-muted-foreground`}>
        Cada atendente conecta a própria conta, entrando no sistema com o login dele.
      </p>
    </div>
  );
}
