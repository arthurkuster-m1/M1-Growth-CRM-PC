/**
 * A foto de perfil da PESSOA — onde mora e como se reconhece uma foto que é nossa.
 *
 * Reaproveita o bucket público de logos (`brand-logos`: só PNG/JPEG, até 512 KB) numa pasta própria,
 * `usuarios/<id da pessoa>/`, para não criar bucket (nem migration) só por isto. O endereço público
 * é gravado em `user_metadata.avatar_url`, que o app inteiro já lê.
 */
import { BUCKET_DE_LOGOS } from "@/lib/branding/logo";

/** O mesmo teto do bucket: a foto é recortada e reduzida no navegador antes de subir. */
export const TAMANHO_MAXIMO_DA_FOTO = 512 * 1024;

export const prefixoDaFotoDoUsuario = (userId: string): string => `usuarios/${userId}/`;

/** O nome que a rota grava: um uuid + extensão. Nada da pessoa dentro do nome. */
const FORMA_DO_NOME_DA_FOTO =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png)$/;

export function caminhoNovoDaFoto(userId: string, extensao: "jpg" | "png"): string {
  return `${prefixoDaFotoDoUsuario(userId)}${crypto.randomUUID()}.${extensao}`;
}

/**
 * O caminho no Storage de uma `avatar_url` que é NOSSA e é DESTA pessoa, ou `null`.
 *
 * É o que autoriza apagar o arquivo antigo: uma URL colada à mão (de outro site, ou de outra pessoa)
 * nunca vira caminho, então a rota jamais apaga o que não gravou.
 */
export function caminhoDaFotoNaUrl(
  url: string | null | undefined,
  userId: string,
  baseDoStorage: string,
): string | null {
  if (!url || !baseDoStorage) return null;
  const inicio = `${baseDoStorage.replace(/\/+$/, "")}/storage/v1/object/public/${BUCKET_DE_LOGOS}/`;
  if (!url.startsWith(inicio)) return null;
  const caminho = url.slice(inicio.length);
  const prefixo = prefixoDaFotoDoUsuario(userId);
  if (!caminho.startsWith(prefixo)) return null;
  return FORMA_DO_NOME_DA_FOTO.test(caminho.slice(prefixo.length)) ? caminho : null;
}
