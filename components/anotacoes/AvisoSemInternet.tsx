"use client";

import { useSincronizacao } from "@/hooks/anotacoes/useSincronizacao";

/** Cartão que só aparece quando falta internet (ou quando o envio está falhando). */
export function AvisoSemInternet() {
  const { fase, pendentes } = useSincronizacao();
  if (fase !== "offline" && fase !== "erro") return null;
  const espera =
    pendentes === 0
      ? ""
      : pendentes === 1
        ? " 1 mudança espera para subir."
        : ` ${pendentes} mudanças esperam para subir.`;
  return (
    <div className="an-cartao" role="status" data-testid="aviso-sem-internet">
      <p className="an-t-corpo">
        {fase === "offline"
          ? `Sem internet. Pode continuar: tudo fica salvo neste aparelho e sobe sozinho quando ela voltar.${espera}`
          : `Não consegui enviar agora. Está salvo neste aparelho e vou tentar de novo.${espera}`}
      </p>
    </div>
  );
}
