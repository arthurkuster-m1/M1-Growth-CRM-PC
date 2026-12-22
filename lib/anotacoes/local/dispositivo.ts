/**
 * O que o service worker (`public/notify-sw.js`, o mesmo das notificações — só pode haver um) precisa
 * para as Anotações abrirem sem internet: ser registrado e guardar as telas e os arquivos do app.
 */
import { esquecerAnotacoes } from "./sessao";

/** As telas que abrem sem internet. */
const TELAS = ["/app", "/app/anotacoes"];

let preparado: Promise<void> | null = null;

export function prepararUsoSemInternet(): Promise<void> {
  if (typeof navigator === "undefined" || !navigator.serviceWorker) return Promise.resolve();
  preparado ??= (async () => {
    await navigator.serviceWorker.register("/notify-sw.js", { scope: "/" });
    const registro = await navigator.serviceWorker.ready;
    // o editor é baixado à parte: busca já, para entrar na cópia
    await import("@/components/anotacoes/EditorDeNotas");
    // o que carregou antes de o service worker assumir
    const arquivos = performance
      .getEntriesByType("resource")
      .map((r) => r.name)
      .filter((u) => u.startsWith(`${location.origin}/_next/static/`));
    registro.active?.postMessage({ type: "guardar-offline", telas: TELAS, arquivos });
  })().catch(() => {
    preparado = null;
  });
  return preparado;
}

export async function limparDadosOffline(userId: string): Promise<void> {
  try {
    await esquecerAnotacoes(userId);
    if (typeof caches !== "undefined") {
      for (const nome of await caches.keys()) {
        if (nome.startsWith("m1-")) await caches.delete(nome);
      }
    }
    preparado = null;
  } catch {
    /* sair da conta não pode falhar por causa disso */
  }
}
