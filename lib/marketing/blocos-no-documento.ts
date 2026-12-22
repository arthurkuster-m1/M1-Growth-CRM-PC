import { lerBlocoDoCrm, NO_DO_CRM, type BlocoDoCrm } from "@/lib/anotacoes/blocosDoCrm";
import {
  lerDocumento,
  semAnotacoes,
  type Documento,
  type NoDoDocumento,
} from "@/lib/anotacoes/documento";
import type { Oferta } from "@/lib/marketing/oferta";

/**
 * As páginas da ESTRATÉGIA são documentos do editor de anotações. Quem precisa do DADO de dentro
 * delas (a oferta, que alimenta a tabela de produtos e o catálogo da IA; os arquivos, ao copiar para
 * outro cliente) procura por aqui, em qualquer nível: a oferta pode estar dentro de uma coluna.
 */

/** O que o cliente recebe: nunca leva as anotações internas. */
export const lerPublicado = (bruto: unknown): Documento => semAnotacoes(lerDocumento(bruto));

/** Troca cada nó do documento (os de dentro primeiro). */
export const mapearNos = (
  documento: Documento,
  trocar: (n: NoDoDocumento) => NoDoDocumento,
): Documento =>
  documento.map((n) =>
    trocar(Array.isArray(n.content) ? { ...n, content: mapearNos(n.content, trocar) } : n),
  );

const blocoDoNo = (n: NoDoDocumento): BlocoDoCrm | null =>
  n.type === NO_DO_CRM ? lerBlocoDoCrm(n.attrs?.dados) : null;

/** A primeira oferta da página, ou null. */
export function ofertaDoDocumento(documento: readonly NoDoDocumento[]): Oferta | null {
  for (const n of documento) {
    const bloco = blocoDoNo(n);
    const achada = bloco?.tipo === "oferta" ? bloco : ofertaDoDocumento(n.content ?? []);
    if (achada) return achada;
  }
  return null;
}

/** Muda todas as ofertas da página; null = a página não tem nenhuma. */
export function mudarOfertas(
  documento: Documento,
  mudar: (oferta: Oferta) => Oferta,
): Documento | null {
  if (!ofertaDoDocumento(documento)) return null;
  return mapearNos(documento, (n) => {
    const bloco = blocoDoNo(n);
    return bloco?.tipo === "oferta" ? { ...n, attrs: { ...n.attrs, dados: mudar(bloco) } } : n;
  });
}

/** Os nomes de todos os arquivos e imagens que a página usa. */
export function arquivosDoDocumento(documento: readonly NoDoDocumento[]): string[] {
  const nomes = new Set<string>();
  const guardar = (nome: unknown) => {
    if (typeof nome === "string" && nome !== "") nomes.add(nome);
  };
  const andar = (nos: readonly NoDoDocumento[]) => {
    for (const n of nos) {
      if (n.type === "imagem" || n.type === "arquivo") guardar(n.attrs?.path);
      const bloco = blocoDoNo(n);
      if (bloco?.tipo === "oferta") bloco.imagens?.forEach(guardar);
      if (bloco?.tipo === "imagem-texto") guardar(bloco.arquivo);
      if (bloco?.tipo === "antes-depois") {
        guardar(bloco.antes.imagem);
        guardar(bloco.depois.imagem);
      }
      andar(n.content ?? []);
    }
  };
  andar(documento);
  return [...nomes];
}
