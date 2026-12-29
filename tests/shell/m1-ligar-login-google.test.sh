#!/usr/bin/env bash
# deploy/vps/m1-ligar-login-google.sh com docker e curl falsos (o `compose config` é o de verdade, quando existe).
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SCRIPT="$ROOT/deploy/vps/m1-ligar-login-google.sh"
T=$(mktemp -d /tmp/m1-google.XXXXXX)
trap 'rm -rf "$T"' EXIT
falhas=0
confere() { if eval "$2"; then echo "  ok  $1"; else echo "  FALHOU  $1"; falhas=1; sed 's/^/      /' "$T/saida"; fi; }
DOCKER_REAL=$(command -v docker || true)
SEGREDO="GOCSPX-segredo_de_teste-123"

mkdir "$T/bin" "$T/sb"
cat >"$T/bin/docker" <<FIM
#!/usr/bin/env bash
echo "docker \$*" >>"$T/chamadas"
case "\$1" in
  ps) case "\$*" in *service=auth*) echo auth1 ;; *service=db*) [ -f "$T/sem-banco" ] || echo db1 ;; esac ;;
  inspect) case "\$*" in
      *working_dir*) echo "$T/sb" ;;
      *config_files*) echo "$T/sb/docker-compose.yml,$T/sb/docker-compose.m1.yml" ;;
      *environment_file*) echo "" ;;
    esac ;;
  exec) case "\$*" in
      *client_secret_encrypted*) echo "$SEGREDO" ;;
      *client_id*) echo "123-abc.apps.googleusercontent.com" ;;
      *settings*) [ -f "$T/ligou" ] && echo '{"external":{"google":true}}' || echo '{"external":{"google":false}}' ;;
    esac ;;
  compose) case "\$*" in
      *" config"*) if [ -n "$DOCKER_REAL" ]; then exec "$DOCKER_REAL" "\$@"; fi ;;
      *" up "*) [ -f "$T/quebrado" ] || touch "$T/ligou" ;;
    esac ;;
esac
FIM
cat >"$T/bin/curl" <<FIM
#!/usr/bin/env bash
case "\$*" in
  *authorize*) printf 'https://accounts.google.com/o/oauth2/v2/auth?x=1' ;;
  *) cat "$T/fim-no-google" ;;
esac
FIM
chmod 755 "$T/bin/"*
echo 'NEXT_PUBLIC_APP_URL="https://app.exemplo.test"' >"$T/app.env"

prepara() { # prepara <conteúdo do docker-compose.m1.yml>
  rm -f "$T/ligou" "$T/quebrado" "$T/sem-banco" "$T"/sb/*antes*
  printf 'https://accounts.google.com/v3/signin/identifier' >"$T/fim-no-google"
  cat >"$T/sb/docker-compose.yml" <<'FIM'
name: m1-supabase
services:
  auth:
    image: exemplo/auth
    environment:
      GOTRUE_SITE_URL: ${SITE_URL}
      GOTRUE_URI_ALLOW_LIST: ${ADDITIONAL_REDIRECT_URLS}
  db:
    image: exemplo/db
FIM
  printf '%s' "$1" >"$T/sb/docker-compose.m1.yml"
  printf 'SITE_URL=https://app.exemplo.test\nSUPABASE_PUBLIC_URL=https://supabase.exemplo.test\nADDITIONAL_REDIRECT_URLS=https://app.exemplo.test/auth/confirm\nOUTRA=fica' >"$T/sb/.env"
  chmod 600 "$T/sb/.env"
  cp "$T/sb/.env" "$T/env.antes" && cp "$T/sb/docker-compose.m1.yml" "$T/m1.antes"
}
roda() {
  : >"$T/chamadas"
  PATH="$T/bin:$PATH" M1_APP_ENV="$T/app.env" M1_ESPERA=1 bash "$SCRIPT" >"$T/saida" 2>&1 </dev/null
  SAIDA=$?
}
intacto() { cmp -s "$T/sb/.env" "$T/env.antes" && cmp -s "$T/sb/docker-compose.m1.yml" "$T/m1.antes" && ! ls "$T"/sb/*antes* >/dev/null 2>&1; }
final() { # as variáveis como o contêiner as recebe
  [ -n "$DOCKER_REAL" ] || return 0
  "$DOCKER_REAL" compose --project-directory "$T/sb" --env-file "$T/sb/.env" -f "$T/sb/docker-compose.yml" \
    -f "$T/sb/docker-compose.m1.yml" config 2>&1 | grep -qF -- "$1"
}
completo() {
  final 'GOTRUE_EXTERNAL_GOOGLE_ENABLED: "true"' &&
    final 'GOTRUE_EXTERNAL_GOOGLE_CLIENT_ID: 123-abc.apps.googleusercontent.com' &&
    final "GOTRUE_EXTERNAL_GOOGLE_SECRET: $SEGREDO" &&
    final 'GOTRUE_EXTERNAL_GOOGLE_REDIRECT_URI: https://supabase.exemplo.test/auth/v1/callback' &&
    final 'GOTRUE_URI_ALLOW_LIST: https://app.exemplo.test/auth/confirm,https://app.exemplo.test/auth/callback**'
}

MAPA=$'# nosso\nservices:\n  db:\n    mem_limit: 2g\n  auth:\n    mem_limit: 256m\n    environment:\n      # comentário\n      GOTRUE_X: "1"\n\nnetworks:\n  default: {}\n'
LISTA=$'services:\n  auth:\n    environment:\n      - GOTRUE_X=1\n    mem_limit: 256m\n'
SEM_AMB=$'services:\n    auth:\n        mem_limit: 256m\n    db:\n        mem_limit: 2g\n'
SEM_AUTH=$'services:\n  db:\n    mem_limit: 2g\n'
for caso in MAPA LISTA SEM_AMB SEM_AUTH; do
  prepara "${!caso}"
  roda
  confere "liga ($caso)" "[ $SAIDA = 0 ] && completo"
done

prepara "$MAPA"
roda
confere "mantém o que já havia" "final 'GOTRUE_X: \"1\"' && final 'mem_limit: \"268435456\"' && grep -qx OUTRA=fica '$T/sb/.env'"
confere "o segredo não aparece na tela nem na linha de comando" "! grep -q '$SEGREDO' '$T/saida' '$T/chamadas'"
confere "só mexe no serviço de login" "[ \$(grep -c ' up ' '$T/chamadas') = 1 ] && grep -q 'up -d --no-deps --pull never auth$' '$T/chamadas'"
confere "o .env continua fechado e sem cópia do segredo" "[ \$(stat -c %a '$T/sb/.env') = 600 ] && ! ls '$T'/sb/*antes* >/dev/null 2>&1"
cp "$T/sb/.env" "$T/e1" && cp "$T/sb/docker-compose.m1.yml" "$T/c1"
roda
confere "rodar de novo não duplica" "[ $SAIDA = 0 ] && cmp -s '$T/e1' '$T/sb/.env' && cmp -s '$T/c1' '$T/sb/docker-compose.m1.yml'"

prepara "$MAPA"
printf 'https://accounts.google.com/signin/oauth/error?authError=x' >"$T/fim-no-google"
roda
confere "avisa quando falta o endereço no Google" "[ $SAIDA = 0 ] && grep -q 'FALTA UM PASSO' '$T/saida' && grep -q 'supabase.exemplo.test/auth/v1/callback' '$T/saida'"

prepara "$MAPA"
touch "$T/quebrado"
roda
confere "serviço não confirmou: volta tudo" "[ $SAIDA != 0 ] && intacto && [ \$(grep -c ' up ' '$T/chamadas') = 2 ]"

prepara "$MAPA"
touch "$T/sem-banco"
roda
confere "sem credencial: para sem mexer" "[ $SAIDA != 0 ] && intacto && ! grep -q ' up ' '$T/chamadas'"

prepara $'x: 1\n'
roda
confere "compose sem serviços: volta tudo" "[ $SAIDA != 0 ] && intacto && ! grep -q ' up ' '$T/chamadas'"

[ $falhas = 0 ] && echo "tudo certo" || exit 1
