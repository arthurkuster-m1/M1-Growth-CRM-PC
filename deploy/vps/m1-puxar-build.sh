#!/bin/bash
# Mantém a VPS igual ao build publicado (release `m1-build-latest`, feito por .github/workflows/build-m1.yml):
#   1. leva a pasta do código ao mesmo commit do build;
#   2. reinstala as dependências se o pnpm-lock.yaml mudou;
#   3. troca a pasta `.next` e reinicia o app (se o app não subir, volta ao build anterior);
#   4. reinicia o worker, que roda o código da pasta, e confere se ele ficou de pé.
# Roda a cada 2 min pelo timer `m1-puxar-build.timer`; também serve rodar à mão:
#   sudo /usr/local/bin/m1-puxar-build.sh
# O que falhar aparece em `journalctl -u m1-puxar-build`, o serviço fica "failed" e a próxima rodada tenta de novo.
#
# ⚠️ O serviço roda como root, mas git e pnpm rodam como o DONO da pasta: o root não tem o apelido de SSH
# do GitHub, e o git recusa pasta de outro usuário. Foi assim que a pasta ficou parada de 05/11 a 22/12/2026
# sem nenhum aviso.
#
# Este arquivo é COPIADO para a VPS: mudou aqui, reinstale com
#   sudo install -m 755 /opt/m1-growth-crm/deploy/vps/m1-puxar-build.sh /usr/local/bin/m1-puxar-build.sh
set -euo pipefail

REPO="${M1_REPO:-arthurkuster-m1/M1-Growth-CRM-PC}"
DIR="${M1_DIR:-/opt/m1-growth-crm}"
ESTADO="${M1_ESTADO:-/var/lib/m1-build}"
TRAVA="${M1_TRAVA:-/var/lock/m1-puxar-build.lock}"
ESPERA_DO_WORKER="${M1_ESPERA_DO_WORKER:-45}"
mkdir -p "$ESTADO"

# Uma execução por vez.
exec 9>"$TRAVA"
flock -n 9 || exit 0

DONO=$(stat -c %U "$DIR")
CASA=$(getent passwd "$DONO" | cut -d: -f6)
como_dono() {
  if [ "$(id -un)" = "$DONO" ]; then "$@"; else runuser -u "$DONO" -- env HOME="$CASA" "$@"; fi
}

# O repositório é PRIVADO: sem chave o GitHub responde 404. A chave é um token "fine-grained" só deste
# repositório, com a permissão Contents em leitura, num arquivo que só o root lê (deploy/vps/LEIA-ME-PUXADOR.md).
CHAVE="${M1_CHAVE_DO_GITHUB:-/etc/m1-github-token}"
github() { # a chave vai por arquivo, nunca na linha de comando (que qualquer usuário vê no `ps`)
  if [ -s "$CHAVE" ]; then
    curl -H @<(printf 'Authorization: Bearer %s\n' "$(tr -d '[:space:]' <"$CHAVE")") "$@"
  else
    curl "$@"
  fi
}

json=$(github -fsS --max-time 20 "https://api.github.com/repos/$REPO/releases/tags/m1-build-latest") || {
  if [ -s "$CHAVE" ]; then
    echo "[m1] ERRO: o GitHub não entregou o build. A chave de $CHAVE venceu ou perdeu a permissão?" >&2
  else
    echo "[m1] ERRO: falta a chave de leitura do GitHub em $CHAVE; o site NÃO está sendo atualizado." >&2
  fi
  exit 1
}
leitura() { python3 -c "$1" <<<"$json"; }
sha=$(leitura 'import json,sys; print(((json.load(sys.stdin).get("body") or "").strip().splitlines() or [""])[0])')
# `url` (a da API), não `browser_download_url`: num repositório privado só ela aceita a chave.
url=$(leitura 'import json,sys
for a in json.load(sys.stdin).get("assets", []):
    if a["name"] == "m1-build.tgz" and a.get("state") == "uploaded":
        print(a["url"])')
[ -n "$sha" ] && [ -n "$url" ] || exit 0 # o arquivo novo ainda está subindo: a próxima rodada pega

falhou=0
erro() {
  echo "[m1] ERRO: $*" >&2
  falhou=1
}

tmp=$(mktemp -d /var/tmp/m1-build.XXXXXX)
trap 'rm -rf "$tmp"' EXIT

build_novo=0
if [ "$sha" != "$(cat "$ESTADO/ultimo-sha" 2>/dev/null || true)" ]; then
  build_novo=1
  echo "[m1] build novo: $sha"
  github -fsSL --max-time 900 -H "Accept: application/octet-stream" -o "$tmp/m1-build.tgz" "$url"
  tar -tzf "$tmp/m1-build.tgz" >/dev/null # o arquivo veio inteiro?
  mkdir "$tmp/x"
  tar -xzf "$tmp/m1-build.tgz" -C "$tmp/x"
  [ -f "$tmp/x/.next/BUILD_ID" ] || { echo "[m1] arquivo sem BUILD_ID, ignorado"; exit 1; }
fi

# ── 1. Código ────────────────────────────────────────────────────────────────
codigo_em_dia() { como_dono git -C "$DIR" merge-base --is-ancestor "$sha" HEAD 2>/dev/null; }
atualizar_codigo() {
  codigo_em_dia && return 0
  local estado
  estado=$(como_dono git -C "$DIR" status --porcelain --untracked-files=no) || {
    erro "o git não abriu a pasta $DIR como $DONO"
    return 1
  }
  [ -z "$estado" ] || { erro "a pasta tem arquivo alterado à mão, o código não foi atualizado: $estado"; return 1; }
  como_dono git -C "$DIR" fetch -q origin main || { erro "não consegui baixar a main do GitHub (git fetch)"; return 1; }
  como_dono git -C "$DIR" merge -q --ff-only "$sha" || {
    erro "a pasta se separou da main (há commit que só existe aqui?), o código não foi atualizado"
    return 1
  }
  echo "[m1] código atualizado para $sha"
}
codigo_ok=1
atualizar_codigo || codigo_ok=0

# ── 2. Dependências: só reinstala se o pnpm-lock.yaml mudou desde a última vez. ──
atual_lock=$(sha256sum "$DIR/pnpm-lock.yaml" | cut -d' ' -f1)
if [ "$atual_lock" != "$(cat "$ESTADO/lock-hash" 2>/dev/null || true)" ]; then
  # O pnpm vem do nvm do dono da pasta, que um shell não interativo não carrega sozinho.
  # shellcheck disable=SC2016
  como_dono bash -c '
    [ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh" >/dev/null
    cd "$1" && CI=true pnpm install --frozen-lockfile' _ "$DIR" || { erro "pnpm install falhou; nada foi trocado"; exit 1; }
  echo "$atual_lock" >"$ESTADO/lock-hash"
fi

# ── 3. App ───────────────────────────────────────────────────────────────────
if [ "$build_novo" = 1 ]; then
  cd "$DIR"
  rm -rf .next.antigo
  mv .next .next.antigo
  mv "$tmp/x/.next" .next
  # O app roda como o dono da pasta (m1-app.service); o Next escreve cache dentro de .next.
  chown -R "$DONO:" .next
  systemctl restart m1-app

  ok=0
  for _ in 1 2 3 4 5 6 7 8 9 10 11 12; do
    sleep "${M1_PAUSA_DO_APP:-5}"
    codigo=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 http://localhost:3001/login || true)
    if [ "$codigo" = "200" ] || [ "$codigo" = "307" ]; then ok=1; break; fi
  done
  if [ "$ok" != 1 ]; then
    echo "[m1] o app não subiu com o build novo — voltando ao anterior"
    rm -rf .next
    mv .next.antigo .next
    systemctl restart m1-app
    exit 1
  fi
  echo "$sha" >"$ESTADO/ultimo-sha"
  echo "[m1] no ar: $sha"
fi

# ── 4. Worker ────────────────────────────────────────────────────────────────
# Só com o código em dia: reiniciar com a pasta parada só repetiria o código velho.
if [ "$codigo_ok" = 1 ] && systemctl is-enabled --quiet m1-worker 2>/dev/null; then
  versao=$(como_dono git -C "$DIR" rev-parse HEAD)
  if [ "$versao" != "$(cat "$ESTADO/worker-sha" 2>/dev/null || true)" ]; then
    systemctl restart m1-worker
    quedas_antes=$(systemctl show -p NRestarts --value m1-worker)
    sleep "$ESPERA_DO_WORKER" # "ativo" logo depois de partir não prova nada: ele pode estar caindo e voltando
    quedas_depois=$(systemctl show -p NRestarts --value m1-worker)
    if systemctl is-active --quiet m1-worker && [ "$quedas_antes" = "$quedas_depois" ]; then
      echo "$versao" >"$ESTADO/worker-sha"
      echo "[m1] worker de pé com o código $versao"
    else
      erro "o worker não ficou de pé; veja: journalctl -u m1-worker -n 50"
    fi
  fi
fi

exit "$falhou"
