#!/usr/bin/env bash
# O puxador da VPS (deploy/vps/m1-puxar-build.sh) com um repositório de verdade e curl/systemctl/pnpm falsos.
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SCRIPT="$ROOT/deploy/vps/m1-puxar-build.sh"
T=$(mktemp -d /tmp/m1-puxar.XXXXXX)
chmod 755 "$T"
trap 'rm -rf "$T"' EXIT
falhas=0
confere() { if eval "$2"; then echo "  ok  $1"; else echo "  FALHOU  $1"; falhas=1; sed 's/^/      /' "$T/saida"; fi; }

g() { git -c user.email=t@t -c user.name=t -c init.defaultBranch=main "$@"; }
g init -q "$T/origem"
mkdir "$T/origem/.next.modelo"
echo v1 >"$T/origem/pnpm-lock.yaml"
printf '.next*\n' >"$T/origem/.gitignore"
g -C "$T/origem" add -A && g -C "$T/origem" commit -qm v1
g clone -q "$T/origem" "$T/app"
mkdir "$T/app/.next" && echo velho >"$T/app/.next/BUILD_ID"

publica() { # novo commit na origem + build dele
  echo "$1" >"$T/origem/arquivo" && echo "lock-$1" >"$T/origem/pnpm-lock.yaml"
  g -C "$T/origem" add -A && g -C "$T/origem" commit -qm "$1"
  SHA=$(git -C "$T/origem" rev-parse HEAD)
  rm -rf "$T/pacote" && mkdir -p "$T/pacote/.next" && echo "$1" >"$T/pacote/.next/BUILD_ID"
  tar -czf "$T/m1-build.tgz" -C "$T/pacote" .next
  printf '{"body":"%s","assets":[{"name":"m1-build.tgz","state":"uploaded","url":"http://build/x.tgz"}]}' "$SHA" >"$T/release.json"
}

mkdir "$T/bin"
cat >"$T/bin/curl" <<FIM
#!/usr/bin/env bash
case "\$1 \$2" in "-H @"*) echo "chave: \$(cat "\${2#@}")" >>"$T/chaves"; ps -o args= -p \$\$ >>"$T/linhas" ;; esac
[ -f "$T/privado" ] && [ ! -s "$T/chave" ] && case "\$*" in *releases/tags*) exit 22 ;; esac
case "\$*" in
  *releases/tags*) cat "$T/release.json" ;;
  *localhost:3001*) printf 200 ;;
  *) while [ "\$1" != "-o" ]; do shift; done; cp "$T/m1-build.tgz" "\$2" ;;
esac
FIM
cat >"$T/bin/systemctl" <<FIM
#!/usr/bin/env bash
case "\$1" in
  restart) echo "restart \$2" >>"$T/chamadas" ;;
  show) n=\$(cat "$T/quedas" 2>/dev/null || echo 0); echo "\$n"; [ -f "$T/caindo" ] && echo \$((n + 1)) >"$T/quedas" ;;
esac
exit 0
FIM
cat >"$T/bin/pnpm" <<FIM
#!/usr/bin/env bash
echo "pnpm \$*" >>"$T/chamadas"
FIM
chmod 755 "$T/bin/"*
touch "$T/chamadas" && chmod 666 "$T/chamadas"

roda() {
  : >"$T/chamadas"
  PATH="$T/bin:$PATH" M1_CHAVE_DO_GITHUB="$T/chave" M1_DIR="$T/app" M1_ESTADO="$T/estado" M1_TRAVA="$T/trava" M1_ESPERA_DO_WORKER=0 M1_PAUSA_DO_APP=0 \
    bash "$SCRIPT" >"$T/saida" 2>&1
  SAIDA=$?
}
cabeca() { git -c safe.directory="$T/app" -C "$T/app" rev-parse HEAD; }
chamou() { grep -q "$1" "$T/chamadas"; }

echo "build novo"
publica v2; roda
confere "sai com sucesso" '[ $SAIDA = 0 ]'
confere "pasta no commit do build" '[ "$(cabeca)" = "$SHA" ]'
confere "troca o .next" 'grep -q v2 "$T/app/.next/BUILD_ID"'
confere "instala, reinicia app e worker" 'chamou "pnpm install" && chamou "restart m1-app" && chamou "restart m1-worker"'

echo "rodada sem novidade"
roda
confere "não reinicia nada" '[ $SAIDA = 0 ] && [ ! -s "$T/chamadas" ]'

echo "pasta com commit que só existe nela"
g -C "$T/app" commit -q --allow-empty -m so-daqui
publica v3; roda
confere "avisa e sai com erro" '[ $SAIDA = 1 ] && grep -q "se separou da main" "$T/saida"'
confere "o site atualiza mesmo assim" 'grep -q v3 "$T/app/.next/BUILD_ID"'
confere "não reinicia o worker com código velho" '! chamou "restart m1-worker"'

echo "pasta consertada, mesmo build"
g -C "$T/app" reset -q --hard HEAD~1
roda
confere "atualiza o código sozinho" '[ $SAIDA = 0 ] && [ "$(cabeca)" = "$SHA" ]'
confere "reinicia o worker e não o app" 'chamou "restart m1-worker" && ! chamou "restart m1-app"'

echo "arquivo alterado à mão"
echo mexido >"$T/app/arquivo"; publica v4; roda
confere "avisa qual arquivo" '[ $SAIDA = 1 ] && grep -q "arquivo" "$T/saida" && grep -q "alterado à mão" "$T/saida"'
g -C "$T/app" checkout -q -- arquivo

echo "worker que cai e volta"
touch "$T/caindo"; roda
confere "não dá o worker por atualizado" '[ $SAIDA = 1 ] && grep -q "não ficou de pé" "$T/saida" && [ "$(cat "$T/estado/worker-sha")" != "$SHA" ]'
rm "$T/caindo"; roda
confere "tenta de novo na rodada seguinte" '[ $SAIDA = 0 ] && [ "$(cat "$T/estado/worker-sha")" = "$SHA" ]'

echo "repositório privado"
touch "$T/privado"; roda
confere "sem a chave, avisa e falha (não sai calado)" '[ $SAIDA = 1 ] && grep -q "falta a chave de leitura" "$T/saida"'
echo "segredo-de-teste" >"$T/chave"; publica v4b; roda
confere "com a chave, baixa e atualiza" '[ $SAIDA = 0 ] && grep -q v4b "$T/app/.next/BUILD_ID"'
confere "a chave vai na consulta e no download" '[ "$(grep -c "Bearer segredo-de-teste" "$T/chaves")" = 2 ]'
confere "a chave não aparece na linha de comando" '[ -s "$T/linhas" ] && ! grep -q segredo-de-teste "$T/linhas" && ! grep -q segredo-de-teste "$T/saida"'

if [ "$(id -u)" = 0 ]; then
  echo "serviço root, pasta de outro usuário"
  publica v5
  chown -R nobody "$T/app" "$T/origem" # a origem também, senão o git do `nobody` a recusa (na VPS é o GitHub)
  roda
  confere "atualiza o código como o dono da pasta" '[ $SAIDA = 0 ] && [ "$(cabeca)" = "$SHA" ]'
fi

[ "$falhas" = 0 ] && echo "puxador: tudo certo" || { echo "puxador: há falhas"; exit 1; }
