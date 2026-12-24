/**
 * POR QUE a ação não aconteceu, em português.
 *
 * Os motivos técnicos vinham no `detail.reason` e NUNCA chegavam à tela: o ícone
 * de "pulou" aparecia sozinho, e quem montou a automação ficava sem saber se o
 * contato estava bloqueado, sem telefone, ou se a regra simplesmente não tinha
 * a quem escrever. `explicacao` é a frase que o backend já monta quando conhece
 * o caso (ver lib/automation/desfecho-do-envio.ts); este mapa cobre os motivos
 * que nascem no próprio executor.
 */
export const MOTIVO_DA_PARADA: Record<string, string> = {
  no_contact: "Esse lead entrou sem contato vinculado, então não havia para quem escrever.",
  contact_blocked: "O contato pediu para não receber mensagens (opt-out).",
  no_phone: "O contato não tem telefone cadastrado.",
  sem_numero_de_destino:
    "O campo «Para quem» ficou vazio para este lead: a variável escolhida não tem valor nele.",
  numero_invalido:
    "O número de «Para quem» não é um telefone válido. Use DDD e número, por exemplo 11 99999-8888.",
  sem_negocio_no_funil: "Este contato não tem negócio no funil da etapa escolhida.",
  missing_config: "Falta preencher alguma configuração desta ação — abra a automação e revise.",
  fora_da_janela_de_envio:
    "Está fora da janela de envio configurada para esse número. A mensagem sai sozinha quando ela reabrir.",
  modo_de_teste:
    "Modo de teste ligado: nada saiu daqui. Desligue o modo de teste em Automações, na aba Ajustes, para enviar de verdade.",
  aguardando_o_canal: "A mensagem está na fila e sai assim que o canal aceitar.",
  sem_agente_publicado:
    "O agente escolhido não tem versão publicada. Publique-o em Agentes de IA para a automação poder usá-lo.",
  ia_indisponivel:
    "A IA não está configurada nesta instalação — cadastre uma chave em Provedores de IA.",
  texto_vazio: "A IA não devolveu texto. Revise o contexto que você escreveu para ela.",
  /*
   * Os motivos abaixo chegam à tela pelos mesmos dois canais que os de cima
   * (`detail.reason` e `action.error`) e NÃO tinham frase: quem opera a
   * automação lia o código cru. A lista não é mantida a olho —
   * `tests/unit/motivo-de-parada-tem-frase.test.ts` varre o que as ações emitem
   * e reprova motivo sem frase aqui, com arquivo e linha de quem o emitiu.
   */
  membro_indeterminado:
    "Não deu para saber quem atende este contato: a consulta ao sistema falhou na hora (rede ou banco), e não é erro de configuração. Tente de novo em alguns minutos.",
  user_not_in_org:
    "A pessoa escolhida como responsável não é atendente desta equipe. Escolha outra pessoa na automação.",
  invalid_owner:
    "A pessoa escolhida como responsável não pode atender — o papel dela é só de visualização. Escolha um atendente.",
  missing_input:
    "A ação não recebeu o que precisava (o lead do evento ou a pessoa configurada). Abra a automação e revise.",
  aguardando_a_meta:
    "A Meta não respondeu agora. O sistema tenta de novo sozinho em alguns minutos.",
  no_tags:
    "Esta ação não tem nenhuma etiqueta escolhida. Abra a automação e escolha pelo menos uma.",
  no_target: "O evento que disparou a regra não trouxe um lead nem um contato para etiquetar.",
  no_lead_or_contact: "O evento que disparou a regra não trouxe um lead para criar ou mover.",
  cross_pipeline_move_not_allowed:
    "Mover um lead para outro funil está desligado nesta organização.",
  lead_already_transferred_in_event:
    "Outra regra deste mesmo evento já levou o lead para outro funil. Vale a primeira regra; esta não transfere de novo.",
  flow_not_active:
    "O funil escolhido não está ativo, então a inscrição não foi feita. Ative o funil ou escolha outro na automação.",
  live_enrollment_exists:
    "O contato já está em um funil ativo — esta ação não inscreve duas vezes.",
  consent_declined: "O contato não autorizou o recebimento de mensagens de marketing.",
  fora_do_pre_go_live:
    "O número deste canal ainda não entrou no pré-go-live, então a mensagem escrita pela IA não sai por ele.",
  numero_de_teste: "Este número está marcado como número de teste do canal.",
  fora_da_lista_de_teste:
    "Este número está fora da lista de teste do canal, então a mensagem escrita pela IA não sai por ele.",
  elegibilidade_indeterminada:
    "Não deu para saber se este número pode receber a mensagem da IA: a consulta falhou na hora (rede ou banco), e não é erro de configuração. Tente de novo em alguns minutos.",
  missing_url: "Esta ação de webhook não tem endereço configurado. Abra a automação e preencha.",
  unknown_action:
    "A regra usa um tipo de ação que esta instalação não tem (pode ter saído em uma atualização). Abra a automação e escolha outra ação.",
  // #1528 — o motor pula atribuir/mover nos gatilhos do trigger (laço).
  acao_fecharia_laco:
    "Neste gatilho esta ação não roda: atribuir responsável ou mover o lead dispararia a automação de novo, sem fim. Abra a automação e tire a ação.",
  /*
   * #1540 — a ação criar tarefa. Estes quatro não passam por literal nenhum
   * em lib/automation: nascem em lib/tarefas/criar-tarefa.ts como
   * `resultado.codigo` e chegam aqui pelo `reason` da ação (declaração em
   * ORIGENS, no teste da guarda). A guarda não os varre — o produtor só lê
   * propriedade chamada `reason`/`motivo`, e lá o nome é `codigo` —, então a
   * lista é escrita a mão aqui por quem conhece o caso: sem ela a tela
   * mostraria o código cru, que é o defeito da #1090.
   */
  sem_alvo:
    "A tarefa não foi criada: o evento que disparou a regra não trouxe um lead nem um contato para pendurar nela.",
  sem_dono:
    "A tarefa não foi criada: a pessoa escolhida como responsável não ficou resolvida para esta tarefa. Escolha outro responsável na automação.",
  titulo_vazio:
    "A tarefa não foi criada: o título ficou vazio depois de preencher os campos do texto. Escreva um título que não dependa só de dado que faltou.",
  falha:
    "A tarefa não foi criada: o banco recusou a gravação. Tente de novo em alguns minutos; se persistir, abra a tarefa na agenda para ver o detalhe.",
  /*
   * #1752 — o PLANO de tarefas. Mesmo caminho dos quatro acima: nasce em
   * `lib/tarefas/plano.ts` como `resultado.codigo` e chega pelo `reason` da
   * ação `apply_task_plan` (declaração em ORIGENS, no teste da guarda). Só
   * este é novo — os outros quatro já têm frase por virem do criar-tarefa.
   */
  plano_nao_encontrado:
    "O plano não foi aplicado: o plano escolhido nesta regra não existe mais na lista da organização. Abra a automação e escolha outro plano.",
  /* #1970 — a ação ai_decide. Estes quatro nascem aqui em lib/automation/actions/ai-decide.ts
     e chegam ao run por `detail.reason`/`action.error` (mesmo casal de canais da guarda). */
  custo_de_token_nao_registrado:
    "A ação não rodou: a regra foi gravada sem declarar o gasto de IA (custo_de_token). Corrija a regra pela API; este passo ainda não tem tela.",
  config_invalida:
    "A ação não rodou: a instrução ou as opções estão incompletas. Abra a automação e revise o texto e as alternativas.",
  escolha_fora_do_conjunto:
    "A IA devolveu uma opção que não está na lista desta ação, então nada foi executado. Corrija a instrução da regra para deixar as opções mais claras.",
  acao_alvo_desconhecida:
    "A opção escolhida aponta para uma ação que esta instalação não tem (pode ter saído em uma atualização). Abra a automação e escolha outra ação.",
  /* #2367 — o interruptor POR EMPRESA: o quinto motivo que nasce no mesmo arquivo,
     e o único que a tela pode consertar por aqui (o caminho está na própria frase). */
  ai_decide_desligado_na_empresa:
    "A ação não rodou: o interruptor desta empresa desligou todos os passos a IA decide, então o modelo não foi consultado e nada foi executado. Ligue o interruptor em Configurações, na tela Automações.",
  /* #2367 — o mesmo interruptor, mas ILEGÍVEL: erro de leitura não vira "ligado"
     (o operador pode ter desligado) nem "desligado" (a tela mentiria sobre quem). */
  ai_decide_interruptor_ilegivel:
    "A ação não rodou: não deu para ler agora o interruptor da IA desta empresa, então o modelo não foi consultado e nada foi executado. As próximas execuções tentam de novo.",
  /* vêm do decider (lib/automation/decider.ts) pelo mesmo `decisao.motivo`. */
  resposta_vazia:
    "A IA não devolveu nenhuma escolha entre as opções desta ação. Tente de novo ou corrija a instrução.",
  sem_json:
    "A IA respondeu fora do formato esperado e nada foi executado. Tente de novo em alguns minutos.",
  escolha_ausente:
    "A IA respondeu sem dizer qual opção escolher, então nada foi executado. Tente de novo ou corrija a instrução.",
};

/**
 * A frase de um passo que não aconteceu: a que o próprio passo escreveu, a do mapa, ou o texto cru do erro. O
 * código interno sem frase nunca chega à tela sozinho.
 */
export function fraseDoMotivo(
  detalhe: Record<string, unknown> | undefined,
  erro: unknown,
): string | null {
  if (typeof detalhe?.explicacao === "string") return detalhe.explicacao;
  const motivo =
    typeof detalhe?.reason === "string" ? detalhe.reason : typeof erro === "string" ? erro : null;
  if (!motivo) return null;
  const frase = MOTIVO_DA_PARADA[motivo];
  if (frase) return frase;
  return /^[a-z0-9_:.-]+$/.test(motivo) ? `Não aconteceu (código: ${motivo}).` : motivo;
}
