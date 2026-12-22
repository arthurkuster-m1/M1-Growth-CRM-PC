/*
 * USO SEM INTERNET (Anotações). Só entra quando a rede falha: as telas são sempre pedidas ao servidor
 * primeiro e guardadas; os arquivos do app (nome com impressão digital, nunca mudam) e os das notas
 * saem direto da cópia. Sair da conta apaga tudo que começa com "m1-".
 */
const PAGINAS = "m1-paginas";
const ESTATICO = "m1-estatico";
const ARQUIVOS = "m1-arquivos";
const EH_DESENVOLVIMENTO = ["localhost", "127.0.0.1"].includes(self.location.hostname);

const ehTelaGuardada = (p) =>
  p === "/app" || p === "/app/anotacoes" || p === "/app/agencia/anotacoes";

/* A tela da agência abre um cliente por parâmetro: cada um é uma cópia; o resto da busca não conta. */
function chaveDaTela(url) {
  const chave = new URL(url.pathname, url.origin);
  for (const nome of ["_cliente", "_embed"]) {
    if (url.searchParams.has(nome)) chave.searchParams.set(nome, url.searchParams.get(nome));
  }
  return chave.href;
}

const SEM_INTERNET = `<!doctype html><html lang="pt-BR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Sem internet</title>
<body style="margin:0;font:16px system-ui,sans-serif;background:#f4f4f5;color:#18181b;padding:16px">
<div style="max-width:420px;margin:15vh auto;background:#fff;border:1px solid #e4e4e7;border-radius:16px;padding:20px">
<h1 style="font-size:20px;margin:0 0 8px">Sem internet</h1>
<p style="margin:0 0 16px">Esta tela precisa de internet. As suas Anotações continuam funcionando.</p>
<a href="/app/anotacoes" style="display:block;min-height:44px;line-height:44px;text-align:center;border-radius:12px;background:#18181b;color:#fff;text-decoration:none">Abrir Anotações</a>
</div>`;

async function guardar(nome, chave, resposta) {
  if (!resposta.ok || resposta.redirected || resposta.status === 206) return;
  const cache = await caches.open(nome);
  await cache.put(chave, resposta.clone());
}

async function tela(evento, url) {
  try {
    const resposta = await fetch(evento.request);
    if (ehTelaGuardada(url.pathname))
      evento.waitUntil(guardar(PAGINAS, chaveDaTela(url), resposta.clone()));
    return resposta;
  } catch (erro) {
    const copia = await (await caches.open(PAGINAS)).match(chaveDaTela(url), { ignoreVary: true });
    if (copia) return copia;
    if (url.pathname === "/app" || url.pathname.startsWith("/app/")) {
      return new Response(SEM_INTERNET, {
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }
    throw erro;
  }
}

async function copiaPrimeiro(evento, nome) {
  const cache = await caches.open(nome);
  const copia = await cache.match(evento.request, { ignoreVary: true });
  if (copia) return copia;
  const resposta = await fetch(evento.request);
  evento.waitUntil(guardar(nome, evento.request, resposta.clone()));
  return resposta;
}

async function redePrimeiro(evento, nome) {
  try {
    const resposta = await fetch(evento.request);
    evento.waitUntil(guardar(nome, evento.request, resposta.clone()));
    return resposta;
  } catch (erro) {
    const copia = await (await caches.open(nome)).match(evento.request, { ignoreVary: true });
    if (copia) return copia;
    throw erro;
  }
}

self.addEventListener("fetch", (event) => {
  const pedido = event.request;
  if (pedido.method !== "GET" || pedido.headers.has("range")) return;
  const url = new URL(pedido.url);
  if (url.origin !== self.location.origin) return;
  if (pedido.mode === "navigate") {
    if (url.pathname === "/app" || url.pathname.startsWith("/app/"))
      event.respondWith(tela(event, url));
    return;
  }
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      EH_DESENVOLVIMENTO ? redePrimeiro(event, ESTATICO) : copiaPrimeiro(event, ESTATICO),
    );
    return;
  }
  if (url.pathname.startsWith("/api/v1/anotacoes/arquivos/") && !url.searchParams.has("baixar")) {
    event.respondWith(copiaPrimeiro(event, ARQUIVOS));
  }
});

self.addEventListener("message", (event) => {
  if (!event.data || event.data.type !== "guardar-offline") return;
  event.waitUntil(
    (async () => {
      const estatico = await caches.open(ESTATICO);
      for (const url of event.data.arquivos || []) {
        if (!(await estatico.match(url, { ignoreVary: true })))
          await estatico.add(url).catch(() => {});
      }
      for (const caminho of event.data.telas || []) {
        const resposta = await fetch(caminho, { credentials: "same-origin" }).catch(() => null);
        if (!resposta) continue;
        const html = await resposta.clone().text();
        await guardar(PAGINAS, new URL(caminho, self.location.origin).href, resposta);
        // os arquivos que esta tela pede, para ela montar sem internet
        for (const [url] of html.matchAll(/\/_next\/static\/[^"'\\\s)]+\.(?:js|css|woff2)/g)) {
          if (!(await estatico.match(url, { ignoreVary: true })))
            await estatico.add(url).catch(() => {});
        }
      }
    })(),
  );
});

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("message", (event) => {
  if (!event.data || event.data.type !== "show-os-notify") return;
  const title = event.data.title || "";
  const opts = event.data.opts || {};
  event.waitUntil(self.registration.showNotification(title, opts));
});

/*
 * Toque na notificação: abre o destino principal (o primeiro botão).
 * Toque num botão: abre o link daquele botão (`data.acoes[i]`, ação "acao-<i>").
 * Foca uma janela do CRM já aberta em vez de abrir outra.
 */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  let href = data.href || "";
  const m = /^acao-(\d)$/.exec(event.action || "");
  if (m && Array.isArray(data.acoes) && data.acoes[Number(m[1])]) {
    href = data.acoes[Number(m[1])].href || href;
  }
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientes) => {
      const origem = self.location.origin;
      const url = href ? new URL(href, origem).href : origem + "/app/inbox";
      const alvo = clientes.find((c) => "focus" in c);
      if (alvo) {
        return alvo.focus().then(() => {
          if ("navigate" in alvo) return alvo.navigate(url);
          alvo.postMessage({ type: "notify-open", href: url });
        });
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
      return undefined;
    }),
  );
});

self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      // Com o CRM visível, quem avisa é a própria tela (o aviso no canto); o celular fica quieto.
      const clientes = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const visiveis = clientes.filter((c) => c.visibilityState === "visible").length;
      if (visiveis > 0) return;
      let data = {
        title: "Nova notificação",
        body: "",
        tag: "aviso",
        href: "/app/inbox",
        icon: "",
        acoes: [],
      };
      try {
        if (event.data) data = { ...data, ...event.data.json() };
      } catch {
        // payload não-JSON
      }
      const acoes = Array.isArray(data.acoes) ? data.acoes.slice(0, 2) : [];
      await self.registration.showNotification(data.title, {
        body: data.body,
        tag: data.tag,
        icon: data.icon || self.location.origin + "/app-icon/192",
        badge: self.location.origin + "/notification-badge",
        renotify: true,
        actions: acoes.map((a, i) => ({ action: "acao-" + i, title: a.rotulo })),
        data: { href: data.href || (acoes[0] && acoes[0].href) || "/app/inbox", acoes },
      });
    })(),
  );
});
