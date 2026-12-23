# A chave que a VPS usa para baixar o site novo

Quando o repositório está privado, a VPS precisa de uma chave **só de leitura** do GitHub. Sem ela o
`m1-puxar-build` falha e diz "falta a chave de leitura do GitHub" em `journalctl -u m1-puxar-build`.

1. No GitHub: **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate
   new token**. Em _Repository access_, "Only select repositories" e só este repositório. Em _Permissions →
   Repository permissions_, **Contents: Read-only**. Nada além disso.
2. Na VPS, este comando pede a chave (o que se cola não aparece na tela) e a guarda só para o root:

   ```bash
   read -rsp "Cole a chave e tecle Enter: " C && printf '%s' "$C" | sudo install -m 600 /dev/stdin /etc/m1-github-token; unset C; echo
   ```

3. Instale o puxador atual e rode uma vez:

   ```bash
   sudo install -m 755 /opt/m1-growth-crm/deploy/vps/m1-puxar-build.sh /usr/local/bin/m1-puxar-build.sh
   ```

   ```bash
   sudo /usr/local/bin/m1-puxar-build.sh
   ```

A chave tem validade: quando vencer, o puxador volta a falhar dizendo que ela venceu. Repita os passos 1 e 2.
