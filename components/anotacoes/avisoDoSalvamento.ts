import type { EstadoDoSalvamento } from "@/hooks/anotacoes/useNota";
import type { EstadoDeSync } from "@/lib/anotacoes/local/sincronizador";

/**
 * O aviso discreto no alto da página: primeiro o que acontece NO APARELHO (gravando, erro), depois a
 * sincronização com o servidor. O texto já está salvo no aparelho assim que a digitação para.
 */
export function avisoDoSalvamento(
  salvamento: EstadoDoSalvamento,
  sync: Pick<EstadoDeSync, "fase" | "pendentes">,
): { texto: string; tom: "salvo" | "salvando" | "aviso" | "erro" } {
  if (salvamento === "erro")
    return { texto: "Não foi possível salvar neste aparelho", tom: "erro" };
  if (salvamento !== "salvo") return { texto: "Salvando…", tom: "salvando" };
  if (sync.fase === "offline") {
    return {
      texto:
        sync.pendentes > 0
          ? "Sem internet · salvo neste aparelho, sobe sozinho quando voltar"
          : "Sem internet",
      tom: "aviso",
    };
  }
  if (sync.fase === "erro") {
    return { texto: "Salvo neste aparelho · não consegui enviar, tentando de novo", tom: "aviso" };
  }
  if (sync.pendentes > 0) return { texto: "Salvo neste aparelho · enviando…", tom: "salvando" };
  return { texto: "Salvo", tom: "salvo" };
}
