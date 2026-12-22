import "server-only";

/**
 * O bucket PRIVADO dos arquivos das anotações (migration 0724). Caminho `<empresa>/<uuid>-<nome>`:
 * a empresa vem sempre da sessão, nunca do texto da página nem do endereço.
 */
export const BUCKET_DAS_NOTAS = "notas-arquivos";

export const caminhoDoArquivo = (orgId: string, nome: string): string => `${orgId}/${nome}`;
