import { usuarioDaSessao } from "@/lib/auth/usuario-da-sessao";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookieSecure } from "@/lib/supabase/cookie-secure";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { fetchDoServidor } from "@/lib/supabase/fetch-do-servidor";
import { urlDoSupabaseNoServidor } from "@/lib/supabase/url-do-servidor";
import { isPublicPath } from "@/lib/auth/public-paths";
import {
  HEADER_CLIENTE_DA_AGENCIA,
  HEADER_EMBUTIDO,
  PARAMETRO_CLIENTE_DA_AGENCIA,
  PARAMETRO_EMBUTIDO,
} from "@/lib/agencia/cliente-da-aba";
import { planoDaSessao } from "@/lib/plano/sessao";
import { planoPermite } from "@/lib/plano/planos";
import { CABECALHO_SEM_CSS, PARAMETRO_SEM_CSS } from "@/lib/branding/sem-css-personalizado";
import {
  verifyImpersonateCookieEdge,
  IMPERSONATE_COOKIE_NAME_EDGE,
} from "@/lib/impersonate/cookie-edge";

const COOKIE_NAME = "sb-deskcomm-auth";

export async function proxy(request: NextRequest) {
  // Saída de emergência do CSS personalizado. ANTES do `NextResponse.next`: ele
  // copia os cabeçalhos da requisição no momento em que é criado, e o que for
  // posto depois não chega aos Server Components. Sempre gravado, para um
  // cabeçalho forjado pelo cliente não valer.
  request.headers.set(
    CABECALHO_SEM_CSS,
    request.nextUrl.searchParams.has(PARAMETRO_SEM_CSS) ? "1" : "0",
  );
  // MODO AGÊNCIA: uma página aberta "dentro" de um cliente (`?_cliente=<uuid>&_embed=1`, num iframe da
  // própria aplicação) vira header para os Server Components. Só a NAVEGAÇÃO por documento usa o
  // parâmetro; as chamadas de API e as navegações suaves carregam o header direto (o iframe o
  // carimba). O id nunca vale sozinho: `clienteDoPedido` o confere contra as associações da pessoa.
  const clienteDaUrl = request.nextUrl.searchParams.get(PARAMETRO_CLIENTE_DA_AGENCIA);
  if (clienteDaUrl) request.headers.set(HEADER_CLIENTE_DA_AGENCIA, clienteDaUrl);
  if (request.nextUrl.searchParams.get(PARAMETRO_EMBUTIDO) === "1") {
    request.headers.set(HEADER_EMBUTIDO, "1");
  } else if (!request.headers.get(HEADER_CLIENTE_DA_AGENCIA)) {
    request.headers.delete(HEADER_EMBUTIDO); // um header forjado não liga o modo embutido
  }
  // Antes do `NextResponse.next`: é ele que leva os cabeçalhos às páginas e rotas. O portão do plano
  // (lib/plano/portao.ts) decide por este caminho, então ele é sempre regravado aqui.
  request.headers.set("x-pathname", request.nextUrl.pathname);
  const response = NextResponse.next({ request: { headers: request.headers } });

  // Inject X-Request-Id for downstream correlation (audit log, error wrappers).
  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();
  response.headers.set("x-request-id", requestId);

  const { pathname, search } = request.nextUrl;
  // Recupera retornos de OAuth social já emitidos antes da landing pública existir.
  // Apenas a navegação é tratada: o vínculo de conta segue protegido pelos guards canônicos.
  // Passa adiante só o SINAL `connected=1` — nunca o `connect_token` nem o valor recebido.
  if (
    request.method === "GET" &&
    pathname === "/app/connections" &&
    request.nextUrl.searchParams.has("connected") &&
    request.nextUrl.searchParams.has("connect_token")
  ) {
    const landing = NextResponse.redirect(new URL("/auth/social-return?connected=1", request.url));
    landing.headers.set("Cache-Control", "no-store");
    landing.headers.set("Referrer-Policy", "no-referrer");
    return landing;
  }
  // Expose pathname to Server Components via header (used by onboarding layout).
  response.headers.set("x-pathname", pathname);

  // EPIC-11: the admin surface is reached by PATH (`/admin/*`) — the self-host kit
  // points `NEXT_PUBLIC_ADMIN_URL` at the same host as the app and maps no `admin.`
  // sub-domain. The host-based branch below stays a NOOP today and only exists as
  // documentation of the intended deploy topology.
  const host = request.headers.get("host") ?? "";
  const isAdminSurface = host.startsWith("admin.") || pathname.startsWith("/admin");

  if (isPublicPath(pathname)) {
    return response;
  }

  const supabase = createServerClient(
    // #1082: base na URL pública, endereço interno só no transporte (ver
    // `lib/supabase/fetch-do-servidor.ts`). O middleware não gera link, mas
    // segue a mesma regra dos outros dois clients — um desenho só.
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      global: {
        fetch: fetchDoServidor(
          urlDoSupabaseNoServidor(env.SUPABASE_SERVER_URL, env.NEXT_PUBLIC_SUPABASE_URL),
          env.NEXT_PUBLIC_SUPABASE_URL,
        ),
      },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            response.cookies.set(name, value, options);
          });
        },
      },
      cookieOptions: {
        name: COOKIE_NAME,
        sameSite: "strict",
        httpOnly: true,
        secure: cookieSecure(),
        path: "/",
      },
    },
  );

  // Validate JWT server-side (NEVER use getSession on backend per CLAUDE.md).
  // Conferido localmente pela assinatura do token (sem ir ao Supabase a cada requisição).
  const { user } = await usuarioDaSessao(supabase.auth);

  if (!user) {
    // API routes must respond with JSON envelope (contract: {error:{code,message}})
    // — never redirect HTML to JSON consumers. UI routes redirect to /login as before.
    if (pathname.startsWith("/api/")) {
      return new NextResponse(
        JSON.stringify({
          error: {
            code: "unauthenticated",
            message: "Authentication required",
          },
        }),
        {
          status: 401,
          headers: {
            "content-type": "application/json",
            "x-request-id": requestId,
          },
        },
      );
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname + search);
    return NextResponse.redirect(loginUrl);
  }

  // EPIC-11 S-11.07: validate impersonate cookie on /app/* paths. Middleware
  // runs in Edge — no DB access, only HMAC + expiry. On any failure we delete
  // the presentation cookie. The database support session remains authoritative:
  // expired/revoked support still blocks the app until explicit exit.
  if (pathname.startsWith("/app")) {
    const impCookie = request.cookies.get(IMPERSONATE_COOKIE_NAME_EDGE)?.value;
    if (impCookie) {
      const result = await verifyImpersonateCookieEdge(
        impCookie,
        env.IMPERSONATE_COOKIE_SECRET ?? "",
      );
      if (!result.valid) {
        console.warn(
          `[middleware] impersonate cookie invalid (${result.reason ?? "unknown"}) — clearing`,
        );
        response.cookies.delete(IMPERSONATE_COOKIE_NAME_EDGE);
      }
    }
  }

  // O PLANO DA EMPRESA nas páginas. Aqui, e não no layout: o layout não roda de novo quando se navega
  // por dentro do app. As áreas abertas aos dois planos nem consultam o banco. As APIs respondem 403
  // em JSON pelo próprio portão (lib/plano/portao.ts).
  if (
    (pathname === "/app" || pathname.startsWith("/app/")) &&
    !planoPermite("essencial", pathname)
  ) {
    const plano = await planoDaSessao(supabase, {
      userId: user.id,
      empresaPedida:
        request.headers.get(HEADER_CLIENTE_DA_AGENCIA) ?? request.cookies.get("active_org")?.value,
      acompanhamento: request.cookies.get(IMPERSONATE_COOKIE_NAME_EDGE)?.value,
    });
    if (!planoPermite(plano, pathname)) {
      const aviso = NextResponse.redirect(new URL("/app/plano", request.url));
      response.cookies.getAll().forEach((c) => aviso.cookies.set(c));
      return aviso;
    }
  }

  // /admin/* additionally requires platform_admin (early gate — authoritative
  // check is server-side in `requirePlatformAdmin`). Skip the RPC for
  // `/admin/forbidden` (rendered to non-admins, would otherwise loop).
  if (isAdminSurface && pathname.startsWith("/admin") && pathname !== "/admin/forbidden") {
    const { data: isAdmin, error } = await supabase.rpc("fn_is_platform_admin");
    if (error || !isAdmin) {
      // Sessão só com senha de quem TEM a segunda etapa: o banco não confirma o cargo até ela
      // ser provada (migration 0736). A saída é a tela do código, não "sem acesso".
      if (user.aal !== "aal2") {
        const { data: fatores } = await supabase.auth.mfa.listFactors();
        if (fatores?.totp?.some((f) => f.status === "verified")) {
          return NextResponse.redirect(new URL("/login/mfa?next=/admin", request.url));
        }
      }
      return NextResponse.redirect(new URL("/admin/forbidden", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    // Run on all paths except static assets / Next internals.
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)",
  ],
};
