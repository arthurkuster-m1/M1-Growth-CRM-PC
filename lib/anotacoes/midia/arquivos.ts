import { HEADER_ORG_DA_ABA, orgDaAba } from "@/lib/auth/org-da-aba";
import { NOME_DE_ARQUIVO_DE_NOTA, TAMANHO_MAXIMO_DO_ARQUIVO } from "@/lib/anotacoes/midia/regras";
import { BASE_DAS_IMAGENS_DO_PAINEL, nomeDeImagemValido } from "@/lib/marketing/imagens";

/**
 * Os arquivos das páginas (imagens e documentos), com a MESMA forma de uso do app da Família
 * (`adicionar`, `obterUrl`, `baixar`, `pendente`), por cima das rotas do CRM: o arquivo sobe para o
 * bucket privado `notas-arquivos` e é entregue por `/api/v1/anotacoes/arquivos/<nome>`, que confere
 * a empresa pela sessão. O texto da página guarda só o NOME do arquivo.
 */
export const EVENTO_ARQUIVOS = "an-arquivos";
export const ROTA_DOS_ARQUIVOS = "/api/v1/anotacoes/arquivos";

/** O endereço que o navegador mostra; nulo se o nome não é de um arquivo nosso. */
export function enderecoDoArquivo(path: string): string | null {
  if (NOME_DE_ARQUIVO_DE_NOTA.test(path)) return `${ROTA_DOS_ARQUIVOS}/${path}`;
  // Imagem que veio de um bloco da Estratégia (página gravada antes da troca do editor).
  if (nomeDeImagemValido(path)) return `${BASE_DAS_IMAGENS_DO_PAINEL}${path}`;
  return null;
}

const arquivos = {
  /** Sobe o arquivo e devolve o nome dele. Lança com uma mensagem pronta para a tela. */
  async adicionar(blob: Blob, nome: string, tipo: string): Promise<string> {
    if (blob.size > TAMANHO_MAXIMO_DO_ARQUIVO) throw new Error(`“${nome}” passa de 25 MB.`);
    const form = new FormData();
    form.set("file", new File([blob], nome || "arquivo", { type: tipo || blob.type }));
    const falha = `Não consegui enviar “${nome}”. Confira a internet e tente de novo.`;
    // A empresa desta aba vai junto: se a sessão trocou de empresa em outra aba, o servidor recusa.
    const aba = orgDaAba();
    const resposta = await fetch(ROTA_DOS_ARQUIVOS, {
      method: "POST",
      body: form,
      headers: aba?.orgId ? { [HEADER_ORG_DA_ABA]: aba.orgId } : undefined,
    }).catch(() => null);
    if (!resposta) throw new Error(falha);
    const corpo = (await resposta.json().catch(() => null)) as {
      data?: { arquivo?: string };
      error?: { message?: string };
    } | null;
    if (!resposta.ok || !corpo?.data?.arquivo) throw new Error(corpo?.error?.message ?? falha);
    return corpo.data.arquivo;
  },
  obterUrl(path: string): Promise<string | null> {
    return Promise.resolve(enderecoDoArquivo(path));
  },
  async baixar(path: string, nome: string): Promise<boolean> {
    const url = enderecoDoArquivo(path);
    if (!url) return false;
    const a = document.createElement("a");
    a.href = `${url}?baixar=${encodeURIComponent(nome || "arquivo")}`;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  },
  /** O envio aqui é na hora: nada fica na fila. */
  pendente: (_path: string): boolean => false,
};

export const obterArquivos = () => Promise.resolve(arquivos);
