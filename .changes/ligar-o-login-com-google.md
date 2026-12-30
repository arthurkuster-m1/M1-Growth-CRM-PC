---
impacto: capacidade_nova
secao: adicionado
titulo: Um comando liga o "Entrar com Google" na VPS
---

O botão "Entrar com Google" dizia que o Google não estava habilitado mesmo com a credencial cadastrada, porque aquele cadastro vale só para a Agenda. `deploy/vps/m1-ligar-login-google.sh` leva a mesma credencial para o login, confere o resultado e desfaz tudo se algo falhar.
