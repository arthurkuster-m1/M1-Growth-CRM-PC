import { NOME_DE_ARQUIVO_DE_NOTA, TAMANHO_MAXIMO_DO_ARQUIVO } from "@/lib/anotacoes/midia/regras";
import { cabecalhosDoEnvio } from "@/lib/api/cabecalhos-do-envio";
import {
  baseDasImagensDoLink,
  BASE_DAS_IMAGENS_DO_PAINEL,
  nomeDeImagemValido,
} from "@/lib/marketing/imagens";

/**
 * Os arquivos das páginas (imagens e documentos), com a MESMA forma de uso do app da Família
 * (`adicionar`, `obterUrl`, `baixar`, `pendente`), por cima das rotas do CRM: o arquivo sobe para o
 * bucket privado `notas-arquivos` e é entregue por `/api/v1/anotacoes/arquivos/<nome>`, que confere
 * a empresa pela sessão. O texto da página guarda só o NOME do arquivo.
 */
export const EVENTO_ARQUIVOS = "an-arquivos";
export const ROTA_DOS_ARQUIVOS = "/api/v1/anotacoes/arquivos";

/** Por onde os arquivos sobem e de onde são lidos: cada tela que usa o editor tem as suas portas. */
export interface LugarDosArquivos {
  envio: string;
  /** Terminam em "/": o nome do arquivo vem depois. */
  base: string;
  baseDasImagens: string;
}
export const LUGAR_DAS_NOTAS: LugarDosArquivos = {
  envio: ROTA_DOS_ARQUIVOS,
  base: `${ROTA_DOS_ARQUIVOS}/`,
  baseDasImagens: BASE_DAS_IMAGENS_DO_PAINEL,
};
/** O compromisso: quem atende também envia; o arquivo mora e é lido junto dos das Anotações. */
export const LUGAR_DA_AGENDA: LugarDosArquivos = {
  ...LUGAR_DAS_NOTAS,
  envio: "/api/v1/agenda/arquivos",
};

/** O link público (`/p/<token>`): só leitura, e só do que as páginas do link mostram. */
export const lugarDoLink = (token: string): LugarDosArquivos => ({
  envio: "",
  base: `/p/${token}/arq/`,
  baseDasImagens: baseDasImagensDoLink(token),
});

/** O endereço que o navegador mostra; nulo se o nome não é de um arquivo nosso. */
export function enderecoDoArquivo(path: string, lugar = LUGAR_DAS_NOTAS): string | null {
  if (NOME_DE_ARQUIVO_DE_NOTA.test(path)) return `${lugar.base}${path}`;
  // Imagem que veio de um bloco da Estratégia (página gravada antes da troca do editor).
  if (nomeDeImagemValido(path)) return `${lugar.baseDasImagens}${path}`;
  return null;
}

const criar = (lugar: LugarDosArquivos) => ({
  /** Sobe o arquivo e devolve o nome dele. Lança com uma mensagem pronta para a tela. */
  async adicionar(blob: Blob, nome: string, tipo: string): Promise<string> {
    if (blob.size > TAMANHO_MAXIMO_DO_ARQUIVO) throw new Error(`“${nome}” passa de 25 MB.`);
    const form = new FormData();
    form.set("file", new File([blob], nome || "arquivo", { type: tipo || blob.type }));
    const falha = `Não consegui enviar “${nome}”. Confira a internet e tente de novo.`;
    const resposta = await fetch(lugar.envio, {
      method: "POST",
      body: form,
      headers: cabecalhosDoEnvio(lugar.envio),
    }).catch(() => null);
    if (!resposta) {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        throw new Error(`Sem internet: para anexar “${nome}” é preciso estar conectado.`);
      }
      throw new Error(falha);
    }
    const corpo = (await resposta.json().catch(() => null)) as {
      data?: { arquivo?: string };
      error?: { message?: string };
    } | null;
    if (!resposta.ok || !corpo?.data?.arquivo) throw new Error(corpo?.error?.message ?? falha);
    return corpo.data.arquivo;
  },
  obterUrl(path: string): Promise<string | null> {
    return Promise.resolve(enderecoDoArquivo(path, lugar));
  },
  async baixar(path: string, nome: string): Promise<boolean> {
    const url = enderecoDoArquivo(path, lugar);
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
});

export const obterArquivos = (lugar = LUGAR_DAS_NOTAS) => Promise.resolve(criar(lugar));
