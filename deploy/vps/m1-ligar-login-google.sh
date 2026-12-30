#!/usr/bin/env bash
# Liga o botão "Entrar com Google" da tela de login. Rodar na VPS, uma vez:
#   sudo bash /opt/m1-growth-crm/deploy/vps/m1-ligar-login-google.sh
#
# Por que existe: a tela /admin/google guarda a credencial da AGENDA, que o app lê. Quem faz o LOGIN é outro
# programa, o serviço `auth` do Supabase, e ele só lê o .env e o compose dele. Aqui a mesma credencial passa a
# valer para os dois.
#
# O que faz: lê a credencial já cadastrada (ou pergunta), guarda uma cópia do .env e do compose, escreve as
# variáveis, recria SÓ o serviço `auth` e confere. Falhou alguma coisa: volta tudo como estava.
# Pode rodar de novo: não duplica nada. O segredo nunca aparece na tela.
set -euo pipefail
umask 077

PROJETO="${M1_PROJETO_SUPABASE:-m1-supabase}"
APP_ENV="${M1_APP_ENV:-/opt/m1-growth-crm/.env.local}"
ESPERA="${M1_ESPERA:-90}"

diz() { printf '%s\n' "$*"; }
para() { printf '\nPAROU: %s\n' "$*" >&2; exit 1; }

conteiner() {
  docker ps -q -f "label=com.docker.compose.project=$PROJETO" -f "label=com.docker.compose.service=$1" | head -n 1
}
etiqueta() { docker inspect -f "{{ index .Config.Labels \"com.docker.compose.project.$2\" }}" "$1"; }
valor() { # valor <arquivo> <CHAVE>: a última definição vale, sem aspas
  { grep -E "^$2=" "$1" 2>/dev/null || true; } | tail -n 1 | cut -d= -f2- | tr -d '\r' |
    sed -E 's/^"(.*)"$/\1/; s/^'"'"'(.*)'"'"'$/\1/'
}

command -v docker >/dev/null || para "este comando é para a VPS (não achei o Docker)."
command -v python3 >/dev/null || para "não achei o python3 nesta máquina."

AUTH=$(conteiner auth)
[ -n "$AUTH" ] || para "o serviço de login do Supabase não está rodando."
PASTA=$(etiqueta "$AUTH" working_dir)
IFS=, read -r -a ARQUIVOS <<<"$(etiqueta "$AUTH" config_files)"
ENVFILE=$(etiqueta "$AUTH" environment_file)
[ -n "$ENVFILE" ] && [ "$ENVFILE" != "<no value>" ] || ENVFILE="$PASTA/.env"
[ -f "$ENVFILE" ] || para "não achei o arquivo de configuração do Supabase."

NOSSO=""
COMPOSE=(docker compose -p "$PROJETO" --project-directory "$PASTA" --env-file "$ENVFILE")
for a in "${ARQUIVOS[@]}"; do
  COMPOSE+=(-f "$a")
  case "$a" in */docker-compose.m1.yml) NOSSO="$a" ;; esac
done
[ -n "$NOSSO" ] && [ -f "$NOSSO" ] || para "não achei o docker-compose.m1.yml em uso."
"${COMPOSE[@]}" config -q || para "a configuração atual do Supabase já está com erro; nada foi mudado."

PUBLICO=$(valor "$ENVFILE" SUPABASE_PUBLIC_URL)
PUBLICO="${PUBLICO%/}"
case "$PUBLICO" in https://*) ;; *) para "o SUPABASE_PUBLIC_URL não é um endereço https." ;; esac
APP=$(valor "$APP_ENV" NEXT_PUBLIC_APP_URL)
APP="${APP%/}"
case "$APP" in https://*) ;; *) para "não achei o endereço do app em $APP_ENV." ;; esac
RETORNO="$PUBLICO/auth/v1/callback"

# ── A credencial ──────────────────────────────────────────────────────────────────────────────────────────
banco() { docker exec -i "$BANCO" psql -U postgres -d postgres -v ON_ERROR_STOP=1 -Atqc "$1" 2>/dev/null </dev/null || true; }
ID=""
SEGREDO=""
BANCO=$(conteiner db)
if [ -n "$BANCO" ]; then
  ID=$(banco "select client_id from public.platform_google_oauth where id = 1")
  SEGREDO=$(banco "select public.fn_decrypt_oauth(client_secret_encrypted) from public.platform_google_oauth where id = 1")
fi
if [ -n "$ID" ] && [ -n "$SEGREDO" ]; then
  diz "Achei a credencial do Google cadastrada na tela de administração. Vou usar a mesma."
else
  diz "Não achei a credencial completa na tela de administração. Cole as duas informações do console do Google."
  read -r -p "ID do cliente (termina em .apps.googleusercontent.com): " ID
  read -r -s -p "Chave secreta do cliente (não aparece enquanto você cola): " SEGREDO
  echo
fi
ID=$(tr -d '[:space:]' <<<"$ID")
SEGREDO=$(tr -d '[:space:]' <<<"$SEGREDO")
# O formato também garante que nada aqui vira comando ou variável dentro do .env.
[[ "$ID" =~ ^[A-Za-z0-9._-]+\.apps\.googleusercontent\.com$ ]] ||
  para "o ID do cliente não parece certo (tem de terminar em .apps.googleusercontent.com). Nada foi mudado."
[[ "$SEGREDO" =~ ^[A-Za-z0-9_-]{10,}$ ]] || para "a chave secreta não parece certa. Nada foi mudado."

# ── Cópias, e a volta atrás ───────────────────────────────────────────────────────────────────────────────
MARCA=$(date +%Y%m%d-%H%M%S)
COPIA_ENV="$ENVFILE.antes-do-google-$MARCA"
COPIA_COMPOSE="$NOSSO.antes-do-google-$MARCA"
cp -p "$ENVFILE" "$COPIA_ENV"
cp -p "$NOSSO" "$COPIA_COMPOSE"

RECRIOU=0
volta_atras() {
  trap - ERR INT TERM
  diz ""
  diz "Algo falhou. Voltando como estava…"
  # `cat >` e não `mv`: mantém o dono e a permissão do arquivo.
  cat "$COPIA_ENV" >"$ENVFILE"
  cat "$COPIA_COMPOSE" >"$NOSSO"
  if [ "$RECRIOU" = 1 ]; then
    "${COMPOSE[@]}" up -d --no-deps --pull never auth >/dev/null 2>&1 || {
      diz "ATENÇÃO: o serviço de login não voltou sozinho. Mande esta tela para o suporte."
      exit 1
    }
  fi
  rm -f "$COPIA_ENV" "$COPIA_COMPOSE"
  para "${1:-o login com Google não foi ligado}. O login por e-mail e senha continua como antes."
}
trap 'volta_atras' ERR INT TERM

# ── Escrever ──────────────────────────────────────────────────────────────────────────────────────────────
# O segredo vai pelo ambiente, nunca na linha de comando (que qualquer usuário vê no `ps`).
G_ID="$ID" G_SEGREDO="$SEGREDO" G_RETORNO="$RETORNO" G_APP="$APP" G_ENV="$ENVFILE" G_COMPOSE="$NOSSO" python3 - <<'PY'
import os, re

caminho = os.environ["G_ENV"]
with open(caminho, encoding="utf-8") as f:
    linhas = f.read().split("\n")
while linhas and linhas[-1] == "":
    linhas.pop()


def ler(chave):
    achados = [l.split("=", 1)[1].strip().strip("\"'") for l in linhas if l.startswith(chave + "=")]
    return achados[-1] if achados else ""


def gravar(chave, valor):
    global linhas
    nova, posta = [], False
    for l in linhas:
        if l.startswith(chave + "="):
            if not posta:
                nova.append(f"{chave}={valor}")
                posta = True
            continue
        nova.append(l)
    if not posta:
        nova.append(f"{chave}={valor}")
    linhas = nova


gravar("GOOGLE_ENABLED", "true")
gravar("GOOGLE_CLIENT_ID", os.environ["G_ID"])
gravar("GOOGLE_SECRET", os.environ["G_SEGREDO"])
gravar("GOOGLE_REDIRECT_URI", os.environ["G_RETORNO"])
# Para onde o login pode devolver a pessoa. `**` porque a volta leva ?next= ou ?convite=.
volta = os.environ["G_APP"] + "/auth/callback**"
permitidos = [u.strip() for u in ler("ADDITIONAL_REDIRECT_URLS").split(",") if u.strip()]
if volta not in permitidos:
    gravar("ADDITIONAL_REDIRECT_URLS", ",".join(permitidos + [volta]))
with open(caminho, "w", encoding="utf-8") as f:
    f.write("\n".join(linhas) + "\n")

VARIAVEIS = [
    ("GOTRUE_EXTERNAL_GOOGLE_ENABLED", "${GOOGLE_ENABLED:-false}"),
    ("GOTRUE_EXTERNAL_GOOGLE_CLIENT_ID", "${GOOGLE_CLIENT_ID:-}"),
    ("GOTRUE_EXTERNAL_GOOGLE_SECRET", "${GOOGLE_SECRET:-}"),
    ("GOTRUE_EXTERNAL_GOOGLE_REDIRECT_URI", "${GOOGLE_REDIRECT_URI:-}"),
]
caminho = os.environ["G_COMPOSE"]
with open(caminho, encoding="utf-8") as f:
    linhas = f.read().split("\n")
nomes = tuple(n for n, _ in VARIAVEIS)
linhas = [l for l in linhas if not re.match(r"\s*(-\s*)?[\"']?(" + "|".join(nomes) + r")\b", l)]


def recuo(l):
    return len(l) - len(l.lstrip(" "))


def vazia(l):
    return not l.strip() or l.lstrip().startswith("#")


def bloco(inicio):
    """Índice depois da última linha que pertence ao bloco aberto em `inicio`."""
    fim = inicio + 1
    for i in range(inicio + 1, len(linhas)):
        if vazia(linhas[i]):
            continue
        if recuo(linhas[i]) <= recuo(linhas[inicio]):
            break
        fim = i + 1
    return fim


def achar(padrao, de, ate):
    return next((i for i in range(de, ate) if re.match(padrao, linhas[i])), None)


def filhos(inicio):
    return next((recuo(linhas[i]) for i in range(inicio + 1, bloco(inicio)) if not vazia(linhas[i])), None)


servicos = achar(r"services:\s*(#.*)?$", 0, len(linhas))
if servicos is None:
    raise SystemExit("o docker-compose.m1.yml não tem a parte 'services'")
passo = filhos(servicos) or 2
auth = achar(rf" {{{passo}}}auth:\s*(#.*)?$", servicos + 1, bloco(servicos))
if auth is None:
    e = " " * passo
    linhas[servicos + 1 : servicos + 1] = [e + "auth:", e * 2 + "environment:"] + [
        f'{e * 3}{n}: "{v}"' for n, v in VARIAVEIS
    ]
else:
    dentro = filhos(auth) or passo * 2
    amb = achar(rf" {{{dentro}}}environment:\s*(#.*)?$", auth + 1, bloco(auth))
    if amb is None:
        linhas[auth + 1 : auth + 1] = [" " * dentro + "environment:"] + [
            f'{" " * (dentro + passo)}{n}: "{v}"' for n, v in VARIAVEIS
        ]
    else:
        r = filhos(amb)
        primeira = next((l for l in linhas[amb + 1 : bloco(amb)] if not vazia(l)), "")
        lista = primeira.lstrip().startswith("- ")
        e = " " * (r if r is not None else dentro + passo)
        linhas[amb + 1 : amb + 1] = [
            f'{e}- "{n}={v}"' if lista else f'{e}{n}: "{v}"' for n, v in VARIAVEIS
        ]
with open(caminho, "w", encoding="utf-8") as f:
    f.write("\n".join(linhas))
PY
"${COMPOSE[@]}" config -q

diz "Reiniciando só o serviço de login (alguns segundos)…"
RECRIOU=1
"${COMPOSE[@]}" up -d --no-deps --pull never auth >/dev/null 2>&1

# ── Conferir ──────────────────────────────────────────────────────────────────────────────────────────────
ligado=0
for _ in $(seq 1 "$ESPERA"); do
  NOVO=$(conteiner auth)
  if [ -n "$NOVO" ]; then
    r=$(docker exec "$NOVO" wget -qO- http://localhost:9999/settings 2>/dev/null || true)
    if python3 -c 'import json,sys; sys.exit(0 if json.load(sys.stdin)["external"]["google"] is True else 1)' <<<"$r" 2>/dev/null; then
      ligado=1
      break
    fi
  fi
  sleep 1
done
[ "$ligado" = 1 ] || volta_atras "o serviço de login não confirmou o Google"
trap - ERR INT TERM
# As cópias têm segredo e só serviam para a volta atrás.
rm -f "$COPIA_ENV" "$COPIA_COMPOSE"

diz ""
diz "PRONTO: o login com Google está ligado."

# Última conferência, com o próprio Google: ele conhece o endereço de retorno?
ida=$(curl -s -o /dev/null -w '%{redirect_url}' --max-time 15 "$PUBLICO/auth/v1/authorize?provider=google" || true)
case "$ida" in
  https://accounts.google.com/*)
    fim=$(curl -sL -o /dev/null -w '%{url_effective}' --max-time 20 "$ida" || true)
    case "$fim" in
      */oauth/error*)
        diz ""
        diz "FALTA UM PASSO no console do Google: em 'URIs de redirecionamento autorizados', adicione"
        ;;
      *)
        diz "O endereço de retorno que precisa estar no console do Google é este:"
        ;;
    esac
    ;;
  *) diz "Não consegui conferir com o Google daqui. O endereço que precisa estar no console dele é este:" ;;
esac
diz ""
diz "  $RETORNO"
diz ""
