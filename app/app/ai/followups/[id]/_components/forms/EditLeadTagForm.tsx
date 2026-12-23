"use client";

import { CampoDeTags } from "@/components/automacoes/CampoDeTags";

import type { ConfigOf } from "./shared";

/**
 * O nó `edit_lead_tag` (#2065): as tags que a caixa grava no lead, escolhidas do cadastro. O merge é idempotente:
 * tag que o lead já tem não duplica, e nada é apagado.
 */
export function EditLeadTagForm({
  config,
  onChange,
}: {
  config: ConfigOf<"edit_lead_tag">;
  onChange: (c: ConfigOf<"edit_lead_tag">) => void;
}) {
  return (
    <CampoDeTags
      id="edit-lead-tag"
      rotulo="Tags para adicionar"
      ajuda="Aparecem na ficha, na lista de clientes e no card do funil. Pode escolher mais de uma."
      escolhidas={config.tags}
      max={10}
      onChange={(tags) => onChange({ tags })}
    />
  );
}
