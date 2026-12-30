# Checklist para publicar o plano Essencial

Faça na ordem. Cada passo diz o que você deve ver.

## 1. O app novo no ar

- [ ] O build ficou verde no GitHub (Actions › `build-m1`). A VPS troca sozinha em até 2 minutos.
- [ ] Abra o app e aperte Ctrl+Shift+R. **Deve ver:** tudo como antes. Nenhuma empresa muda de plano sozinha.

## 2. As duas atualizações do banco (na VPS, uma vez só)

Antes, confira que o backup do dia existe. Depois, no terminal da VPS, um comando por vez.

Entrar na pasta do app:

```bash
cd /opt/m1-growth-crm
```

Buscar os arquivos novos:

```bash
git fetch origin main
```

Criar o plano de cada empresa (todas começam no Completo):

```bash
git show origin/main:supabase/migrations/20270114110000_0745_plano_da_empresa.sql | docker exec -i "$(docker ps -q -f label=com.docker.compose.project=m1-supabase -f label=com.docker.compose.service=db)" psql -U postgres -d postgres -v ON_ERROR_STOP=1 -1 -q
```

Impedir dois clientes no mesmo horário (vale só para empresas no Essencial):

```bash
git show origin/main:supabase/migrations/20270114120000_0746_agenda_sem_sobreposicao.sql | docker exec -i "$(docker ps -q -f label=com.docker.compose.project=m1-supabase -f label=com.docker.compose.service=db)" psql -U postgres -d postgres -v ON_ERROR_STOP=1 -1 -q
```

- [ ] Nenhum dos dois mostrou `ERROR`. Se mostrar, nada foi gravado: pare e mande a mensagem ao Claude.

## 3. A demonstração

- [ ] Empresas › "Empresa de demonstração" › Criar.
- [ ] Entre em "Barbearia Modelo (demonstração)" pelo seletor de empresas. **Deve ver:** Início com a agenda
      do dia, Inbox com 3 conversas, clientes, vendas e o site.
- [ ] Abra `/agendar/barbearia-modelo` no celular e marque um horário. **Deve ver:** ele na Agenda.
- [ ] Antes de mostrar a alguém em outro dia, clique de novo no botão e escolha "Apagar e refazer".

Nenhum WhatsApp sai da demonstração. O link dela é público: não cadastre gente de verdade ali.

## 4. O primeiro cliente de verdade

- [ ] Empresas › a empresa › Configurações › Plano › Essencial.
- [ ] Agenda › Configurar a agenda: serviços com preço e duração, profissionais e horários.
- [ ] Ligue a página de agendamento e marque um horário de teste pelo celular.
- [ ] Meu site › Nova landing page: monte a página, cole o link dela e ponha o status em "No ar". Só a
      agência (administrador da instalação) vê esta parte.
- [ ] Marque um horário pela landing page. **Deve ver:** a pessoa em Clientes e o horário na Agenda.
- [ ] Entre como o dono da empresa em Meu site. **Deve ver:** só a prévia da página, sem nada para editar.
- [ ] Convide o dono da empresa e confira com ele que o menu mostra só o que é do Essencial.

## 5. WhatsApp (teste com o SEU número antes do cliente)

Até aqui o envio só foi testado com um WhatsApp simulado.

- [ ] Agenda › Configurar a agenda › WhatsApp: leia o QR Code com o celular da empresa.
- [ ] Libere o envio e ligue o aviso de horário marcado.
- [ ] Marque um horário com o seu próprio número. **Deve chegar:** o aviso, em poucos minutos.
- [ ] Ligue o lembrete, marque algo para dentro da antecedência escolhida e responda "1".
      **Deve ver:** o horário virar Confirmado.
- [ ] Mande uma mensagem do seu celular. **Deve ver:** ela no Inbox, e a sua resposta chegando.

Se nada chegar, confira na VPS o serviço de WhatsApp, o `m1-worker` e as rotinas do crontab.

## 6. Se algo der errado

- **Uma empresa estranhou o plano:** volte para Completo na ficha dela. Nenhum dado se perde.
- **Mensagem indevida:** desligue o aviso e o lembrete na aba WhatsApp da Agenda.
- **O app não abriu depois do build:** a VPS volta sozinha para a versão anterior. Avise o Claude.
- **As duas atualizações do banco** não precisam ser desfeitas: só acrescentam, e o app antigo funciona com elas.
